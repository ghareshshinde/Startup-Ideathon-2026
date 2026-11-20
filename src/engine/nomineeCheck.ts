import type { FamilyAccount } from '../types/money';

export type NomineeStatus = 'ok' | 'none' | 'shares' | 'minor';

export interface NomineeResult {
  accountId: string;
  status: NomineeStatus;
  totalShare: number;
}

/** Deterministic nominee check for every family account. */
export function checkNominees(accounts: FamilyAccount[]): NomineeResult[] {
  return accounts.map((a) => {
    const list = a.nominees ?? [];
    const totalShare = list.reduce((sum, n) => sum + n.share, 0);
    let status: NomineeStatus = 'ok';
    if (list.length === 0) status = 'none';
    else if (totalShare !== 100) status = 'shares';
    else if (list.some((n) => n.isMinor && !n.guardian)) status = 'minor';
    return { accountId: a.id, status, totalShare };
  });
}
