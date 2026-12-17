/**
 * Deterministic money-mail reader. Used when Gemini is unavailable (quota or outage),
 * so a Gmail scan still produces real items from the masked text. No AI involved:
 * amounts, dates and categories come from patterns in the message itself.
 */

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

interface RuleItem {
  category: string;
  name: string;
  provider: string;
  amount: number;
  date: string;
  frequency: string;
  owner: string;
  confidence: number;
  sourceQuotes: { amount: string; date: string };
  explanationEn: string;
  explanationHi: string;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function findAmount(text: string): { value: number; quote: string } | null {
  const re = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/gi;
  let best: { value: number; quote: string } | null = null;
  for (const m of text.matchAll(re)) {
    const value = Number(m[1].replace(/,/g, ''));
    if (!Number.isFinite(value) || value <= 0) continue;
    // Prefer the first amount near due/payable words, else the largest
    const around = text.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + 40).toLowerCase();
    const near = /(due|payable|total|amount|emi|premium|bill|debited|credited)/.test(around);
    if (!best || near) {
      best = { value, quote: m[0] };
      if (near) break;
    }
  }
  return best;
}

export function findDate(text: string, referenceDate: string): { iso: string; quote: string } | null {
  const ref = new Date(`${referenceDate}T00:00:00Z`);
  const year = ref.getUTCFullYear();

  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return { iso: iso[0], quote: iso[0] };

  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})\b/);
  if (dmy) {
    const y = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    return { iso: `${y}-${pad(Number(dmy[2]))}-${pad(Number(dmy[1]))}`, quote: dmy[0] };
  }

  const dMon = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,-]*(20\d{2})?/i);
  if (dMon) {
    const m = MONTHS[dMon[2].toLowerCase()];
    const y = dMon[3] ? Number(dMon[3]) : year;
    return { iso: `${y}-${pad(m)}-${pad(Number(dMon[1]))}`, quote: dMon[0].trim() };
  }

  const inDays = text.match(/\bin\s+(\d{1,3})\s+days?\b/i);
  if (inDays) {
    const d = new Date(ref);
    d.setUTCDate(d.getUTCDate() + Number(inDays[1]));
    return { iso: d.toISOString().slice(0, 10), quote: inDays[0] };
  }
  return null;
}

export function classify(text: string): { category: string; label: string; frequency: string } {
  const t = text.toLowerCase();
  if (/(salary|credited to your|pension|stipend|refund credited|interest credited)/.test(t))
    return { category: 'Income', label: 'Credit', frequency: 'monthly' };
  if (/(matures|maturity|will be credited)/.test(t))
    return { category: 'Income', label: 'Maturity', frequency: 'once' };
  if (/\b(ppf|nps|deposit into)\b/.test(t))
    return { category: 'Investment', label: 'Deposit', frequency: 'yearly' };
  if (/(premium|policy|renewal|insurance)/.test(t))
    return { category: 'Insurance', label: 'Insurance premium', frequency: 'yearly' };
  if (/(\bsip\b|mutual fund|nav|folio)/.test(t))
    return { category: 'Investment', label: 'SIP', frequency: 'monthly' };
  if (/(emi|loan)/.test(t)) return { category: 'Due', label: 'Loan EMI', frequency: 'monthly' };
  if (/(credit card|card statement|minimum amount due|total amount due)/.test(t))
    return { category: 'Due', label: 'Card bill', frequency: 'monthly' };
  if (/(bill|due|payable|subscription|renew)/.test(t)) return { category: 'Due', label: 'Bill', frequency: 'monthly' };
  return { category: 'Due', label: 'Payment', frequency: 'once' };
}

export function senderOf(text: string): string {
  const from = text.match(/^From:\s*([^.\n<]+)/im);
  if (from) {
    const name = from[1].replace(/<.*?>/g, '').replace(/"/g, '').trim().slice(0, 40);
    if (name) return name;
  }
  const known = text.match(/\b(HDFC|ICICI|SBI|Axis|Kotak|IDFC|Yes Bank|IndusInd|Bank of Baroda|PNB|Canara|LIC|HDFC Life|ICICI Prudential|SBI Life|Star Health|Niva Bupa|Bajaj|Tata AIG|Zerodha|Groww|Airtel|Jio|Vi|BSES|Tata Power|Adani)\b/i);
  return known ? known[1] : 'Bank or biller';
}

/** Ported from the main Saarthi app (Python, app/shared/email_transactions.py): an offer, a payment that
 * failed or a mandate being set up is not money that moved, so it must not become an item. */
const OFFER = /\b(?:pre-?approved|eligible\s+for|up\s?to\s+(?:rs\.?|inr|₹)|get\s+(?:flat|instant)|cashback\s+offer|apply\s+now|limited\s+period)\b/i;
const DID_NOT_MOVE = /\b(?:insufficient\s+(?:balance|funds?)|bounced?\b(?!\s+charges?\b)|dishonou?red|returned\s+unpaid|declined|unsuccessful|could\s+not\s+be\s+(?:debited|collected|processed))\b/i;
const REAL = /\b(?:debited|credited|amount\s+due|due\s+(?:on|date|by)|premium\s+due|total\s+due)\b/i;
export const isMoneyThatCounts = (t: string) => !DID_NOT_MOVE.test(t) && !(OFFER.test(t) && !REAL.test(t));

export function readMoneyMailByRules(maskedText: string, referenceDate: string): RuleItem[] {
  if (!isMoneyThatCounts(maskedText)) return [];
  const amount = findAmount(maskedText);
  if (!amount) return [];
  const date = findDate(maskedText, referenceDate) ?? { iso: referenceDate, quote: referenceDate };
  const { category, label, frequency } = classify(maskedText);
  const provider = senderOf(maskedText);
  return [
    {
      category,
      name: `${provider} ${label}`.trim(),
      provider,
      amount: amount.value,
      date: date.iso,
      frequency,
      owner: 'Self',
      confidence: 0.6,
      sourceQuotes: { amount: amount.quote, date: date.quote },
      explanationEn: 'Read by Saarthi rules. Check the amount and date.',
      explanationHi: 'सारथी नियमों से पढ़ा। राशि और तारीख जांचें।',
    },
  ];
}
