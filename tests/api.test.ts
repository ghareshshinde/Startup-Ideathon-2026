import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { Express, NextFunction, Request, Response } from 'express';
import { resetQuotaCountersForTests } from '../server/quotaGuard.ts';

process.env.SAARTHI_NO_LISTEN = '1';

function startTestServer(app: Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const srv = http.createServer(app);
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind ephemeral port'));
        return;
      }
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((res) => srv.close(() => res())),
      });
    });
  });
}

describe('Saarthi API Security, Auth & Billing Ownership Tests', () => {
  let createSaarthiApp: (opts?: {
    authMiddleware?: (req: Request, res: Response, next: NextFunction) => void;
  }) => Express;

  before(async () => {
    const mod = await import('../server.ts');
    createSaarthiApp = mod.createSaarthiApp;
  });

  beforeEach(() => {
    resetQuotaCountersForTests();
  });

  it('serves health and public billing config without auth and enforces 401 on protected routes', async () => {
    const app = createSaarthiApp();
    const { baseUrl, close } = await startTestServer(app);
    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const health = (await healthRes.json()) as { ok: boolean; zeroCostMode: boolean };
      assert.equal(health.ok, true);
      assert.equal(health.zeroCostMode, true);

      const cfgRes = await fetch(`${baseUrl}/api/billing/config`);
      assert.equal(cfgRes.status, 200);

      const protectedRoutes: Array<[string, string, Record<string, unknown>?]> = [
        ['GET', '/api/quota'],
        ['GET', '/api/billing/transactions'],
        ['POST', '/api/read', { maskedText: 'EMI Rs 1000' }],
        ['POST', '/api/ask', { question: 'Status?', snapshot: { members: [], accounts: [], items: [] } }],
        ['POST', '/api/papers/read', { image: '' }],
        ['POST', '/api/family/read', { text: 'Nominee letter' }],
        ['POST', '/api/family/ask', { question: 'Nominee?' }],
        ['POST', '/api/family/letter', { paper: { kind: 'fixed_deposit' } }],
        ['POST', '/api/billing/checkout', { plan: 'plus' }],
        ['POST', '/api/live-token', { snapshot: { members: [], accounts: [], items: [] } }],
      ];

      for (const [method, path, body] of protectedRoutes) {
        const res = await fetch(`${baseUrl}${path}`, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} ${path}, got ${res.status}`);
      }
    } finally {
      await close();
    }
  });

  it('enforces strict tenant isolation on Stripe sandbox checkout, status, wallet, and transactions', async () => {
    const headerAuth = (req: Request, res: Response, next: NextFunction) => {
      const uid = typeof req.headers['x-test-uid'] === 'string' ? req.headers['x-test-uid'] : '';
      if (!uid) {
        res.status(401).json({ error: 'Missing test uid' });
        return;
      }
      req.user = { uid, email: `${uid}@example.com`, emailVerified: true };
      next();
    };

    const prevStripeKey = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;

    const app = createSaarthiApp({ authMiddleware: headerAuth });
    const { baseUrl, close } = await startTestServer(app);
    try {
      // User A creates a checkout session
      const checkoutRes = await fetch(`${baseUrl}/api/billing/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-uid': 'user-a' },
        body: JSON.stringify({ plan: 'plus', origin: baseUrl }),
      });
      assert.equal(checkoutRes.status, 200);
      const { url } = (await checkoutRes.json()) as { url: string };
      const sid = new URL(url).searchParams.get('session_id');
      assert.ok(sid && sid.startsWith('cs_test_'));

      // User B must be blocked (403) from reading or completing User A's session
      const bGet = await fetch(`${baseUrl}/api/billing/test-session?session_id=${encodeURIComponent(sid)}`, {
        headers: { 'x-test-uid': 'user-b' },
      });
      assert.equal(bGet.status, 403);

      const bComplete = await fetch(`${baseUrl}/api/billing/test-complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-uid': 'user-b' },
        body: JSON.stringify({ sessionId: sid, cardLast4: '4242', exp: '12/30', cvc: '424' }),
      });
      assert.equal(bComplete.status, 403);

      // User A completes checkout cleanly
      const aComplete = await fetch(`${baseUrl}/api/billing/test-complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-uid': 'user-a' },
        body: JSON.stringify({ sessionId: sid, cardLast4: '4242', exp: '12/30', cvc: '424', country: 'GB' }),
      });
      assert.equal(aComplete.status, 200);
      const completeBody = (await aComplete.json()) as { ok: boolean; customer: string };
      assert.equal(completeBody.ok, true);
      assert.ok(completeBody.customer.startsWith('cus_test_'));

      // User B cannot view User A's status or customer transactions
      const bStatus = await fetch(`${baseUrl}/api/billing/status?session_id=${encodeURIComponent(sid)}`, {
        headers: { 'x-test-uid': 'user-b' },
      });
      assert.equal(bStatus.status, 403);

      const bTx = await fetch(`${baseUrl}/api/billing/transactions?customer=${encodeURIComponent(completeBody.customer)}`, {
        headers: { 'x-test-uid': 'user-b' },
      });
      assert.equal(bTx.status, 403);

      // User B's own transaction list is empty
      const bOwnTx = await fetch(`${baseUrl}/api/billing/transactions`, {
        headers: { 'x-test-uid': 'user-b' },
      });
      assert.equal(bOwnTx.status, 200);
      const bRows = (await bOwnTx.json()) as { transactions: unknown[] };
      assert.equal(bRows.transactions.length, 0);

      // User A sees their completed transaction and quota endpoint
      const aTx = await fetch(`${baseUrl}/api/billing/transactions`, {
        headers: { 'x-test-uid': 'user-a' },
      });
      assert.equal(aTx.status, 200);
      const aRows = (await aTx.json()) as { transactions: Array<{ id: string }> };
      assert.equal(aRows.transactions.some((r) => r.id === sid), true);

      const quotaRes = await fetch(`${baseUrl}/api/quota`, {
        headers: { 'x-test-uid': 'user-a' },
      });
      assert.equal(quotaRes.status, 200);
      const quota = (await quotaRes.json()) as { zeroCostMode: boolean; searchGroundingEnabled: boolean };
      assert.equal(quota.zeroCostMode, true);
      assert.equal(quota.searchGroundingEnabled, false);
    } finally {
      if (prevStripeKey) process.env.STRIPE_SECRET_KEY = prevStripeKey;
      await close();
    }
  });
});
