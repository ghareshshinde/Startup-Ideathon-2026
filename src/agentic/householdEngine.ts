// Agentic web engine for Make it Count. It wraps the same deterministic household tools the
// voice bridge uses, so the website's agent reads the same numbers the app shows.
// Bundled to public/agentic/household-engine.js by `npm run build:agentic`, so the static
// site-actions.js and bridge files can import it without a build step.
import {
  INITIAL_FAMILY_ACCOUNTS,
  INITIAL_FAMILY_MEMBERS,
  createInitialHouseholdItems,
  getTodayISO,
} from '../engine/moneyBrain.ts';
import { createHouseholdToolExecutor } from '../engine/householdTools.ts';
import { checkNominees } from '../engine/nomineeCheck.ts';
import type { HouseholdSnapshot } from '../types/money.ts';

export const VIEWS = ['landing', 'home', 'family', 'inbox', 'ask', 'sources', 'stack'] as const;

/** The fictional demo family every visitor sees before signing in. */
export function demoSnapshot(todayISO: string = getTodayISO()): HouseholdSnapshot {
  return {
    members: INITIAL_FAMILY_MEMBERS,
    accounts: INITIAL_FAMILY_ACCOUNTS,
    items: createInitialHouseholdItems(todayISO),
    language: 'en',
    todayISO,
  };
}

/** Nominee check with readable account names, for the check_nominees action. */
export function nomineeReport(snapshot: HouseholdSnapshot) {
  const executor = createHouseholdToolExecutor(snapshot);
  const results = checkNominees(snapshot.accounts);
  const meaning: Record<string, string> = {
    ok: 'Nominee set and shares add up to 100%.',
    none: 'No nominee on file.',
    shares: 'Nominee shares do not add up to 100%.',
    minor: 'A minor nominee has no guardian named.',
  };
  return {
    ok: true,
    accounts: results.map((r) => {
      const account = snapshot.accounts.find((a) => a.id === r.accountId);
      return {
        account: account ? executor.getAccountLabel(account) : r.accountId,
        status: r.status,
        totalShare: r.totalShare,
        meaning: meaning[r.status],
      };
    }),
    needsAttention: results.filter((r) => r.status !== 'ok').length,
  };
}

/**
 * Run one read action on a snapshot. Every action here only reads; simulate_transfer
 * computes a what-if and moves no money.
 */
export function runAction(
  name: string,
  args: Record<string, unknown>,
  snapshot: HouseholdSnapshot,
): unknown {
  if (name === 'check_nominees') return nomineeReport(snapshot);
  const result = createHouseholdToolExecutor(snapshot).executeTool(name, args) as Record<string, unknown>;
  if (result && typeof result === 'object' && 'error' in result && !('ok' in result)) {
    return { ok: false, reason: String(result.error) };
  }
  return result;
}
