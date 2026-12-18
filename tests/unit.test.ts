import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { maskSensitiveData } from '../src/engine/masker.ts';
import { readMoneyMailByRules, isMoneyThatCounts } from '../server/ruleReader.ts';
import {
  FREE_TIER_MODELS,
  PAID_ONLY_MODELS,
  LIVE_SESSION_MAX_MS,
  assertFreeTierModel,
  isAllowedLiveModelId,
  isSearchGroundingEnabled,
  isZeroCostMode,
  tryConsumeAiQuota,
  getQuotaStatus,
  resetQuotaCountersForTests,
} from '../server/quotaGuard.ts';
import { verifyFirebaseIdToken, clearCertCacheForTests } from '../server/firebaseAuth.ts';

function signRs256Jwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKeyPem: string
): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKeyPem).toString('base64url');
  return `${h}.${p}.${sig}`;
}

describe('PII Masking (maskSensitiveData)', () => {
  it('redacts PAN, Aadhaar, email, phone, and card/account numbers while keeping last-4', () => {
    const raw =
      'HDFC Bank A/c 50100234894821 PAN ABCDE1234F Aadhaar 1234 5678 9012 Email arjun.sharma@example.com Phone +91 98204 51234 Card 4111-1111-1111-4321 EMI Rs 42,350 due 2026-12-20.';
    const receipt = maskSensitiveData(raw);

    assert.equal(receipt.maskedText.includes('ABCDE1234F'), false);
    assert.equal(receipt.maskedText.includes('1234 5678 9012'), false);
    assert.equal(receipt.maskedText.includes('arjun.sharma@example.com'), false);
    assert.equal(receipt.maskedText.includes('98204 51234'), false);
    assert.equal(receipt.maskedText.includes('4111-1111-1111-4321'), false);
    assert.equal(receipt.maskedText.includes('50100234894821'), false);

    assert.ok(receipt.maskedText.includes('XXXX234F'));
    assert.ok(receipt.maskedText.includes('XXXX9012'));
    assert.ok(receipt.maskedText.includes('XXXX@XXXX'));
    assert.ok(receipt.maskedText.includes('XXXX4821'));
    assert.ok(receipt.maskedText.includes('Rs 42,350'));
    assert.ok(receipt.maskedText.includes('2026-12-20'));
    assert.ok(receipt.totalMasked >= 6);
  });
});

describe('Deterministic Mail Rule Reader', () => {
  it('extracts bill amount, provider, category, and resolved date', () => {
    const items = readMoneyMailByRules(
      'From: HDFC Bank\nTotal amount due Rs 23,918 on credit card ending XXXX4821 due by 25 Dec 2026.',
      '2026-12-10'
    );
    assert.equal(items.length, 1);
    assert.equal(items[0].category, 'Due');
    assert.equal(items[0].amount, 23918);
    assert.equal(items[0].date, '2026-12-25');
    assert.equal(items[0].provider, 'HDFC Bank');
  });

  it('filters out promotional offers and bounced/unpaid noise', () => {
    assert.equal(isMoneyThatCounts('Pre-approved loan offer up to Rs 5,00,000! Apply now.'), false);
    assert.equal(isMoneyThatCounts('EMI of Rs 3,499 could not be debited due to insufficient funds.'), false);
    assert.equal(readMoneyMailByRules('Pre-approved credit card cashback offer up to Rs 10,000!', '2026-12-10').length, 0);
  });
});

