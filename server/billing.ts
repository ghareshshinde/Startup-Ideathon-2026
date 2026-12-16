/**
 * Saarthi family billing on Stripe (test mode).
 *
 * Flow: plan page -> POST /api/billing/checkout -> Stripe hosted Checkout (USD, any country)
 *       -> Stripe sends signed webhooks to /api/billing/webhook (verified with the endpoint secret)
 *       -> paid page reads GET /api/billing/status -> each completed family task reports a
 *          meter event through POST /api/billing/usage ($0.10 per task on the Family plan).
 *
 * Keys live only in server env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. They are never sent
 * to the browser. Price and meter ids are not secrets and default to the sandbox catalogue;
 * if they are not in the key's sandbox, the server finds or creates them there (test mode only).
 */
import express, { type Express, type Request, type Response } from 'express';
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

/** Webhook events Stripe delivered and we verified, keyed by customer id. */
const eventsByCustomer = new Map<string, LoggedEvent[]>();
const customerBySession = new Map<string, string>();
const tasksByCustomer = new Map<string, number>();
/** Signed webhook events (and grants we created from them), keyed by checkout session id. */
const eventsBySession = new Map<string, LoggedEvent[]>();

type TestSession = {
  id: string;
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

/**
 * The sandbox catalogue. Uses the configured ids when they exist in this key's account.
 * Otherwise it finds or creates them (test mode only), so any hackathon sandbox key works.
 */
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

/** Placeholders such as "sk_test_..." count as unset, so the app uses its built-in Stripe test checkout. */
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
    // Sandbox only: refuse live keys outright.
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


/** The customer's active Saarthi subscription, read from Stripe (the source of truth). */
async function activePlan(s: Stripe, customer: string): Promise<{ plan: string; id: string; nextBill: number | null } | null> {
  const subs = await s.subscriptions.list({ customer, status: 'active', limit: 10 });
  const sub = subs.data.find((x) => x.metadata?.app === 'saarthi') ?? subs.data[0];
  if (!sub) return null;
  const item = sub.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
  return { plan: sub.metadata?.plan ?? 'family', id: sub.id, nextBill: item?.current_period_end ?? null };
}

/** Dues Saarthi can settle in the payer's own currency. Amounts in USD cents. */
const DUES: Record<string, { name: string; for: string; usdCents: number }> = {
  'mom-health-renewal': { name: "Mom's health insurance renewal", for: 'Mom, back home', usdCents: 28900 },
};



/** Test-mode payer location: Stripe reads +location_XX in the payer email to show Adaptive Pricing for that country. */
function payerFields(body: { customer?: unknown; payer?: unknown }): Record<string, unknown> {
  const payer = String(body?.payer || '');
  const customer = /^cus_[A-Za-z0-9]+$/.test(String(body?.customer || '')) ? String(body.customer) : '';
  if (/^[A-Z]{2}$/.test(payer)) return { customer_email: `payer+location_${payer}@example.com`, customer_creation: 'always' };
  return customer ? { customer } : { customer_creation: 'always' };
}


/** Payer country -> the currency Saarthi charges in at Checkout. */
const PAYER_CURRENCY: Record<string, string> = { GB: 'gbp', AE: 'aed', DE: 'eur', CA: 'cad', SG: 'sgd' };
/** Indicative fallback rates per 1 USD, used only if the live rate lookup fails. AED is pegged. */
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
/** Price a USD amount in the payer's own currency (whole minor units). Null means charge in USD. */
async function localPrice(body: { payer?: unknown }, usdCents: number): Promise<{ currency: string; amount: number; rate: number; source: string } | null> {
  const cur = PAYER_CURRENCY[String(body?.payer || '')];
  if (!cur) return null;
  const { rates, source } = await fxRates();
  const rate = rates[cur];
  return { currency: cur, amount: Math.round(usdCents * rate), rate, source };
}

/** Prepaid wallet top-ups: what the family pays, and the credit it gets ($ for $). */
const TOPUPS: Record<string, number> = { '10': 1000, '25': 2500, '50': 5000 };

/**
 * Turn a paid top-up Checkout session into a Stripe Billing credit grant (idempotent).
 * Called by the signed webhook and, as a fallback, when the wallet page checks the session.
 */
async function grantForSession(s: Stripe, session: Stripe.Checkout.Session, via: 'webhook' | 'api'): Promise<Stripe.Billing.CreditGrant | null> {
  if (session.metadata?.kind !== 'topup' || session.payment_status !== 'paid') return null;
  const customer = idOf(session.customer);
  if (!customer) return null;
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

/** Wallet balance: credit granted in Stripe minus completed tasks reported to the Stripe meter. */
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
      /* summaries can lag; fall back to tasks seen by this server */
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
      // Unsigned or tampered: reject, and never act on it.
      res.status(400).send('Signature verification failed');
      return;
    }

    const obj = event.data.object as unknown as Record<string, unknown>;
    const customer = idOf(obj.customer);
    const logged: LoggedEvent = { id: event.id, type: event.type, created: event.created, source: 'webhook' };
    if (event.type.startsWith('checkout.session.')) {
      if (customer) customerBySession.set(String(obj.id), customer);
      logSession(String(obj.id), logged);
    }
    logEvent(customer, logged);
    if (event.type === 'checkout.session.completed') {
      // Money landed: credit the family wallet from the signed event itself.
      grantForSession(s, event.data.object as Stripe.Checkout.Session, 'webhook').catch((e) => console.error('credit grant failed', (e as Error).message));
    }
    res.json({ received: true });
  });
}

