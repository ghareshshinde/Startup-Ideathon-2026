import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { maskSensitiveData } from './src/engine/masker.ts';
import { apiRateLimit, guardEgress, securityHeaders } from './server/security.ts';
import { readMoneyMailByRules } from './server/ruleReader.ts';
import { evaluateHouseholdMoney } from './src/engine/moneyBrain.ts';
import { runSaarthiAsk } from './server/saarthiAgent.ts';
import { registerBillingRoutes, registerBillingWebhook } from './server/billing.ts';
import { registerPaperDrawer } from './server/paperReader.ts';
import { registerFamilyAI } from './server/familyAgent.ts';
import { askLive, firstOf } from './server/geminiJson.ts';
import { requireAuth } from './server/firebaseAuth.ts';
import { createNebiusClient, nebiusEnabled, nebiusLabel, nebiusModel } from './server/nebius.ts';
import {
  assertFreeTierModel,
  getQuotaStatus,
  isAllowedLiveModelId,
  isZeroCostMode,
  tryConsumeAiQuota,
} from './server/quotaGuard.ts';
import {
  attachLiveVoiceServer,
  createLiveEphemeralSession,
  executeScopedLiveTool,
  getLiveVoiceStatus,
  initLiveVoiceDiscovery,
} from './server/liveVoiceBridge.ts';
import type { HouseholdSnapshot, Language } from './src/types/money.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = nebiusEnabled() ? nebiusModel() : 'gemini-4-hydrogen';
assertFreeTierModel(MODEL_NAME);

const VALID_CATEGORIES = new Set([
  'Income',
  'Due',
  'Investment',
  'Asset',
  'Liability',
  'Insurance',
]);
const VALID_FREQUENCIES = new Set(['once', 'monthly', 'quarterly', 'yearly']);
const VALID_OWNERS = new Set(['Self', 'Father', 'Mother', 'Child', 'Spouse']);

function clampWords(text: unknown, maxWords: number, fallback: string): string {
  if (typeof text !== 'string' || !text.trim()) return fallback;
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, maxWords).join(' ');
}

function normalizeISO(dateVal: unknown, fallbackISO: string): string {
  if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateVal.trim())) {
    return dateVal.trim();
  }
  return fallbackISO;
}

function normalizeNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[₹,\s]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function normalizeLast4(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const digits = val.replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  return undefined;
}

const ITEM_PROPERTIES = {
  category: {
    type: Type.STRING,
    enum: ['Income', 'Due', 'Investment', 'Asset', 'Liability', 'Insurance'],
  },
  name: { type: Type.STRING },
  provider: { type: Type.STRING },
  amount: {
    type: Type.NUMBER,
    description: 'Primary INR amount as a plain number without commas.',
  },
  date: {
    type: Type.STRING,
    description: 'Relevant date in YYYY-MM-DD format resolved against referenceDate.',
  },
  frequency: {
    type: Type.STRING,
    enum: ['once', 'monthly', 'quarterly', 'yearly'],
  },
  owner: {
    type: Type.STRING,
    enum: ['Self', 'Father', 'Mother', 'Child', 'Spouse'],
  },
  borrowerOrBeneficiary: {
    type: Type.STRING,
    description:
      'Name or relation of borrower, policyholder, or beneficiary if mentioned (e.g. Aarav, Priya, Rajesh, Sunita, Rohan, Father, Mother).',
  },
  accountBank: {
    type: Type.STRING,
    description:
      'Bank name that pays or receives the money when mentioned (e.g. HDFC, SBI, ICICI, Axis).',
  },
  accountLast4: {
    type: Type.STRING,
    description:
      'Last 4 digits of the debit or credit bank account if present (including from masked XXXX1234).',
  },
  confidence: {
    type: Type.NUMBER,
    description: 'Extraction confidence between 0 and 1.',
  },
  sourceQuotes: {
    type: Type.OBJECT,
    properties: {
      amount: {
        type: Type.STRING,
        description: 'Exact verbatim substring from input showing the amount.',
      },
      date: {
        type: Type.STRING,
        description: 'Exact verbatim substring from input showing the date or timing.',
      },
    },
    required: ['amount', 'date'],
  },
  explanationEn: {
    type: Type.STRING,
    description: 'Plain English explanation, strictly 12 words maximum.',
  },
  explanationHi: {
    type: Type.STRING,
    description: 'Natural Hindi (Devanagari) explanation, strictly 12 words maximum.',
  },
  incomeStatus: {
    type: Type.STRING,
    enum: ['credited', 'expected'],
  },
  autoDebit: {
    type: Type.BOOLEAN,
  },
  failed: {
    type: Type.BOOLEAN,
  },
  currentValue: {
    type: Type.NUMBER,
  },
  outstanding: {
    type: Type.NUMBER,
  },
  interestRate: {
    type: Type.NUMBER,
  },
  emi: {
    type: Type.NUMBER,
  },
  cover: {
    type: Type.NUMBER,
  },
  premium: {
    type: Type.NUMBER,
  },
  expiry: {
    type: Type.STRING,
  },
};

