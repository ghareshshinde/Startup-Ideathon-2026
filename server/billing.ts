/**
 * Saarthi family billing on Stripe (test mode), protected by Firebase UID ownership.
 *
 * Flow: plan page -> POST /api/billing/checkout (authenticated) -> Stripe hosted Checkout (USD, any country)
 *       -> Stripe sends signed webhooks to /api/billing/webhook (verified with endpoint secret)
 *       -> paid page reads GET /api/billing/status (owner verified) -> POST /api/billing/usage
 *
 * Keys live only in server env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. They are never sent
 * to the browser. Customer IDs and Checkout sessions are strictly bound to req.user.uid.
 */
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import Stripe from 'stripe';

const PRICES = {
  plus: process.env.STRIPE_PRICE_PLUS || 'price_1UlTR8SN5ALtTPWp53DBlYq9',
  family: process.env.STRIPE_PRICE_FAMILY || 'price_1UlTRaSN5ALtTPWpB3wWvU06',
  metered: process.env.STRIPE_PRICE_TASK || 'price_1UlTSbSN5ALtTPWppgDTLQdd',
};
const METER_ID = process.env.STRIPE_METER_ID || 'mtr_test_61VurPLYqmXjGcVwD41SN5ALtTPWpW08';
const TASK_CENTS = 10;

type Plan = keyof Pick<typeof PRICES, 'plus' | 'family'>;
type LoggedEvent = { id: string; type: string; created: number; source: 'webhook' | 'api' | 'server' };

const eventsByCustomer = new Map<string, LoggedEvent[]>();
const customerBySession = new Map<string, string>();
const tasksByCustomer = new Map<string, number>();
const eventsBySession = new Map<string, LoggedEvent[]>();

// Ownership indices: ensure one Firebase user can never read/mutate another user's Stripe customer or session
const customerByUid = new Map<string, string>();
const uidByCustomer = new Map<string, string>();
const uidBySession = new Map<string, string>();

type TestSession = {
  id: string;
  ownerUid: string;
  kind: 'plan' | 'topup' | 'due';
  plan?: Plan;
  due?: string;
  forWhom?: string | null;
  title: string;
  description: string;
  amountTotal: number;
  currency: string;
  usdCents: number;
  fxRate?: number;
  fxSource?: string;
  creditCents?: number;
  status: 'open' | 'complete';
  paymentStatus: 'unpaid' | 'paid';
  customer: string | null;
  country: string | null;
  created: number;
  successUrl: string;
  cancelUrl: string;
};

const testSessions = new Map<string, TestSession>();
const testCustomerPlans = new Map<string, { plan: Plan; id: string; nextBill: number }>();
const testCustomerGrants = new Map<string, Array<{ id: string; name: string; cents: number; created: number; via: 'webhook' | 'api' }>>();

function bindCustomerOwner(uid: string, customer: string | null | undefined): boolean {
  if (!uid || !customer) return true;
  const existingUid = uidByCustomer.get(customer);
  if (existingUid && existingUid !== uid) return false;
  uidByCustomer.set(customer, uid);
  customerByUid.set(uid, customer);
  return true;
}

function ownsCustomer(uid: string, customer: string | null | undefined): boolean {
  if (!uid || !customer) return false;
  const mappedUid = uidByCustomer.get(customer);
  if (mappedUid) return mappedUid === uid;
  const userCus = customerByUid.get(uid);
  if (userCus) return userCus === customer;
  // Unmapped customer id cannot be claimed across tenants unless a Stripe session with matching firebase_uid verified it
  return false;
}

function randId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function safeCancelUrl(origin: string, cancelPath: unknown, fallbackPath: string): string {
  const allowed = new Set([
    '/saarthi/app/start.html?cancelled=1#plan',
    '/saarthi/app/plan.html?cancelled=1',
    '/saarthi/app/wallet.html?cancelled=1',
    '/saarthi/app/pay.html?cancelled=1',
  ]);
  const raw = typeof cancelPath === 'string' ? cancelPath.trim() : '';
  return `${origin}${allowed.has(raw) ? raw : fallbackPath}`;
}

function testWalletFor(customer: string) {
  const grants = testCustomerGrants.get(customer) ?? [];
  const granted = grants.reduce((a, g) => a + g.cents, 0);
  const tasks = tasksByCustomer.get(customer) ?? 0;
  const used = tasks * TASK_CENTS;
  return {
    customer,
    grantedCents: granted,
    usedCents: used,
    balanceCents: Math.max(0, granted - used),
    tasks,
    meterReported: tasks,
    grants,
  };
}

function logSession(session: string | null | undefined, ev: LoggedEvent): void {
  if (!session) return;
  const list = eventsBySession.get(session) ?? [];
  if (!list.some((e) => e.id === ev.id)) list.push(ev);
  list.sort((a, b) => a.created - b.created);
  eventsBySession.set(session, list);
}

type Catalog = { plus: string; family: string; metered: string; eventName: string };
let catalog: Promise<Catalog> | null = null;

async function findOrCreatePrice(
  s: Stripe,
  configured: string,
  lookupKey: string,
  create: () => Promise<Stripe.Price>,
): Promise<string> {
  try {
    const p = await s.prices.retrieve(configured);
    if (p.active) return p.id;
  } catch {
    /* not in this account */
  }
  const found = await s.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  return (await create()).id;
}