export function registerBillingRoutes(app: Express): void {
  app.get('/api/billing/config', (_req, res) => {
    res.json({
      configured: true,
      stripeApi: Boolean(realKey(process.env.STRIPE_SECRET_KEY)),
      webhook: Boolean(realWhsec(process.env.STRIPE_WEBHOOK_SECRET)),
      mode: 'test',
    });
  });

  app.post('/api/billing/checkout', async (req, res) => {
    try {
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
      const customer = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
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
        metadata: { app: 'saarthi', plan },
        subscription_data: { metadata: { app: 'saarthi', plan } },
      });
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Preview what the payer will be charged in their own currency. */
  app.get('/api/billing/fx', async (req, res) => {
    const usd = Math.max(0, Math.min(1_000_000, Number(req.query.usd_cents || 0)));
    const lp = await localPrice({ payer: req.query.payer }, usd);
    res.json(lp ? { ...lp, usdCents: usd } : { currency: 'usd', amount: usd, rate: 1, source: 'usd', usdCents: usd });
  });

  /** Pay a family member's bill back home from abroad: one-off Checkout payment in USD (adaptive pricing shows local currency). */
  app.post('/api/billing/pay-due', async (req, res) => {
    try {
      const due = DUES[String(req.body?.due || '')];
      if (!due) { res.status(400).json({ error: 'Unknown due.' }); return; }
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) { res.status(400).json({ error: 'Bad origin' }); return; }
      const lp = await localPrice(req.body, due.usdCents);
      const customer = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
      const s = stripe();
      if (!s) {
        const id = randId('cs_test_');
        testSessions.set(id, {
          id,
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
        res.json({ url: `${origin}/saarthi/app/stripe-checkout.html?session_id=${encodeURIComponent(id)}` });
        return;
      }
      const session = await s.checkout.sessions.create({
        mode: 'payment',
        line_items: [{ quantity: 1, price_data: { currency: lp?.currency ?? 'usd', unit_amount: lp?.amount ?? due.usdCents, product_data: { name: due.name, description: `For ${due.for}. Paid from abroad through Saarthi.` } } }],
        ...(payerFields(req.body) as object),
        success_url: `${origin}/saarthi/app/done.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/saarthi/app/pay.html?cancelled=1`,
        billing_address_collection: 'auto',
        metadata: { app: 'saarthi', kind: 'due', due: String(req.body.due), for: due.for, usd_cents: String(due.usdCents), ...(lp ? { fx_rate: String(lp.rate), fx_source: lp.source } : {}) },
        payment_intent_data: { metadata: { app: 'saarthi', kind: 'due', due: String(req.body.due) } },
      });
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Test-mode Checkout session lookup for stripe-checkout.html when STRIPE_SECRET_KEY is not configured. */
  app.get('/api/billing/test-session', (req, res) => {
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

  /** Completes a test-mode Checkout session after card submission on stripe-checkout.html. */
  app.post('/api/billing/test-complete', (req, res) => {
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
      const customer = ses.customer || randId('cus_test_');
      ses.customer = customer;
      ses.country = country;
      ses.status = 'complete';
      ses.paymentStatus = 'paid';
      customerBySession.set(ses.id, customer);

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

  /** Is this customer already on a paid plan? Read live from Stripe so a paid user is never asked again. */
  app.get('/api/billing/account', async (req, res) => {
    try {
      const customer = String(req.query.customer || '');
      if (!/^cus_[A-Za-z0-9_]+$/.test(customer)) { res.status(400).json({ error: 'customer id required' }); return; }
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
      // Paid plans unlock only from Stripe: an active subscription, or a paid wallet top-up (Pay as you go).
      let plan = active?.plan ?? 'free';
      if (!active) { const w = await walletFor(s, customer); if ((w.grantedCents ?? 0) > 0) plan = 'payg'; }
      res.json({ customer, active: Boolean(active), plan, subscription: active?.id ?? null, nextBill: active?.nextBill ?? null });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Every Saarthi payment, read from Stripe: plans and family dues. Scoped to a customer when one is given. */
  app.get('/api/billing/transactions', async (req, res) => {
    try {
      const raw = String(req.query.customer || '');
      const customer = /^cus_[A-Za-z0-9_]+$/.test(raw) ? raw : undefined;
      const s = stripe();
      if (!s) {
        const rows = [...testSessions.values()]
          .filter((x) => x.status === 'complete' && (!customer || x.customer === customer))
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
        res.json({ scope: customer ? 'customer' : 'recent', transactions: rows });
        return;
      }
      const list = await s.checkout.sessions.list({ limit: 50, ...(customer ? { customer } : {}) });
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
      res.json({ scope: customer ? 'customer' : 'recent', transactions: rows });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Prepaid top-up for the family wallet (pay as you go). One-off Checkout; adaptive pricing shows local currency. */
  app.post('/api/billing/topup', async (req, res) => {
    try {
      const key = String(req.body?.amount || '25');
      const cents = TOPUPS[key];
      if (!cents) { res.status(400).json({ error: 'Pick 10, 25 or 50.' }); return; }
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) { res.status(400).json({ error: 'Bad origin' }); return; }
      const cancelUrl = safeCancelUrl(origin, req.body?.cancelPath, '/saarthi/app/wallet.html?cancelled=1');
      const lp = await localPrice(req.body, cents);
      const customer = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : undefined;
      const s = stripe();
      if (!s) {
        const id = randId('cs_test_');
        testSessions.set(id, {
          id,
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
        res.json({ url: `${origin}/saarthi/app/stripe-checkout.html?session_id=${encodeURIComponent(id)}` });
        return;
      }
      const session = await s.checkout.sessions.create({
        mode: 'payment',
        ...(payerFields(req.body) as object),
        line_items: [{ quantity: 1, price_data: { currency: lp?.currency ?? 'usd', unit_amount: lp?.amount ?? cents, product_data: { name: `Saarthi family wallet, $${key} top-up`, description: `Covers ${cents / TASK_CENTS} tasks Saarthi completes for your family, at $0.10 each.` } } }],
        success_url: `${origin}/saarthi/app/wallet.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl,
        billing_address_collection: 'auto',
        metadata: { app: 'saarthi', kind: 'topup', credit_cents: String(cents), usd_cents: String(cents), ...(lp ? { fx_rate: String(lp.rate), fx_source: lp.source } : {}) },
        payment_intent_data: { metadata: { app: 'saarthi', kind: 'topup' } },
      });
      res.json({ url: session.url });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Wallet: credit grants and metered usage from Stripe. With session_id, also confirms a fresh top-up (webhook fallback). */
  app.get('/api/billing/wallet', async (req, res) => {
    try {
      let customer = /^cus_[A-Za-z0-9_]+$/.test(String(req.query.customer || '')) ? String(req.query.customer) : '';
      const sid = String(req.query.session_id || '');
      let fresh: { cents: number; currency: string | null; amount: number | null; conversion: unknown; presentment: unknown } | null = null;
      const s = stripe();
      if (!s) {
        if (/^cs_test_[A-Za-z0-9_]+$/.test(sid)) {
          const ses = testSessions.get(sid);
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
        customer = idOf(session.customer) || customer;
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

  app.get('/api/billing/status', async (req, res) => {
    try {
      const sessionId = String(req.query.session_id || '');
      if (!/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
        res.status(400).json({ error: 'A test checkout session id is required.' });
        return;
      }
      const s = stripe();
      if (!s) {
        const ses = testSessions.get(sessionId);
        if (!ses) { res.status(404).json({ error: 'Checkout session not found.' }); return; }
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
      const customer = idOf(session.customer);
      if (customer) customerBySession.set(sessionId, customer);

      const sub = session.subscription && typeof session.subscription === 'object' ? (session.subscription as Stripe.Subscription) : null;
      const item = sub?.items?.data?.[0] as (Stripe.SubscriptionItem & { current_period_end?: number }) | undefined;
      const nextBill = item?.current_period_end ?? (sub as unknown as { current_period_end?: number } | null)?.current_period_end ?? null;

      // Events Stripe also reports through its API, shown apart from verified webhooks.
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

  app.post('/api/billing/usage', async (req, res) => {
    try {
      const sessionId = String(req.body?.sessionId || '');
      let customer = /^cus_[A-Za-z0-9_]+$/.test(String(req.body?.customer || '')) ? String(req.body.customer) : (customerBySession.get(sessionId) ?? null);
      const s = stripe();
      if (!s) {
        if (!customer && /^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
          customer = testSessions.get(sessionId)?.customer ?? null;
        }
        if (!customer) {
          res.status(400).json({ error: 'No paid family found for this session.' });
          return;
        }
        const tasks = (tasksByCustomer.get(customer) ?? 0) + 1;
        tasksByCustomer.set(customer, tasks);
        res.json({ tasks, usageCents: tasks * TASK_CENTS });
        return;
      }
      if (!customer && /^cs_test_[A-Za-z0-9]+$/.test(sessionId)) {
        customer = idOf((await s.checkout.sessions.retrieve(sessionId)).customer);
      }
      if (!customer) {
        res.status(400).json({ error: 'No paid family found for this session.' });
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