describe('$0 Hard-Stop Quota Guard', () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    resetQuotaCountersForTests();
    process.env.SAARTHI_ZERO_COST_MODE = 'true';
    process.env.ENABLE_SEARCH_GROUNDING = 'false';
    process.env.SAARTHI_DAILY_USER_AI_LIMIT = '2';
    process.env.SAARTHI_DAILY_GLOBAL_AI_LIMIT = '3';
    process.env.SAARTHI_DAILY_USER_LIVE_LIMIT = '1';
    process.env.SAARTHI_DAILY_GLOBAL_LIVE_LIMIT = '2';
  });

  afterEach(() => {
    process.env = { ...prevEnv };
    resetQuotaCountersForTests();
  });

  it('allows free-tier models, blocks paid-only models, and keeps Google Search off by default', () => {
    assert.equal(isZeroCostMode(), true);
    assert.equal(isSearchGroundingEnabled(), false);
    assert.equal(LIVE_SESSION_MAX_MS, 120_000);

    for (const m of FREE_TIER_MODELS) {
      assert.doesNotThrow(() => assertFreeTierModel(m));
      assert.equal(isAllowedLiveModelId(m), true);
    }
    for (const m of PAID_ONLY_MODELS) {
      assert.throws(() => assertFreeTierModel(m), /blocked in \$0 hard-stop mode/);
      assert.equal(isAllowedLiveModelId(m), false);
    }
    assert.throws(() => assertFreeTierModel('gemini-unknown-experimental'), /allowlist/);
  });

  it('enforces per-user and global daily caps for AI and Live sessions', () => {
    assert.equal(tryConsumeAiQuota('u1', 'ai').ok, true);
    assert.equal(tryConsumeAiQuota('u1', 'ai').ok, true);
    const userBlocked = tryConsumeAiQuota('u1', 'ai');
    assert.equal(userBlocked.ok, false);
    if (!userBlocked.ok) assert.equal(userBlocked.scope, 'user');

    // u2 gets 1 call before hitting global limit (3)
    assert.equal(tryConsumeAiQuota('u2', 'ai').ok, true);
    const globalBlocked = tryConsumeAiQuota('u2', 'ai');
    assert.equal(globalBlocked.ok, false);
    if (!globalBlocked.ok) assert.equal(globalBlocked.scope, 'global');

    assert.equal(tryConsumeAiQuota('u1', 'live').ok, true);
    const liveBlocked = tryConsumeAiQuota('u1', 'live');
    assert.equal(liveBlocked.ok, false);

    const status = getQuotaStatus('u1');
    assert.equal(status.zeroCostMode, true);
    assert.equal(status.ai.used, 2);
    assert.equal(status.ai.remaining, 0);
    assert.equal(status.live.used, 1);
  });
});

describe('Firebase RS256 ID Token Verification', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const projectId = 'gen-lang-client-0494334017';
  const now = 1_760_000_000;
  const certs = { 'test-kid-1': publicKey };

  beforeEach(() => clearCertCacheForTests());

  it('accepts valid verified Firebase ID token', async () => {
    const token = signRs256Jwt(
      { alg: 'RS256', kid: 'test-kid-1', typ: 'JWT' },
      {
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: 'uid_arjun_123',
        email: 'arjun@example.com',
        email_verified: true,
        iat: now - 10,
        auth_time: now - 10,
        exp: now + 3600,
      },
      privateKey
    );
    const user = await verifyFirebaseIdToken(token, { projectId, certs, nowSeconds: now });
    assert.equal(user.uid, 'uid_arjun_123');
    assert.equal(user.email, 'arjun@example.com');
    assert.equal(user.emailVerified, true);
  });

  it('rejects expired, wrong-audience, unverified-email, and tampered tokens', async () => {
    const basePayload = {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid_arjun_123',
      email: 'arjun@example.com',
      email_verified: true,
      iat: now - 100,
      exp: now + 1000,
    };

    const expired = signRs256Jwt(
      { alg: 'RS256', kid: 'test-kid-1' },
      { ...basePayload, exp: now - 120 },
      privateKey
    );
    await assert.rejects(
      () => verifyFirebaseIdToken(expired, { projectId, certs, nowSeconds: now }),
      /expired/i
    );

    const wrongAud = signRs256Jwt(
      { alg: 'RS256', kid: 'test-kid-1' },
      { ...basePayload, aud: 'wrong-project' },
      privateKey
    );
    await assert.rejects(
      () => verifyFirebaseIdToken(wrongAud, { projectId, certs, nowSeconds: now }),
      /audience/i
    );

    const unverified = signRs256Jwt(
      { alg: 'RS256', kid: 'test-kid-1' },
      { ...basePayload, email_verified: false },
      privateKey
    );
    await assert.rejects(
      () => verifyFirebaseIdToken(unverified, { projectId, certs, nowSeconds: now }),
      /Verified email required/i
    );

    const valid = signRs256Jwt({ alg: 'RS256', kid: 'test-kid-1' }, basePayload, privateKey);
    const parts = valid.split('.');
    parts[1] = Buffer.from(JSON.stringify({ ...basePayload, sub: 'attacker_uid' })).toString('base64url');
    await assert.rejects(
      () => verifyFirebaseIdToken(parts.join('.'), { projectId, certs, nowSeconds: now }),
      /signature verification failed/i
    );
  });
});