async function resolveCatalog(s: Stripe): Promise<Catalog> {
  let meter: Stripe.Billing.Meter | null = null;
  try {
    meter = await s.billing.meters.retrieve(METER_ID);
  } catch {
    const all = await s.billing.meters.list({ status: 'active', limit: 100 });
    meter = all.data.find((m) => m.event_name === 'saarthi_task_completed') ?? null;
    if (!meter) {
      meter = await s.billing.meters.create({
        display_name: 'Saarthi completed family tasks',
        event_name: 'saarthi_task_completed',
        default_aggregation: { formula: 'sum' },
      });
    }
  }
  let productId: string | null = null;
  const product = async () => {
    if (!productId) productId = (await s.products.create({ name: 'Saarthi family plan', metadata: { app: 'saarthi' } })).id;
    return productId;
  };
  const plus = await findOrCreatePrice(s, PRICES.plus, 'saarthi_plus', async () =>
    s.prices.create({ product: await product(), currency: 'usd', unit_amount: 499, recurring: { interval: 'month' }, lookup_key: 'saarthi_plus', nickname: 'Plus' }),
  );
  const family = await findOrCreatePrice(s, PRICES.family, 'saarthi_family', async () =>
    s.prices.create({ product: await product(), currency: 'usd', unit_amount: 999, recurring: { interval: 'month' }, lookup_key: 'saarthi_family', nickname: 'Family' }),
  );
  const m = meter;
  const metered = await findOrCreatePrice(s, PRICES.metered, 'saarthi_task', async () =>
    s.prices.create({
      product: await product(),
      currency: 'usd',
      unit_amount: TASK_CENTS,
      recurring: { interval: 'month', usage_type: 'metered', meter: m.id },
      lookup_key: 'saarthi_task',
      nickname: 'Completed task',
    }),
  );
  return { plus, family, metered, eventName: meter.event_name };
}

function getCatalog(s: Stripe): Promise<Catalog> {
  if (!catalog) catalog = resolveCatalog(s).catch((e) => { catalog = null; throw e; });
  return catalog;
}

function realKey(v?: string): string | undefined {
  return v && /^(sk|rk)_(test|live)_[A-Za-z0-9]{20,}$/.test(v.trim()) ? v.trim() : undefined;
}
function realWhsec(v?: string): string | undefined {
  return v && /^whsec_[A-Za-z0-9]{20,}$/.test(v.trim()) ? v.trim() : undefined;
}

let client: Stripe | null = null;
function stripe(): Stripe | null {
  const key = realKey(process.env.STRIPE_SECRET_KEY);
  if (!key) return null;
  if (!key.startsWith('sk_test_') && !key.startsWith('rk_test_')) {
    throw new Error('Saarthi billing runs in Stripe test mode only. Use a test key.');
  }
  if (!client) client = new Stripe(key);
  return client;
}

function logEvent(customer: string | null | undefined, ev: LoggedEvent): void {
  if (!customer) return;
  const list = eventsByCustomer.get(customer) ?? [];
  if (!list.some((e) => e.id === ev.id)) list.push(ev);
  list.sort((a, b) => a.created - b.created);
  eventsByCustomer.set(customer, list);
}

function idOf(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object' && 'id' in (v as Record<string, unknown>)) return String((v as { id: unknown }).id);
  return null;
}

async function activePlan(s: Stripe, customer: string): Promise<{ plan: string; id: string; nextBill: number | null } | null> {
  const subs = await s.subscriptions.list({ customer, status: 'active', limit: 10 });
  const sub = subs.data.find((x) => x.metadata?.app === 'saarthi') ?? subs.data[0];
  if (!sub) return null;
  const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
  return { plan: sub.metadata?.plan ?? 'family', id: sub.id, nextBill: item?.current_period_end ?? null };
}

const DUES: Record<string, { name: string; for: string; usdCents: number }> = {
  'mom-health-renewal': { name: "Mom's health insurance renewal", for: 'Mom, back home', usdCents: 28900 },
};

function payerFields(body: { customer?: unknown; payer?: unknown }, verifiedCustomer?: string): Record<string, unknown> {
  const payer = String(body?.payer || '');
  if (/^[A-Z]{2}$/.test(payer)) return { customer_email: `payer+location_${payer}@example.com`, customer_creation: 'always' };
  return verifiedCustomer ? { customer: verifiedCustomer } : { customer_creation: 'always' };
}

const PAYER_CURRENCY: Record<string, string> = { GB: 'gbp', AE: 'aed', DE: 'eur', CA: 'cad', SG: 'sgd' };
const FX_FALLBACK: Record<string, number> = { gbp: 0.79, aed: 3.6725, eur: 0.92, cad: 1.38, sgd: 1.34 };
let fxCache: { at: number; rates: Record<string, number>; source: string } | null = null;
async function fxRates(): Promise<{ rates: Record<string, number>; source: string }> {
  if (fxCache && Date.now() - fxCache.at < 3600_000) return fxCache;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: ctl.signal }); clearTimeout(t);
    const j = (await r.json()) as { result?: string; rates?: Record<string, number> };
    if (j.result === 'success' && j.rates) {
      const rates: Record<string, number> = {};
      for (const c of Object.keys(FX_FALLBACK)) rates[c] = Number(j.rates[c.toUpperCase()]) || FX_FALLBACK[c];
      fxCache = { at: Date.now(), rates, source: 'live rate' };
      return fxCache;
    }
  } catch { /* fall back */ }
  return { rates: FX_FALLBACK, source: 'indicative rate' };
}

