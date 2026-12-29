/**
 * $0 Hard-Stop Guard & Quota Enforcement.
 *
 * GCP billing budgets notify only; they cannot auto-cut Vertex/Gemini calls.
 * This module enforces strict $0 safeguards inside the application:
 *   1. Model allowlist locked to free-tier models (gemini-4-hydrogen, gemini-4-live, gemini-3.5-flash-lite).
 *   2. Paid-only models (gemini-4-neon, gemini-4-carbon, gemini-4-argon) rejected outright.
 *   3. Per-user and global daily request caps for AI text/vision and Live voice sessions.
 *   4. Search grounding gated off by default unless ENABLE_SEARCH_GROUNDING=true.
 */

import { nebiusEnabled, nebiusModel } from './nebius.ts';

export const FREE_TIER_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-live',
  'gemini-3.5-flash-lite',
]);

export const PAID_ONLY_MODELS = new Set([
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
]);

export const LIVE_SESSION_MAX_MS = 120_000; // Hard 2-minute session cap

function envInt(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : fallback;
}

export function isZeroCostMode(): boolean {
  return process.env.SAARTHI_ZERO_COST_MODE !== 'false';
}

export function isSearchGroundingEnabled(): boolean {
  return process.env.ENABLE_SEARCH_GROUNDING === 'true';
}

export function assertFreeTierModel(modelName: string): void {
  // Token Factory runs on prepaid hackathon credits. The daily caps below still apply to every call.
  if (nebiusEnabled() && modelName === nebiusModel()) return;
  const clean = modelName.trim().toLowerCase().replace(/^models\//, '');
  if (PAID_ONLY_MODELS.has(clean)) {
    throw new Error(`Model "${clean}" is blocked in $0 hard-stop mode.`);
  }
  if (isZeroCostMode() && !FREE_TIER_MODELS.has(clean)) {
    throw new Error(`Model "${clean}" is not in the free-tier allowlist.`);
  }
}

export function isAllowedLiveModelId(modelName: string): boolean {
  const clean = modelName.trim().toLowerCase().replace(/^models\//, '');
  if (PAID_ONLY_MODELS.has(clean)) return false;
  if (!isZeroCostMode()) return true;
  return FREE_TIER_MODELS.has(clean);
}

interface DailyCounter {
  day: string;
  aiCalls: number;
  liveSessions: number;
}

const userCounters = new Map<string, DailyCounter>();
let globalCounter: DailyCounter = {
  day: currentUtcDay(),
  aiCalls: 0,
  liveSessions: 0,
};

function currentUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextUtcMidnightISO(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

function ensureUserCounter(uid: string, day: string): DailyCounter {
  const prev = userCounters.get(uid);
  if (!prev || prev.day !== day) {
    const fresh = { day, aiCalls: 0, liveSessions: 0 };
    userCounters.set(uid, fresh);
    return fresh;
  }
  return prev;
}

function ensureGlobalCounter(day: string): DailyCounter {
  if (globalCounter.day !== day) {
    globalCounter = { day, aiCalls: 0, liveSessions: 0 };
  }
  return globalCounter;
}

export type QuotaOutcome =
  | {
      ok: true;
      remainingUser: number;
      remainingGlobal: number;
      resetAtISO: string;
    }
  | {
      ok: false;
      scope: 'user' | 'global';
      limit: number;
      resetAtISO: string;
      message: string;
    };

export function tryConsumeAiQuota(uid: string, kind: 'ai' | 'live' = 'ai'): QuotaOutcome {
  const day = currentUtcDay();
  const user = ensureUserCounter(uid, day);
  const global = ensureGlobalCounter(day);
  const resetAtISO = nextUtcMidnightISO();

  const userLimit =
    kind === 'live'
      ? envInt('SAARTHI_DAILY_USER_LIVE_LIMIT', 20)
      : envInt('SAARTHI_DAILY_USER_AI_LIMIT', 60);
  const globalLimit =
    kind === 'live'
      ? envInt('SAARTHI_DAILY_GLOBAL_LIVE_LIMIT', 100)
      : envInt('SAARTHI_DAILY_GLOBAL_AI_LIMIT', 300);

  const userUsed = kind === 'live' ? user.liveSessions : user.aiCalls;
  const globalUsed = kind === 'live' ? global.liveSessions : global.aiCalls;

  if (userUsed >= userLimit) {
    return {
      ok: false,
      scope: 'user',
      limit: userLimit,
      resetAtISO,
      message:
        kind === 'live'
          ? `Free daily Live voice allowance (${userLimit}/day) reached to keep costs at $0.`
          : `Free daily AI allowance (${userLimit}/day) reached; using Saarthi's built-in rules engine.`,
    };
  }

  if (globalUsed >= globalLimit) {
    return {
      ok: false,
      scope: 'global',
      limit: globalLimit,
      resetAtISO,
      message:
        kind === 'live'
          ? 'Daily free Live voice capacity reached; text Ask Saarthi and rules stay available.'
          : 'Daily free AI capacity reached; Saarthi is answering from its rules engine.',
    };
  }

  if (kind === 'live') {
    user.liveSessions += 1;
    global.liveSessions += 1;
  } else {
    user.aiCalls += 1;
    global.aiCalls += 1;
  }

  return {
    ok: true,
    remainingUser: Math.max(0, userLimit - (userUsed + 1)),
    remainingGlobal: Math.max(0, globalLimit - (globalUsed + 1)),
    resetAtISO,
  };
}

export function getQuotaStatus(uid: string) {
  const day = currentUtcDay();
  const user = ensureUserCounter(uid, day);
  const global = ensureGlobalCounter(day);

  const userAiLimit = envInt('SAARTHI_DAILY_USER_AI_LIMIT', 60);
  const userLiveLimit = envInt('SAARTHI_DAILY_USER_LIVE_LIMIT', 20);
  const globalAiLimit = envInt('SAARTHI_DAILY_GLOBAL_AI_LIMIT', 300);
  const globalLiveLimit = envInt('SAARTHI_DAILY_GLOBAL_LIVE_LIMIT', 100);

  return {
    zeroCostMode: isZeroCostMode(),
    searchGroundingEnabled: isSearchGroundingEnabled(),
    liveSessionMaxSeconds: Math.floor(LIVE_SESSION_MAX_MS / 1000),
    day,
    resetAtISO: nextUtcMidnightISO(),
    ai: {
      used: user.aiCalls,
      limit: userAiLimit,
      remaining: Math.max(0, userAiLimit - user.aiCalls),
      globalRemaining: Math.max(0, globalAiLimit - global.aiCalls),
    },
    live: {
      used: user.liveSessions,
      limit: userLiveLimit,
      remaining: Math.max(0, userLiveLimit - user.liveSessions),
      globalRemaining: Math.max(0, globalLiveLimit - global.liveSessions),
    },
  };
}

export function resetQuotaCountersForTests(): void {
  userCounters.clear();
  globalCounter = {
    day: currentUtcDay(),
    aiCalls: 0,
    liveSessions: 0,
  };
}
