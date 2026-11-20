import type { EvaluatedMoneyItem } from '../types/money';

/**
 * What a miss would cost, computed in code from typical Indian bank charges.
 * Typical values; they vary by bank. All charges carry 18% GST.
 */
export const CHARGES = {
  gst: 0.18,
  debitReturnFee: 500, // bank charge for a returned cheque or failed auto-debit
  lenderBounceFee: 500, // lender's charge for a missed EMI
  penalInterestPa: 0.24, // penal interest on an overdue EMI, per year
  overdueDays: 10, // assume the miss is fixed after about 10 days
  cardInterestPm: 0.0375, // credit card interest per month
  cardLateFee: (bill: number) => (bill > 50000 ? 1300 : bill > 25000 ? 1000 : bill > 10000 ? 750 : bill > 5000 ? 500 : 100),
};

export interface MissCost {
  total: number;
  coverAtRisk?: number;
}

export function costIfMissed(ev: EvaluatedMoneyItem): MissCost | null {
  if (ev.status !== 'at_risk' && ev.status !== 'due_soon') return null;
  const it = ev.item;
  const g = 1 + CHARGES.gst;

  if (it.category === 'Insurance') {
    return { total: 0, coverAtRisk: it.cover };
  }
  if (it.category !== 'Due' && it.category !== 'Liability') return null;

  const name = `${it.name} ${it.provider}`.toLowerCase();
  const amount = it.amount;
  if (/card/.test(name)) {
    const interest = amount * CHARGES.cardInterestPm;
    const fee = CHARGES.cardLateFee(amount);
    return { total: Math.round((interest + fee) * g) };
  }
  const isLoan = /emi|loan|finserv|bajaj/.test(name) || it.autoDebit;
  const bank = CHARGES.debitReturnFee * g;
  if (!isLoan) return { total: Math.round(bank) };
  const lender = CHARGES.lenderBounceFee * g;
  const penal = amount * CHARGES.penalInterestPa * (CHARGES.overdueDays / 365) * g;
  return { total: Math.round(bank + lender + penal) };
}

export function totalAtRisk(items: EvaluatedMoneyItem[]): number {
  return items.reduce((sum, ev) => sum + (costIfMissed(ev)?.total ?? 0), 0);
}