const ITEM_REQUIRED = [
  'category',
  'name',
  'provider',
  'amount',
  'date',
  'frequency',
  'owner',
  'confidence',
  'sourceQuotes',
  'explanationEn',
  'explanationHi',
];

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: ITEM_PROPERTIES,
        required: ITEM_REQUIRED,
      },
    },
  },
  required: ['items'],
};

const BATCH_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    results: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          messageId: {
            type: Type.STRING,
            description: 'Exact messageId from the input batch.',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: ITEM_PROPERTIES,
              required: ITEM_REQUIRED,
            },
          },
        },
        required: ['messageId', 'items'],
      },
    },
  },
  required: ['results'],
};

const MAX_BATCH_MESSAGES = 10;
const CIRCUIT_BREAKER_THRESHOLD = 3;
const CIRCUIT_BREAKER_MS = 60_000;

const inFlightReadSessions = new Set<string>();
let consecutiveReadQuotaErrors = 0;
let readCircuitOpenUntilMs = 0;

function sanitizeServerErrorOneLine(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message || err.name
      : typeof err === 'string'
      ? err
      : 'Unexpected server error';
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]')
    .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [redacted]')
    .replace(/auth_tokens\/[^\s&"']+/gi, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

function isQuotaServerError(err: unknown): boolean {
  const status =
    err && typeof err === 'object' && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  if (status === 429) return true;
  const msg = sanitizeServerErrorOneLine(err);
  return /429|RESOURCE_EXHAUSTED|quota|rate\s*limit|too\s+many\s+requests/i.test(msg);
}

function extractRetryAfterSeconds(err: unknown, fallbackSeconds = 30): number {
  const msg = sanitizeServerErrorOneLine(err);
  const secMatch =
    msg.match(/retry\s*(?:in|after)\s*(\d+(?:\.\d+)?)\s*s/i) ??
    msg.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (secMatch) {
    const parsed = Math.ceil(Number(secMatch[1]));
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(180, Math.max(5, parsed));
    }
  }
  return fallbackSeconds;
}

function buildReadSystemInstruction(referenceDate: string, isBatch: boolean): string {
  return [
    'You extract structured Indian household financial items from SMS, emails, statements, or notices in English, Hindi, or Hinglish.',
    `Reference today date: ${referenceDate}. Resolve relative dates (e.g., "in 3 days", "tomorrow", "yesterday", "by 25th") into YYYY-MM-DD relative to ${referenceDate}.`,
    isBatch
      ? 'You will receive up to 10 masked messages, each tagged with its exact messageId. Return JSON matching the schema with a "results" array containing { messageId, items } for each message. If a message has no actionable financial item (e.g., promotional offer or OTP), return an empty items array for that messageId.'
      : 'Return JSON matching the schema with an "items" array. Extract every distinct financial item mentioned in the text.',
    'Do NOT compute risk statuses, cashflow gaps, net worth, or action advice.',
    'Also extract when present in the text:',
    '- borrowerOrBeneficiary: the person name or relation (e.g. Aarav, Priya, Rajesh, Sunita, Rohan, Father, Mother, Spouse).',
    '- accountBank: the debit or credit bank name (e.g. HDFC, SBI, ICICI, Axis) if a paying or receiving bank account is mentioned.',
    '- accountLast4: the 4 digits of the debit/credit bank account (e.g. "4821" from "XXXX4821" or "A/c XXXX4821") if present.',
    'Category rules:',
    '- Income: salary, pension, dividend, rent received, refund. Set incomeStatus ("credited" or "expected").',
    '- Due: EMI payment due, credit card bill, utility bill, bounced EMI. Set autoDebit and failed (true if bounced/insufficient funds).',
    '- Investment: mutual fund, SIP, stocks, PPF, EPF, FD, gold bond. Set currentValue in INR.',
    '- Asset: property, gold holdings, savings balance, vehicle value.',
    '- Liability: home loan, education loan, car loan, personal loan balance. Set outstanding, interestRate, emi.',
    '- Insurance: life, health, term, motor policy. Set cover, premium, expiry (YYYY-MM-DD). Use premium as amount when stated.',
    'Owner defaults to "Self" unless Father, Mother, Child, or Spouse is mentioned.',
    'sourceQuotes.amount and sourceQuotes.date must be exact verbatim snippets copied from the provided masked text.',
    'explanationEn must be plain English, strictly 12 words or fewer.',
    'explanationHi must be natural Hindi in Devanagari script, strictly 12 words or fewer.',
  ].join('\n');
}

function sanitizeExtractedItem(
  entry: Record<string, unknown>,
  idx: number,
  referenceDate: string
): Record<string, unknown> {
  const category = VALID_CATEGORIES.has(String(entry.category))
    ? String(entry.category)
    : 'Due';
  const frequency = VALID_FREQUENCIES.has(String(entry.frequency))
    ? String(entry.frequency)
    : 'once';
  const owner = VALID_OWNERS.has(String(entry.owner))
    ? String(entry.owner)
    : 'Self';

  const amount = normalizeNumber(entry.amount) ?? 0;
  const date = normalizeISO(entry.date, referenceDate);
  const confRaw = normalizeNumber(entry.confidence) ?? 0.85;
  const confidence = Math.max(0, Math.min(1, confRaw));

  const quotesObj =
    entry.sourceQuotes && typeof entry.sourceQuotes === 'object'
      ? (entry.sourceQuotes as Record<string, unknown>)
      : {};

  const baseItem: Record<string, unknown> = {
    id: `item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    category,
    name:
      typeof entry.name === 'string' && entry.name.trim()
        ? entry.name.trim()
        : `${category} Item`,
    provider:
      typeof entry.provider === 'string' && entry.provider.trim()
        ? entry.provider.trim()
        : 'Institution',
    amount: Math.max(0, amount),
    date,
    frequency,
    owner,
    ownerMemberId: '',
    accountId: null,
    confidence,
    sourceQuotes: {
      amount:
        typeof quotesObj.amount === 'string' && quotesObj.amount.trim()
          ? quotesObj.amount.trim()
          : `₹${Math.round(amount).toLocaleString('en-IN')}`,
      date:
        typeof quotesObj.date === 'string' && quotesObj.date.trim()
          ? quotesObj.date.trim()
          : date,
    },
    explanationEn: clampWords(
      entry.explanationEn,
      12,
      'Extracted household financial entry from your message.'
    ),
    explanationHi: clampWords(
      entry.explanationHi,
      12,
      'आपके संदेश से वित्तीय विवरण निकाला गया है।'
    ),
    isPaid: false,
  };

  if (
    typeof entry.borrowerOrBeneficiary === 'string' &&
    entry.borrowerOrBeneficiary.trim()
  ) {
    baseItem.borrowerOrBeneficiary = entry.borrowerOrBeneficiary.trim();
  }
  if (typeof entry.accountBank === 'string' && entry.accountBank.trim()) {
    baseItem.accountBank = entry.accountBank.trim();
  }
  const last4 = normalizeLast4(entry.accountLast4);
  if (last4) {
    baseItem.accountLast4 = last4;
  }

  if (category === 'Income') {
    baseItem.incomeStatus =
      entry.incomeStatus === 'credited' ? 'credited' : 'expected';
  }
  if (category === 'Due') {
    baseItem.autoDebit = Boolean(entry.autoDebit);
    baseItem.failed = Boolean(entry.failed);
  }
  if (category === 'Investment') {
    const cv = normalizeNumber(entry.currentValue);
    if (cv !== undefined) baseItem.currentValue = Math.max(0, cv);
  }
  if (category === 'Liability') {
    const out = normalizeNumber(entry.outstanding);
    const rate = normalizeNumber(entry.interestRate);
    const emi = normalizeNumber(entry.emi);
    if (out !== undefined) baseItem.outstanding = Math.max(0, out);
    if (rate !== undefined) baseItem.interestRate = Math.max(0, rate);
    if (emi !== undefined) baseItem.emi = Math.max(0, emi);
  }
  if (category === 'Insurance') {
    const cover = normalizeNumber(entry.cover);
    const premium = normalizeNumber(entry.premium);
    if (cover !== undefined) baseItem.cover = Math.max(0, cover);
    if (premium !== undefined) baseItem.premium = Math.max(0, premium);
    if (
      typeof entry.expiry === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(entry.expiry.trim())
    ) {
      baseItem.expiry = entry.expiry.trim();
    }
  }

  return baseItem;
}

function createGeminiClient(apiVersion?: string): GoogleGenAI {
  if (nebiusEnabled()) return createNebiusClient();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function respondWithRuleReads(
  res: express.Response,
  rawMessages: unknown,
  referenceDate: string
): void {
  const list = Array.isArray(rawMessages) ? rawMessages : [];
  let idx = 0;
  const results = list
    .filter(
      (m): m is { id: string; maskedText: string } =>
        Boolean(m && typeof m === 'object' && typeof (m as { id?: unknown }).id === 'string' && typeof (m as { maskedText?: unknown }).maskedText === 'string')
    )
    .slice(0, MAX_BATCH_MESSAGES)
    .map((m) => {
      const safe = maskSensitiveData(m.maskedText).maskedText;
      const items = readMoneyMailByRules(safe, referenceDate).map((it) => {
        const out = sanitizeExtractedItem(it as unknown as Record<string, unknown>, idx, referenceDate);
        idx += 1;
        return { ...out, readBy: 'rules' };
      });
      return { messageId: m.id.trim().slice(0, 80), items };
    });
  console.warn(`[Saarthi /api/read] Gemini unavailable, read ${results.length} message(s) with rules`);
  res.setHeader('x-saarthi-read-by', 'rules'); res.json({ results, readBy: 'rules' });
}

export function createSaarthiApp(options: { authMiddleware?: express.RequestHandler } = {}) {
  const app = express();
  const authGuard = options.authMiddleware ?? requireAuth;

  app.set('trust proxy', 1);
  app.use(securityHeaders);
  // The payment provider signs the raw body, so the webhook goes before the JSON parser.
  registerBillingWebhook(app);
  app.use('/api', apiRateLimit);

  const liveModel = async () => {
    const s = await getLiveVoiceStatus().catch(() => null);
    return s?.ok && s.model && isAllowedLiveModelId(s.model) ? s.model : undefined;
  };

  registerPaperDrawer(app, createGeminiClient, MODEL_NAME, liveModel, authGuard);
  app.use(express.json({ limit: '200kb' }));

  registerBillingRoutes(app, authGuard);
  registerFamilyAI(app, createGeminiClient, MODEL_NAME, liveModel, authGuard);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, zeroCostMode: isZeroCostMode(), aiProvider: nebiusEnabled() ? 'nebius-token-factory' : 'gemini', model: MODEL_NAME });
  });

  app.get('/api/quota', authGuard, (req, res) => {
    const uid = req.user?.uid || req.ip || 'anonymous';
    res.json(getQuotaStatus(uid));
  });

  app.post('/api/read', authGuard, async (req, res) => {
    const sessionKey =
      (typeof req.headers['x-saarthi-session'] === 'string' &&
        req.headers['x-saarthi-session'].trim().slice(0, 64)) ||
      req.ip ||
      'default';

    // Circuit breaker check: fast-fail for 60s after 3 consecutive quota errors
    const now = Date.now();
    if (now < readCircuitOpenUntilMs && Array.isArray(req.body?.messages)) {
      respondWithRuleReads(
        res,
        req.body.messages,
        normalizeISO(req.body?.referenceDate, new Date().toISOString().slice(0, 10))
      );
      return;
    }
    if (now < readCircuitOpenUntilMs && typeof req.body?.maskedText === 'string' && req.body.maskedText.trim()) {
      const refDate = normalizeISO(req.body?.referenceDate, new Date().toISOString().slice(0, 10));
      const items = readMoneyMailByRules(maskSensitiveData(req.body.maskedText).maskedText, refDate).map((it, idx) => ({
        ...sanitizeExtractedItem(it as unknown as Record<string, unknown>, idx, refDate),
        readBy: 'rules',
      }));
      res.setHeader('x-saarthi-read-by', 'rules'); res.json({ items, readBy: 'rules' });
      return;
    }
    if (now < readCircuitOpenUntilMs) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((readCircuitOpenUntilMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: 'Gemini limit reached. Please wait before resuming.',
        retryAfterSeconds,
        circuitOpen: true,
      });
      return;
    }

    // At most 1 Gemini read call in flight per session
    if (inFlightReadSessions.has(sessionKey)) {
      res.setHeader('Retry-After', '5');
      res.status(429).json({
        error: 'Another read is already in progress.',
        retryAfterSeconds: 5,
        inFlight: true,
      });
      return;
    }

    const isBatchRequest = Array.isArray(req.body?.messages);
    const todayFallback = new Date().toISOString().slice(0, 10);
    const referenceDate = normalizeISO(req.body?.referenceDate, todayFallback);

    if (isBatchRequest) {
      const validBatch = (req.body.messages as unknown[])
        .filter(
          (m): m is { id: string; maskedText: string } =>
            Boolean(
              m &&
                typeof m === 'object' &&
                typeof (m as { id?: unknown }).id === 'string' &&
                (m as { id: string }).id.trim().length > 0 &&
                typeof (m as { maskedText?: unknown }).maskedText === 'string' &&
                (m as { maskedText: string }).maskedText.trim().length > 0
            )
        )
        .slice(0, MAX_BATCH_MESSAGES);

      if (validBatch.length === 0) {
        res.status(400).json({ error: 'At least one masked message is required.' });
        return;
      }

      inFlightReadSessions.add(sessionKey);
      try {
        // Defense-in-depth re-masking before Gemini
        const safeMessages = validBatch.map((m) => ({
          id: m.id.trim().slice(0, 80),
          maskedText: maskSensitiveData(m.maskedText.trim()).maskedText.slice(
            0,
            2400
          ),
        }));

        const uid = req.user?.uid || req.ip || 'anonymous';
        const quota = tryConsumeAiQuota(uid, 'ai');
        if (!quota.ok) {
          respondWithRuleReads(res, safeMessages, referenceDate);
          return;
        }

        const batchPrompt = safeMessages
          .map(
            (m, i) =>
              `--- MESSAGE ${i + 1} (messageId: ${m.id}) ---\n${m.maskedText}`
          )
          .join('\n\n');

        // Hydrogen first; Live free-tier fallback on transient failure.
        const contents = guardEgress(batchPrompt, '/api/read batch'), system = buildReadSystemInstruction(referenceDate, true);
        const { value: parsed, by } = await firstOf<{ results?: unknown[] }>([
          [nebiusEnabled() ? nebiusLabel() : 'Gemini 4 Hydrogen', async () => {
            const r = await createGeminiClient().models.generateContent({ model: MODEL_NAME, contents, config: { systemInstruction: system, responseMimeType: 'application/json', responseSchema: BATCH_RESPONSE_SCHEMA } });
            const out = JSON.parse((r.text ?? '').trim()) as { results?: unknown[] };
            if (!Array.isArray(out.results)) throw new Error('Empty reading');
            return out;
          }],
          ['Gemini 4 Live', async () => {
            const m = await liveModel();
            if (!m) throw new Error('No free-tier Live model');
            const out = (await askLive(createGeminiClient('v1beta'), { model: m, system, text: contents, schema: BATCH_RESPONSE_SCHEMA, timeoutMs: 40_000 })) as { results?: unknown[] };
            if (!Array.isArray(out.results)) throw new Error('Empty reading');
            return out;
          }],
        ]);
        consecutiveReadQuotaErrors = 0;

        const resultMap = new Map<string, Record<string, unknown>[]>();
        for (const m of safeMessages) {
          resultMap.set(m.id, []);
        }

        const rawResults = Array.isArray(parsed.results) ? parsed.results : [];
        let globalIdx = 0;
        for (const entry of rawResults) {
          if (!entry || typeof entry !== 'object') continue;
          const rec = entry as { messageId?: unknown; items?: unknown[] };
          const msgId =
            typeof rec.messageId === 'string' ? rec.messageId.trim() : '';
          if (!msgId || !resultMap.has(msgId)) continue;
          const rawItems = Array.isArray(rec.items) ? rec.items : [];
          const sanitized = rawItems
            .filter((it): it is Record<string, unknown> =>
              Boolean(it && typeof it === 'object')
            )
            .map((it) => {
              const out = sanitizeExtractedItem(it, globalIdx, referenceDate);
              globalIdx += 1;
              return out;
            });
          resultMap.set(msgId, sanitized);
        }

        res.json({
          by,
          results: safeMessages.map((m) => ({
            messageId: m.id,
            items: resultMap.get(m.id) ?? [],
          })),
        });
      } catch (err: unknown) {
        const cleanMsg = sanitizeServerErrorOneLine(err);
        if (isQuotaServerError(err)) {
          consecutiveReadQuotaErrors += 1;
          if (consecutiveReadQuotaErrors >= CIRCUIT_BREAKER_THRESHOLD) {
            readCircuitOpenUntilMs = Date.now() + CIRCUIT_BREAKER_MS;
          }
          respondWithRuleReads(res, validBatch, referenceDate);
          return;
        }

        // Any other Gemini failure during a Gmail scan: still read the mail with rules
        console.error(`[Saarthi /api/read] Gemini batch failed: ${cleanMsg}`);
        respondWithRuleReads(res, validBatch, referenceDate);
        return;
      } finally {
        inFlightReadSessions.delete(sessionKey);
      }
      return;
    }

    // Single-document mode (Add document modal)
    const rawInput =
      typeof req.body?.maskedText === 'string' ? req.body.maskedText.trim() : '';
    if (!rawInput) {
      res.status(400).json({ error: 'Input text is required.' });
      return;
    }

    inFlightReadSessions.add(sessionKey);
    try {
      // Defense-in-depth: mask again server-side so unmasked PII can never reach Gemini
      const safeReceipt = maskSensitiveData(rawInput);

      const uid = req.user?.uid || req.ip || 'anonymous';
      const quota = tryConsumeAiQuota(uid, 'ai');
      if (!quota.ok) {
        const ruleItems = readMoneyMailByRules(safeReceipt.maskedText, referenceDate).map(
          (it, idx) => ({ ...sanitizeExtractedItem(it as unknown as Record<string, unknown>, idx, referenceDate), readBy: 'rules' })
        );
        res.setHeader('x-saarthi-read-by', 'rules');
        res.json({ items: ruleItems, readBy: 'rules', quotaReached: true });
        return;
      }

      const ai = createGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: guardEgress(`Masked document text:\n${safeReceipt.maskedText}`, '/api/read'),
        config: {
          systemInstruction: buildReadSystemInstruction(referenceDate, false),
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });

      consecutiveReadQuotaErrors = 0;

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        console.error('[Saarthi /api/read] HTTP 502: Empty Gemini response');
        res.status(502).json({ error: 'The model returned an empty response.' });
        return;
      }

      let parsed: { items?: unknown[] };
      try {
        parsed = JSON.parse(rawJson);
      } catch (parseErr) {
        console.error(
          `[Saarthi /api/read] HTTP 502: Invalid JSON (${sanitizeServerErrorOneLine(parseErr)})`
        );
        res.status(502).json({ error: 'The model returned invalid JSON.' });
        return;
      }

      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const sanitizedItems = rawItems
        .filter((entry): entry is Record<string, unknown> =>
          Boolean(entry && typeof entry === 'object')
        )
        .map((entry, idx) => sanitizeExtractedItem(entry, idx, referenceDate));

      res.json({ items: sanitizedItems });
    } catch (err: unknown) {
      const cleanMsg = sanitizeServerErrorOneLine(err);
      if (isQuotaServerError(err)) {
        consecutiveReadQuotaErrors += 1;
      }
      // Gemini unavailable: read the masked document with deterministic rules instead
      {
        const ruleItems = readMoneyMailByRules(maskSensitiveData(rawInput).maskedText, referenceDate).map(
          (it, idx) => ({ ...sanitizeExtractedItem(it as unknown as Record<string, unknown>, idx, referenceDate), readBy: 'rules' })
        );
        if (ruleItems.length > 0) {
          console.warn(`[Saarthi /api/read] Gemini unavailable (${cleanMsg.slice(0, 60)}), read document with rules`);
          res.setHeader('x-saarthi-read-by', 'rules'); res.json({ items: ruleItems, readBy: 'rules' });
          return;
        }
      }
      if (isQuotaServerError(err)) {
        let retryAfterSeconds = extractRetryAfterSeconds(err, 30);
        if (consecutiveReadQuotaErrors >= CIRCUIT_BREAKER_THRESHOLD) {
          readCircuitOpenUntilMs = Date.now() + CIRCUIT_BREAKER_MS;
          retryAfterSeconds = Math.max(retryAfterSeconds, 60);
        }
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({
          error: 'AI limit reached.',
          retryAfterSeconds,
          quota: true,
        });
        return;
      }

      const status =
        cleanMsg.includes('API_KEY') || cleanMsg.includes('PERMISSION_DENIED')
          ? 403
          : 500;
      if (status >= 500) {
        console.error(`[Saarthi /api/read] HTTP ${status}: ${cleanMsg}`);
      }
      res.status(status).json({ error: cleanMsg });
    } finally {
      inFlightReadSessions.delete(sessionKey);
    }
  });

  app.post('/api/ask', authGuard, async (req, res) => {
    try {
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }

      const snapshot = req.body?.snapshot as HouseholdSnapshot | undefined;
      if (!snapshot || !Array.isArray(snapshot.members) || !Array.isArray(snapshot.accounts)) {
        res.status(400).json({ error: 'Household state snapshot is required.' });
        return;
      }

      const language: Language = req.body?.language === 'hi' ? 'hi' : 'en';
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (h: unknown): h is { role: 'user' | 'assistant'; text: string } =>
                Boolean(
                  h &&
                    typeof h === 'object' &&
                    ((h as { role?: unknown }).role === 'user' ||
                      (h as { role?: unknown }).role === 'assistant') &&
                    typeof (h as { text?: unknown }).text === 'string'
                )
            )
            .slice(-6)
        : [];

      const uid = req.user?.uid || req.ip || 'anonymous';
      const quota = tryConsumeAiQuota(uid, 'ai');
      if (!quota.ok) {
        throw new Error(`RESOURCE_EXHAUSTED: ${quota.message}`);
      }

      const result = await runSaarthiAsk(
        { question, history, snapshot, language, uid },
        MODEL_NAME,
        createGeminiClient
      );

      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while asking Saarthi.';
      // Gemini unavailable or daily free cap hit: answer from the money engine in code
      const snap = req.body?.snapshot as HouseholdSnapshot | undefined;
      if (snap && Array.isArray(snap.items) && Array.isArray(snap.members) && Array.isArray(snap.accounts)) {
        try {
          const lang: Language = req.body?.language === 'hi' ? 'hi' : 'en';
          const q = String(req.body?.question ?? '').toLowerCase();
          const { evaluated } = evaluateHouseholdMoney(snap.items, snap.members, snap.accounts, lang, snap.todayISO);
          const member = snap.members.find((m) =>
            [m.name, m.shortLabelEn, m.shortLabelHi].some((n) => n && q.includes(n.toLowerCase()))
          );
          const urgent = evaluated.filter(
            (e) =>
              (e.status === 'at_risk' || e.status === 'due_soon') &&
              (!member || e.item.ownerMemberId === member.id ||
                snap.accounts.some((a) => a.id === e.item.accountId && a.holderId === member.id))
          );
          const STOPW = new Set(['the', 'this', 'that', 'week', 'month', 'pay', 'can', 'his', 'her', 'my', 'is', 'will', 'when', 'what', 'premium', 'bill', 'due', 'for', 'and', 'next', 'does', 'have', 'enough']);
          const qWords = (q.match(/[a-z\u0900-\u097f]{3,}/g) ?? []).filter((w) => !STOPW.has(w) && !['needs', 'before', 'monday', 'tuesday', 'today', 'money', 'short'].includes(w));
          const scored = evaluated
            .map((e) => {
              const hay = `${e.item.name} ${e.item.provider} ${e.displayTitle}`.toLowerCase();
              const score = qWords.filter((w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(hay)).length;
              return { e, score };
            })
            .filter((x) => x.score > 0 && (!member || x.e.item.ownerMemberId === member.id ||
              snap.accounts.some((a) => a.id === x.e.item.accountId && a.holderId === member.id)))
            .sort((a, b) => b.score - a.score);
          const hit = scored[0]?.e;
          const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
          const specific = hit
            ? (() => {
                const it = hit.item;
                const amt = inr(it.premium ?? it.emi ?? it.amount);
                const when = hit.daysFromToday < 0
                  ? (lang === 'hi' ? `${-hit.daysFromToday} दिन पहले देय था` : `was due ${-hit.daysFromToday} days ago`)
                  : hit.daysFromToday === 0
                  ? (lang === 'hi' ? 'आज देय है' : 'is due today')
                  : (lang === 'hi' ? `${hit.daysFromToday} दिन में देय है` : `is due in ${hit.daysFromToday} days`);
                const ok = hit.status !== 'at_risk';
                return lang === 'hi'
                  ? `${hit.displayTitle}: ${amt} ${when}। ${ok ? 'खाते में पैसा पूरा है।' : `समय पर नहीं कटेगा। ${hit.actionLine}।`}`
                  : `${hit.displayTitle}: ${amt} ${when}. ${ok ? 'The account has enough to cover it.' : `${hit.daysFromToday < 0 ? 'It is still unpaid and the account is short.' : 'It will not go through on time.'} ${hit.actionLine}.`}`;
              })()
            : null;
          const answer = specific ?? (
            urgent.length === 0
              ? lang === 'hi'
                ? 'अगले 30 दिनों में सब कवर है।'
                : 'Everything is covered for the next 30 days.'
              : lang === 'hi'
              ? `${urgent.length} चीज़ों पर ध्यान चाहिए। पहले: ${urgent[0].actionLine}।`
              : `${urgent.length} ${urgent.length === 1 ? 'thing needs' : 'things need'} attention. First: ${urgent[0].actionLine}.`);
          res.json({
            answer,
            agentName: 'Saarthi engine',
            toolsUsed: ['money_engine'],
            usedGoogleSearch: false,
            sources: [],
            verified: true,
            engine: 'rules',
          });
          return;
        } catch {
          // fall through to the error below
        }
      }
      const status =
        message.includes('API_KEY') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 500;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/live-status', async (_req, res) => {
    const status = await getLiveVoiceStatus();
    res.json({
      model: status.model,
      ok: status.ok,
      reason: status.reason,
    });
  });

  app.post('/api/live-token', authGuard, async (req, res) => {
    try {
      const snapshot = req.body?.snapshot as HouseholdSnapshot | undefined;
      if (
        !snapshot ||
        !Array.isArray(snapshot.members) ||
        !Array.isArray(snapshot.accounts)
      ) {
        res.status(400).json({ error: 'Household state snapshot is required.' });
        return;
      }

      const language: Language = req.body?.language === 'hi' ? 'hi' : 'en';
      const uid = req.user?.uid || req.ip || 'anonymous';
      const tokenPayload = await createLiveEphemeralSession(
        createGeminiClient,
        snapshot,
        language,
        req.body?.mode === 'papers' ? 'papers' : 'chat',
        uid
      );
      res.json(tokenPayload);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not mint Gemini Live ephemeral token.';
      const status =
        message.includes('API_KEY') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/live-tool', authGuard, (req, res) => {
    const toolToken =
      typeof req.body?.toolToken === 'string' ? req.body.toolToken.trim() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!toolToken || !name) {
      res.status(400).json({ error: 'toolToken and tool name are required.' });
      return;
    }

    const args =
      req.body?.args && typeof req.body.args === 'object'
        ? (req.body.args as Record<string, unknown>)
        : {};
    const snapshot = req.body?.snapshot as HouseholdSnapshot | undefined;
    const language: Language | undefined =
      req.body?.language === 'hi'
        ? 'hi'
        : req.body?.language === 'en'
        ? 'en'
        : undefined;

    const outcome = executeScopedLiveTool({
      toolToken,
      name,
      args,
      snapshot,
      language,
      callerUid: req.user?.uid,
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json({ result: outcome.result });
  });

  app.get('/', (_req, res) => res.redirect(302, '/saarthi/'));
  return app;
}

async function startServer() {
  const app = createSaarthiApp();
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  attachLiveVoiceServer(httpServer, createGeminiClient);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Saarthi server running on http://0.0.0.0:${PORT}`);
    void initLiveVoiceDiscovery(createGeminiClient);
  });
}

if (process.env.SAARTHI_NO_LISTEN !== '1') {
  void startServer();
}