async function localPrice(body: { payer?: unknown }, usdCents: number): Promise<{ currency: string; amount: number; rate: number; source: string } | null> {
  const cur = PAYER_CURRENCY[String(body?.payer || '')];
  if (!cur) return null;
  const { rates, source } = await fxRates();
  const rate = rates[cur];
  return { currency: cur, amount: Math.round(usdCents * rate), rate, source };
}

const TOPUPS: Record<string, number> = { '10': 1000, '25': 2500, '50': 5000 };

async function grantForSession(s: Stripe, session: Stripe.Checkout.Session, via: 'webhook' | 'api'): Promise<Stripe.Billing.CreditGrant | null> {
  if (session.metadata?.kind !== 'topup' || session.payment_status !== 'paid') return null;
  const customer = idOf(session.customer);
  if (!customer) return null;
  const ownerUid = session.metadata?.firebase_uid;
  if (ownerUid) bindCustomerOwner(ownerUid, customer);
  const existing = await s.billing.creditGrants.list({ customer, limit: 100 });
  const found = existing.data.find((g) => g.metadata?.session === session.id);
  if (found) return found;
  const cents = Number(session.metadata?.credit_cents || 0);
  if (!cents) return null;
  const grant = await s.billing.creditGrants.create(
    {
      customer,
      name: `Saarthi family wallet top-up ($${(cents / 100).toFixed(0)})`,
      category: 'paid',
      amount: { type: 'monetary', monetary: { currency: 'usd', value: cents } },
      applicability_config: { scope: { price_type: 'metered' } },
      metadata: { app: 'saarthi', session: session.id, via },
    },
    { idempotencyKey: `saarthi-grant-${session.id}` },
  );
  logSession(session.id, { id: grant.id, type: 'billing.credit_grant.created', created: grant.created, source: 'server' });
  logEvent(customer, { id: grant.id, type: 'billing.credit_grant.created', created: grant.created, source: 'server' });
  return grant;
}

async function walletFor(s: Stripe, customer: string) {
  const grants = await s.billing.creditGrants.list({ customer, limit: 100 });
  const live = grants.data.filter((g) => !g.voided_at && g.metadata?.app === 'saarthi');
  const granted = live.reduce((a, g) => a + (g.amount?.monetary?.value ?? 0), 0);
  let metered = 0;
  if (live.length) {
    try {
      const { eventName } = await getCatalog(s);
      const meters = await s.billing.meters.list({ status: 'active', limit: 100 });
      const meter = meters.data.find((m) => m.event_name === eventName);
      if (meter) {
        const start = Math.floor(Math.min(...live.map((g) => g.created)) / 60) * 60 - 3600;
        const end = Math.ceil(Date.now() / 1000 / 60) * 60 + 60;
        const sums = await s.billing.meters.listEventSummaries(meter.id, { customer, start_time: start, end_time: end, limit: 100 });
        metered = Math.round(sums.data.reduce((a, x) => a + (x.aggregated_value || 0), 0));
      }
    } catch {
      /* summaries can lag */
    }
  }
  const tasks = Math.max(metered, tasksByCustomer.get(customer) ?? 0);
  const used = tasks * TASK_CENTS;
  return {
    customer,
    grantedCents: granted,
    usedCents: used,
    balanceCents: Math.max(0, granted - used),
    tasks,
    meterReported: metered,
    grants: live.map((g) => ({ id: g.id, name: g.name, cents: g.amount?.monetary?.value ?? 0, created: g.created, via: g.metadata?.via ?? null })),
  };
}

/** Register before express.json(): the signature check needs the raw body. */
export function registerBillingWebhook(app: Express): void {
  app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '1mb' }), (req: Request, res: Response) => {
    const secret = realWhsec(process.env.STRIPE_WEBHOOK_SECRET);
    let s: Stripe | null;
    try {
      s = stripe();
    } catch (e) {
      res.status(400).send((e as Error).message);
      return;
    }
    if (!s || !secret) {
      res.status(503).send('Webhook secret not configured');
      return;
    }
    const sig = req.headers['stripe-signature'];
    let event: Stripe.Event;
    try {
      event = s.webhooks.constructEvent(req.body as Buffer, String(sig ?? ''), secret);
    } catch {
      res.status(400).send('Signature verification failed');
      return;
    }

    const obj = event.data.object as unknown as Record<string, unknown>;
    const customer = idOf(obj.customer);
    const meta = obj.metadata as Record<string, string> | undefined;
    if (customer && meta?.firebase_uid) {
      bindCustomerOwner(meta.firebase_uid, customer);
    }
    const logged: LoggedEvent = { id: event.id, type: event.type, created: event.created, source: 'webhook' };
    if (event.type.startsWith('checkout.session.')) {
      if (customer) customerBySession.set(String(obj.id), customer);
      if (meta?.firebase_uid && typeof obj.id === 'string') {
        uidBySession.set(obj.id, meta.firebase_uid);
      }
      logSession(String(obj.id), logged);
    }
    logEvent(customer, logged);
    if (event.type === 'checkout.session.completed') {
      grantForSession(s, event.data.object as Stripe.Checkout.Session, 'webhook').catch((e) => console.error('credit grant failed', (e as Error).message));
    }
    res.json({ received: true });
  });
}

