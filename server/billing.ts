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
type LoggedEvent = { id: string; type: string; created: number; source: 'webhook' | 'api' };

/** Webhook events Stripe delivered and we verified, keyed by customer id. */
const eventsByCustomer = new Map<string, LoggedEvent[]>();
const customerBySession = new Map<string, string>();
const tasksByCustomer = new Map<string, number>();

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

/** Placeholders such as "sk_test_..." count as unset, so the app falls back to its labelled demo. */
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

function notConfigured(res: Response): void {
  res.status(503).json({
    error: 'Stripe test keys are not set on the server yet.',
    demo: true,
  });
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
    if (event.type === 'checkout.session.completed' && customer) {
      customerBySession.set(String(obj.id), customer);
    }
    logEvent(customer, { id: event.id, type: event.type, created: event.created, source: 'webhook' });
    res.json({ received: true });
  });
}

export function registerBillingRoutes(app: Express): void {
  app.get('/api/billing/config', (_req, res) => {
    res.json({
      configured: Boolean(realKey(process.env.STRIPE_SECRET_KEY)),
      webhook: Boolean(realWhsec(process.env.STRIPE_WEBHOOK_SECRET)),
      mode: 'test',
    });
  });

  app.post('/api/billing/checkout', async (req, res) => {
    try {
      const s = stripe();
      if (!s) return notConfigured(res);
      const plan: Plan = req.body?.plan === 'plus' ? 'plus' : 'family';
      const origin = String(req.body?.origin || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      if (!/^https?:\/\/[^/]+$/.test(origin)) {
        res.status(400).json({ error: 'Bad origin' });
        return;
      }
      const cat = await getCatalog(s);
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [{ price: cat[plan], quantity: 1 }];
      if (plan === 'family') lineItems.push({ price: cat.metered });

      const session = await s.checkout.sessions.create({
        mode: 'subscription',
        line_items: lineItems,
        success_url: `${origin}/saarthi/app/paid.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/saarthi/app/plan.html?cancelled=1`,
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

  app.get('/api/billing/status', async (req, res) => {
    try {
      const s = stripe();
      if (!s) return notConfigured(res);
      const sessionId = String(req.query.session_id || '');
      if (!/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) {
        res.status(400).json({ error: 'A test checkout session id is required.' });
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
        paymentStatus: session.payment_status,
        plan: session.metadata?.plan ?? 'family',
        amountTotal: session.amount_total,
        currency: session.currency,
        created: session.created,
        nextBill,
        country: session.customer_details?.address?.country ?? null,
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
      const s = stripe();
      if (!s) return notConfigured(res);
      const sessionId = String(req.body?.sessionId || '');
      let customer = customerBySession.get(sessionId) ?? null;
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