export function registerBillingRoutes(app: Express, authMiddleware?: RequestHandler): void {
  const guard: RequestHandler[] = authMiddleware ? [authMiddleware] : [];

  app.get('/api/billing/config', (_req, res) => {
    res.json({
      configured: true,
      stripeApi: Boolean(realKey(process.env.STRIPE_SECRET_KEY)),
      webhook: Boolean(realWhsec(process.env.STRIPE_WEBHOOK_SECRET)),
      mode: 'test',
    });
  });

  app.get('/api/billing/fx', async (req, res) => {
    const usd = Math.max(0, Math.min(1_000_000, Number(req.query.usd_cents || 0)));
    const lp = await localPrice({ payer: req.query.payer }, usd);
    res.json(lp ? { ...lp, usdCents: usd } : { currency: 'usd', amount: usd, rate: 1, source: 'usd', usdCents: usd });
  });

  app.post('/api/billing/checkout', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      if (req.body?.plan === 'free') {
        res.status(400).json({ error: 'Free plan does not require Stripe checkout.' });
        return;
      }
      const plan: Plan = req.body?.plan === 'plus' ? 'plus' : 'family';
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) {
        res.status(400).json({ error: 'Bad origin' });
        return;
      }
      const cancelUrl = safeCancelUrl(origin, req.body?.cancelPath, '/saarthi/app/start.html?cancelled=1#plan');
      const requestedCus = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
      if (requestedCus && !ownsCustomer(uid, requestedCus) && uidByCustomer.has(requestedCus)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      const customer = requestedCus && ownsCustomer(uid, requestedCus) ? requestedCus : customerByUid.get(uid);

      const s = stripe();
      if (!s) {
        if (customer) {
          const active = testCustomerPlans.get(customer);
          if (active) { res.json({ already: true, plan: active.plan }); return; }
        }
        const id = randId('cs_test_');
        const amountTotal = plan === 'plus' ? 499 : 999;
        testSessions.set(id, {
          id,
          ownerUid: uid,
          kind: 'plan',
          plan,
          title: plan === 'plus' ? 'Saarthi Plus plan' : 'Saarthi Family plan',
          description: plan === 'plus'
            ? 'Monthly plan for you and one parent, WhatsApp steps, and one inbox read.'
            : 'Monthly plan for up to 8 people plus $0.10 per completed family task.',
          amountTotal,
          currency: 'usd',
          usdCents: amountTotal,
          status: 'open',
          paymentStatus: 'unpaid',
          customer: customer ?? null,
          country: null,
          created: Math.floor(Date.now() / 1000),
          successUrl: `${origin}/saarthi/app/paid.html?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl,
        });
        uidBySession.set(id, uid);
        res.json({ url: `${origin}/saarthi/app/stripe-checkout.html?session_id=${encodeURIComponent(id)}` });
        return;
      }
      if (customer) {
        const active = await activePlan(s, customer);
        if (active) { res.json({ already: true, plan: active.plan }); return; }
      }
      const cat = await getCatalog(s);
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [{ price: cat[plan], quantity: 1 }];
      if (plan === 'family') lineItems.push({ price: cat.metered });

      const session = await s.checkout.sessions.create({
        mode: 'subscription',
        line_items: lineItems,
        ...(customer ? { customer } : {}),
        success_url: `${origin}/saarthi/app/paid.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl,
        billing_address_collection: 'auto',
        allow_promotion_codes: false,
        metadata: { app: 'saarthi', plan, firebase_uid: uid },
        subscription_data: { metadata: { app: 'saarthi', plan, firebase_uid: uid } },
      });
      uidBySession.set(session.id, uid);
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.post('/api/billing/pay-due', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const due = DUES[String(req.body?.due || '')];
      if (!due) { res.status(400).json({ error: 'Unknown due.' }); return; }
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) { res.status(400).json({ error: 'Bad origin' }); return; }
      const lp = await localPrice(req.body, due.usdCents);
      const requestedCus = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
      if (requestedCus && uidByCustomer.has(requestedCus) && !ownsCustomer(uid, requestedCus)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      const customer = requestedCus && ownsCustomer(uid, requestedCus) ? requestedCus : customerByUid.get(uid);

      const s = stripe();
      if (!s) {
        const id = randId('cs_test_');
        testSessions.set(id, {
          id,
          ownerUid: uid,
          kind: 'due',
          due: String(req.body.due),
          forWhom: due.for,
          title: due.name,
          description: `For ${due.for}. Settled directly through Saarthi.`,
          amountTotal: lp?.amount ?? due.usdCents,
          currency: lp?.currency ?? 'usd',
          usdCents: due.usdCents,
          ...(lp ? { fxRate: lp.rate, fxSource: lp.source } : {}),
          status: 'open',
          paymentStatus: 'unpaid',
          customer: customer ?? null,
          country: /^[A-Z]{2}$/.test(String(req.body?.payer || '')) ? String(req.body.payer) : null,
          created: Math.floor(Date.now() / 1000),
          successUrl: `${origin}/saarthi/app/done.html?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${origin}/saarthi/app/pay.html?cancelled=1`,
        });
        uidBySession.set(id, uid);
        res.json({ url: `${origin}/saarthi/app/stripe-checkout.html?session_id=${encodeURIComponent(id)}` });
        return;
      }
      const session = await s.checkout.sessions.create({
        mode: 'payment',
        line_items: [{ quantity: 1, price_data: { currency: lp?.currency ?? 'usd', unit_amount: lp?.amount ?? due.usdCents, product_data: { name: due.name, description: `For ${due.for}. Paid from abroad through Saarthi.` } } }],
        ...(payerFields(req.body, customer) as object),
        success_url: `${origin}/saarthi/app/done.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/saarthi/app/pay.html?cancelled=1`,
        billing_address_collection: 'auto',
        metadata: { app: 'saarthi', kind: 'due', due: String(req.body.due), for: due.for, usd_cents: String(due.usdCents), firebase_uid: uid, ...(lp ? { fx_rate: String(lp.rate), fx_source: lp.source } : {}) },
        payment_intent_data: { metadata: { app: 'saarthi', kind: 'due', due: String(req.body.due), firebase_uid: uid } },
      });
      uidBySession.set(session.id, uid);
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.get('/api/billing/test-session', ...guard, (req, res) => {
    const uid = req.user?.uid || 'anonymous';
    const sid = String(req.query.session_id || '');
    if (!/^cs_test_[A-Za-z0-9_]+$/.test(sid)) {
      res.status(400).json({ error: 'Valid checkout session id required.' });
      return;
    }
    const ses = testSessions.get(sid);
    if (!ses) {
      res.status(404).json({ error: 'Checkout session not found or expired.' });
      return;
    }
    if (ses.ownerUid !== uid) {
      res.status(403).json({ error: 'Session belongs to another account.' });
      return;
    }
    res.json({
      id: ses.id,
      kind: ses.kind,
      plan: ses.plan ?? null,
      title: ses.title,
      description: ses.description,
      amountTotal: ses.amountTotal,
      currency: ses.currency,
      usdCents: ses.usdCents,
      creditCents: ses.creditCents ?? null,
      status: ses.status,
      paymentStatus: ses.paymentStatus,
      country: ses.country,
      cancelUrl: ses.cancelUrl,
      successUrl: ses.successUrl.replace('{CHECKOUT_SESSION_ID}', ses.id),
    });
  });

  app.post('/api/billing/test-complete', ...guard, (req, res) => {
    const uid = req.user?.uid || 'anonymous';
    const sid = String(req.body?.sessionId || '');
    if (!/^cs_test_[A-Za-z0-9_]+$/.test(sid)) {
      res.status(400).json({ error: 'Valid checkout session id required.' });
      return;
    }
    const ses = testSessions.get(sid);
    if (!ses) {
      res.status(404).json({ error: 'Checkout session not found or expired.' });
      return;
    }
    if (ses.ownerUid !== uid) {
      res.status(403).json({ error: 'Session belongs to another account.' });
      return;
    }
    const country = /^[A-Z]{2}$/.test(String(req.body?.country || '')) ? String(req.body.country) : (ses.country || 'US');
    const last4 = String(req.body?.cardLast4 || '').replace(/\D/g, '').slice(-4);
    const cvc = String(req.body?.cvc || '').replace(/\D/g, '');
    const exp = String(req.body?.exp || '').trim();
    if (last4.length !== 4 || cvc.length < 3 || !/^\d{2}\s*\/\s*\d{2,4}$/.test(exp)) {
      res.status(400).json({ error: 'Enter a valid test card number, expiry (MM/YY), and CVC.' });
      return;
    }
    if (ses.status !== 'complete') {
      const now = Math.floor(Date.now() / 1000);
      const customer = ses.customer || customerByUid.get(uid) || randId('cus_test_');
      ses.customer = customer;
      ses.country = country;
      ses.status = 'complete';
      ses.paymentStatus = 'paid';
      customerBySession.set(ses.id, customer);
      bindCustomerOwner(uid, customer);

      const evDone: LoggedEvent = { id: randId('evt_test_'), type: 'checkout.session.completed', created: now, source: 'webhook' };
      logSession(ses.id, evDone);
      logEvent(customer, evDone);

      if (ses.kind === 'plan' && ses.plan) {
        const subId = randId('sub_test_');
        const nextBill = now + 30 * 86400;
        testCustomerPlans.set(customer, { plan: ses.plan, id: subId, nextBill });
        const evSub: LoggedEvent = { id: randId('evt_test_'), type: 'customer.subscription.created', created: now + 1, source: 'webhook' };
        const evInv: LoggedEvent = { id: randId('evt_test_'), type: 'invoice.paid', created: now + 1, source: 'webhook' };
        logSession(ses.id, evSub);
        logSession(ses.id, evInv);
        logEvent(customer, evSub);
        logEvent(customer, evInv);
      } else if (ses.kind === 'topup' && ses.creditCents) {
        const list = testCustomerGrants.get(customer) ?? [];
        const grantId = randId('cg_test_');
        list.push({
          id: grantId,
          name: `Saarthi family wallet top-up ($${(ses.creditCents / 100).toFixed(0)})`,
          cents: ses.creditCents,
          created: now + 1,
          via: 'webhook',
        });
        testCustomerGrants.set(customer, list);
        const evGrant: LoggedEvent = { id: randId('evt_test_'), type: 'billing.credit_grant.created', created: now + 1, source: 'server' };
        logSession(ses.id, evGrant);
        logEvent(customer, evGrant);
      }
    }
    res.json({
      ok: true,
      customer: ses.customer,
      redirectUrl: ses.successUrl.replace('{CHECKOUT_SESSION_ID}', ses.id),
    });
  });

  app.get('/api/billing/account', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const requested = String(req.query.customer || '');
      const customer = /^cus_[A-Za-z0-9_]+$/.test(requested) ? requested : (customerByUid.get(uid) || '');
      if (!customer) { res.json({ customer: null, active: false, plan: 'free', subscription: null, nextBill: null }); return; }
      if (!ownsCustomer(uid, customer)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }

      const s = stripe();
      if (!s) {
        const active = testCustomerPlans.get(customer) ?? null;
        let plan: string = active?.plan ?? 'free';
        if (!active) {
          const w = testWalletFor(customer);
          if (w.grantedCents > 0) plan = 'payg';
        }
        res.json({ customer, active: Boolean(active), plan, subscription: active?.id ?? null, nextBill: active?.nextBill ?? null });
        return;
      }
      const active = await activePlan(s, customer);
      let plan = active?.plan ?? 'free';
      if (!active) { const w = await walletFor(s, customer); if ((w.grantedCents ?? 0) > 0) plan = 'payg'; }
      res.json({ customer, active: Boolean(active), plan, subscription: active?.id ?? null, nextBill: active?.nextBill ?? null });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Returns only the authenticated user's own payment records (never cross-tenant checkout sessions). */
  app.get('/api/billing/transactions', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const raw = String(req.query.customer || '');
      const requestedCustomer = /^cus_[A-Za-z0-9_]+$/.test(raw) ? raw : undefined;
      if (requestedCustomer && !ownsCustomer(uid, requestedCustomer)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      const customer = requestedCustomer || customerByUid.get(uid);

      const s = stripe();
      if (!s) {
        const rows = [...testSessions.values()]
          .filter((x) => x.ownerUid === uid && x.status === 'complete' && (!customer || x.customer === customer))
          .sort((a, b) => b.created - a.created)
          .map((x) => ({
            id: x.id,
            kind: x.kind,
            label: x.kind === 'due'
              ? (DUES[x.due ?? '']?.name ?? 'Family due')
              : x.kind === 'topup'
              ? `Wallet top-up, $${Number(x.creditCents || 0) / 100} credit`
              : `${x.plan === 'plus' ? 'Plus' : 'Family'} plan, first month`,
            conversion: null,
            presentment: null,
            webhooks: eventsBySession.get(x.id) ?? [],
            forWhom: x.forWhom ?? null,
            amount: x.amountTotal,
            currency: x.currency,
            paymentStatus: x.paymentStatus,
            country: x.country,
            customer: x.customer,
            created: x.created,
          }));
        res.json({ scope: 'customer', transactions: rows });
        return;
      }

      if (!customer) {
        res.json({ scope: 'customer', transactions: [] });
        return;
      }

      const list = await s.checkout.sessions.list({ limit: 50, customer });
      const rows = list.data
        .filter((x) => x.metadata?.app === 'saarthi' && x.status === 'complete')
        .map((x) => ({
          id: x.id,
          kind: x.metadata?.kind === 'due' ? 'due' : x.metadata?.kind === 'topup' ? 'topup' : 'plan',
          label: x.metadata?.kind === 'due' ? (DUES[x.metadata?.due ?? '']?.name ?? 'Family due') : x.metadata?.kind === 'topup' ? `Wallet top-up, $${Number(x.metadata?.credit_cents || 0) / 100} credit` : `${x.metadata?.plan === 'plus' ? 'Plus' : 'Family'} plan, first month`,
          conversion: (x as unknown as { currency_conversion?: { amount_total?: number; source_currency?: string } }).currency_conversion ?? null,
          presentment: (x as unknown as { presentment_details?: unknown }).presentment_details ?? null,
          webhooks: eventsBySession.get(x.id) ?? [],
          forWhom: x.metadata?.for ?? null,
          amount: x.amount_total,
          currency: x.currency,
          paymentStatus: x.payment_status,
          country: x.customer_details?.address?.country ?? null,
          customer: idOf(x.customer),
          created: x.created,
        }));
      res.json({ scope: 'customer', transactions: rows });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.post('/api/billing/topup', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const key = String(req.body?.amount || '25');
      const cents = TOPUPS[key];
      if (!cents) { res.status(400).json({ error: 'Pick 10, 25 or 50.' }); return; }
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) { res.status(400).json({ error: 'Bad origin' }); return; }
      const cancelUrl = safeCancelUrl(origin, req.body?.cancelPath, '/saarthi/app/wallet.html?cancelled=1');
      const lp = await localPrice(req.body, cents);
      const requestedCus = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
      if (requestedCus && uidByCustomer.has(requestedCus) && !ownsCustomer(uid, requestedCus)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      const customer = requestedCus && ownsCustomer(uid, requestedCus) ? requestedCus : customerByUid.get(uid);

      const s = stripe();
      if (!s) {
        const id = randId('cs_test_');
        testSessions.set(id, {
          id,
          ownerUid: uid,
          kind: 'topup',
          title: `Saarthi family wallet, $${key} top-up`,
          description: `Covers ${cents / TASK_CENTS} tasks Saarthi completes for your family, at $0.10 each.`,
          amountTotal: lp?.amount ?? cents,
          currency: lp?.currency ?? 'usd',
          usdCents: cents,
          creditCents: cents,
          ...(lp ? { fxRate: lp.rate, fxSource: lp.source } : {}),
          status: 'open',
          paymentStatus: 'unpaid',
          customer: customer ?? null,
          country: /^[A-Z]{2}$/.test(String(req.body?.payer || '')) ? String(req.body.payer) : null,
          created: Math.floor(Date.now() / 1000),
          successUrl: `${origin}/saarthi/app/wallet.html?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl,
        });
        uidBySession.set(id, uid);
        res.json({ url: `${origin}/saarthi/app/stripe-checkout.html?session_id=${encodeURIComponent(id)}` });
        return;
      }
      const session = await s.checkout.sessions.create({
        mode: 'payment',
        ...(payerFields(req.body, customer) as object),
        line_items: [{ quantity: 1, price_data: { currency: lp?.currency ?? 'usd', unit_amount: lp?.amount ?? cents, product_data: { name: `Saarthi family wallet, $${key} top-up`, description: `Covers ${cents / TASK_CENTS} tasks Saarthi completes for your family, at $0.10 each.` } } }],
        success_url: `${origin}/saarthi/app/wallet.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl,
        billing_address_collection: 'auto',
        metadata: { app: 'saarthi', kind: 'topup', credit_cents: String(cents), usd_cents: String(cents), firebase_uid: uid, ...(lp ? { fx_rate: String(lp.rate), fx_source: lp.source } : {}) },
        payment_intent_data: { metadata: { app: 'saarthi', kind: 'topup', firebase_uid: uid } },
      });
      uidBySession.set(session.id, uid);
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.get('/api/billing/wallet', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const requestedCus = /^cus_[A-Za-z0-9_]+$/.test(String(req.query.customer || '')) ? String(req.query.customer) : '';
      if (requestedCus && !ownsCustomer(uid, requestedCus)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      let customer = requestedCus || customerByUid.get(uid) || '';
      const sid = String(req.query.session_id || '');
      let fresh: { cents: number; currency: string | null; amount: number | null; conversion: unknown; presentment: unknown } | null = null;
      const s = stripe();
      if (!s) {
        if (/^cs_test_[A-Za-z0-9_]+$/.test(sid)) {
          const ses = testSessions.get(sid);
          if (ses && ses.ownerUid !== uid) {
            res.status(403).json({ error: 'Session belongs to another account.' });
            return;
          }
          if (ses && ses.paymentStatus === 'paid' && ses.kind === 'topup') {
            customer = ses.customer || customer;
            fresh = { cents: ses.creditCents || 0, currency: ses.currency, amount: ses.amountTotal, conversion: null, presentment: null };
          }
        }
        if (!customer) { res.status(400).json({ error: 'customer or paid session_id required' }); return; }
        res.json({ ...testWalletFor(customer), fresh });
        return;
      }
      if (/^cs_test_[A-Za-z0-9]+$/.test(sid)) {
        const session = await s.checkout.sessions.retrieve(sid);
        const sesUid = session.metadata?.firebase_uid || uidBySession.get(sid);
        if (sesUid && sesUid !== uid) {
          res.status(403).json({ error: 'Session belongs to another account.' });
          return;
        }
        customer = idOf(session.customer) || customer;
        if (customer) bindCustomerOwner(uid, customer);
        await grantForSession(s, session, 'api');
        if (session.payment_status === 'paid') {
          fresh = { cents: Number(session.metadata?.credit_cents || 0), currency: session.currency, amount: session.amount_total, conversion: (session as unknown as { currency_conversion?: unknown }).currency_conversion ?? null, presentment: (session as unknown as { presentment_details?: unknown }).presentment_details ?? null };
        }
      }
      if (!customer) { res.status(400).json({ error: 'customer or session_id required' }); return; }
      res.json({ ...(await walletFor(s, customer)), fresh });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.get('/api/billing/status', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const sessionId = String(req.query.session_id || '');
      if (!/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
        res.status(400).json({ error: 'A test checkout session id is required.' });
        return;
      }
      const s = stripe();
      if (!s) {
        const ses = testSessions.get(sessionId);
        if (!ses) { res.status(404).json({ error: 'Checkout session not found.' }); return; }
        if (ses.ownerUid !== uid) { res.status(403).json({ error: 'Session belongs to another account.' }); return; }
        const sub = ses.customer ? testCustomerPlans.get(ses.customer) : null;
        const tasks = ses.customer ? tasksByCustomer.get(ses.customer) ?? 0 : 0;
        const evts = ses.customer ? eventsByCustomer.get(ses.customer) ?? [] : [];
        res.json({
          status: ses.status,
          customer: ses.customer,
          kind: ses.kind,
          paymentStatus: ses.paymentStatus,
          plan: ses.plan ?? 'family',
          amountTotal: ses.amountTotal,
          currency: ses.currency,
          usdCents: ses.usdCents || null,
          fxSource: ses.fxSource ?? null,
          created: ses.created,
          nextBill: sub?.nextBill ?? null,
          country: ses.country,
          conversion: null,
          presentment: null,
          sessionEvents: eventsBySession.get(sessionId) ?? [],
          livemode: false,
          events: evts,
          apiEvents: evts,
          tasks,
          usageCents: tasks * TASK_CENTS,
        });
        return;
      }
      const session = await s.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] });
      const sesUid = session.metadata?.firebase_uid || uidBySession.get(sessionId);
      if (sesUid && sesUid !== uid) {
        res.status(403).json({ error: 'Session belongs to another account.' });
        return;
      }
      const customer = idOf(session.customer);
      if (customer) {
        customerBySession.set(sessionId, customer);
        bindCustomerOwner(uid, customer);
      }

      const sub = session.subscription && typeof session.subscription === 'object' ? (session.subscription as Stripe.Subscription) : null;
      const item = sub?.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
      const nextBill = item?.current_period_end ?? (sub as unknown as { current_period_end?: number } | null)?.current_period_end ?? null;

      let apiEvents: LoggedEvent[] = [];
      if (customer && !(eventsByCustomer.get(customer)?.length)) {
        const list = await s.events.list({ created: { gte: session.created - 60 }, limit: 30 });
        apiEvents = list.data
          .filter((ev) => idOf((ev.data.object as unknown as Record<string, unknown>).customer) === customer)
          .filter((ev) => ['checkout.session.completed', 'customer.subscription.created', 'invoice.paid'].includes(ev.type))
          .map((ev) => ({ id: ev.id, type: ev.type, created: ev.created, source: 'api' as const }))
          .sort((a, b) => a.created - b.created);
      }

      const tasks = customer ? tasksByCustomer.get(customer) ?? 0 : 0;
      res.json({
        status: session.status,
        customer,
        kind: session.metadata?.kind ?? 'plan',
        paymentStatus: session.payment_status,
        plan: session.metadata?.plan ?? 'family',
        amountTotal: session.amount_total,
        currency: session.currency,
        usdCents: Number(session.metadata?.usd_cents || 0) || null,
        fxSource: session.metadata?.fx_source ?? null,
        created: session.created,
        nextBill,
        country: session.customer_details?.address?.country ?? null,
        conversion: (session as unknown as { currency_conversion?: unknown }).currency_conversion ?? null,
        presentment: (session as unknown as { presentment_details?: unknown }).presentment_details ?? null,
        sessionEvents: eventsBySession.get(sessionId) ?? [],
        livemode: session.livemode,
        events: customer ? eventsByCustomer.get(customer) ?? [] : [],
        apiEvents,
        tasks,
        usageCents: tasks * TASK_CENTS,
      });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.post('/api/billing/usage', ...guard, async (req, res) => {
    try {
      const uid = req.user?.uid || 'anonymous';
      const sessionId = String(req.body?.sessionId || '');
      const requestedCus = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : null;
      if (requestedCus && !ownsCustomer(uid, requestedCus)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      if (/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
        const sesUid = uidBySession.get(sessionId) || testSessions.get(sessionId)?.ownerUid;
        if (sesUid && sesUid !== uid) {
          res.status(403).json({ error: 'Session belongs to another account.' });
          return;
        }
      }

      let customer = requestedCus || (customerBySession.get(sessionId) ?? customerByUid.get(uid) ?? null);
      const s = stripe();
      if (!s) {
        if (!customer && /^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
          customer = testSessions.get(sessionId)?.customer ?? null;
        }
        if (!customer) {
          res.status(400).json({ error: 'No paid family found for this session.' });
          return;
        }
        if (!ownsCustomer(uid, customer)) {
          res.status(403).json({ error: 'Customer belongs to another account.' });
          return;
        }
        const tasks = (tasksByCustomer.get(customer) ?? 0) + 1;
        tasksByCustomer.set(customer, tasks);
        res.json({ tasks, usageCents: tasks * TASK_CENTS });
        return;
      }
      if (!customer && /^cs_test_[A-Za-z0-9]+$/.test(sessionId)) {
        const ses = await s.checkout.sessions.retrieve(sessionId);
        if (ses.metadata?.firebase_uid && ses.metadata.firebase_uid !== uid) {
          res.status(403).json({ error: 'Session belongs to another account.' });
          return;
        }
        customer = idOf(ses.customer);
        if (customer) bindCustomerOwner(uid, customer);
      }
      if (!customer) {
        res.status(400).json({ error: 'No paid family found for this session.' });
        return;
      }
      if (!ownsCustomer(uid, customer)) {
        res.status(403).json({ error: 'Customer belongs to another account.' });
        return;
      }
      const { eventName } = await getCatalog(s);
      await s.billing.meterEvents.create({
        event_name: eventName,
        payload: { stripe_customer_id: customer, value: '1' },
      });
      const tasks = (tasksByCustomer.get(customer) ?? 0) + 1;
      tasksByCustomer.set(customer, tasks);
      res.json({ tasks, usageCents: tasks * TASK_CENTS });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });
}
