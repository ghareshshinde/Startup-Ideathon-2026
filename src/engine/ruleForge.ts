/**
 * Rule Forge: Saarthi learns a message format without any AI.
 * A rule is a set of keywords taken from one message the user already read.
 * When a new message contains every keyword, Saarthi reads it with code (amount,
 * date, category) and makes zero AI calls. Rules are stored on this device only.
 */
import { classify, findAmount, findDate, senderOf } from '../../server/ruleReader';
import type { FamilyMember, Frequency, MoneyCategory, MoneyItem } from '../types/money';

export interface LearnedRule {
  id: string;
  name: string;
  keywords: string[];
  category: MoneyCategory;
  label: string;
  frequency: Frequency;
  hits: number;
  createdAt: string;
}

export interface ForgeTest {
  text: string;
  expectedAmount: number;
  expectedDate: string;
  gotAmount: number | null;
  gotDate: string | null;
  pass: boolean;
}

const STORE_KEY = 'saarthi.learnedRules';
const BANKS = /\b(HDFC|ICICI|SBI|Axis|Kotak|IDFC|Yes Bank|IndusInd|Bank of Baroda|PNB|Canara)\b/i;
const STOP = new Set([
  'the', 'and', 'for', 'your', 'you', 'from', 'with', 'this', 'that', 'has', 'have', 'will',
  'are', 'was', 'due', 'date', 'amount', 'dear', 'customer', 'please', 'pay', 'payment', 'rs', 'inr',
]);

export function loadRules(): LearnedRule[] {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as LearnedRule[]) : [];
  } catch {
    return [];
  }
}

export function saveRules(rules: LearnedRule[]): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(rules));
  } catch {
    /* storage unavailable: rules last for this visit only */
  }
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Builds a rule draft from a message: the sender plus the two most telling words. */
export function forgeRule(maskedText: string): LearnedRule | null {
  if (!findAmount(maskedText)) return null;
  const sender = senderOf(maskedText);
  const { category, label, frequency } = classify(maskedText);
  const words = (maskedText.toLowerCase().match(/[a-zऀ-ॿ]{4,}/g) ?? []).filter(
    (w) => !STOP.has(w) && !w.startsWith('acct') && !w.includes('xxxx')
  );
  const counts = new Map<string, number>();
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  const senderWord = sender.toLowerCase().split(/\s+/)[0];
  const ranked = [...counts.entries()]
    .filter(([w]) => w !== senderWord)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 2)
    .map(([w]) => w);
  const keywords = [senderWord, ...ranked].filter((w) => w && w !== 'bank or biller');
  if (keywords.length === 0) return null;
  return {
    id: `rule-${Date.now()}`,
    name: `${sender} ${label}`.trim(),
    keywords,
    category: category as MoneyCategory,
    label,
    frequency: frequency as Frequency,
    hits: 0,
    createdAt: new Date().toISOString(),
  };
}

export function ruleMatches(rule: LearnedRule, text: string): boolean {
  const t = text.toLowerCase();
  return rule.keywords.every((k) => t.includes(k));
}

/** Runs the rule on the original message and three code-made variants with known answers. */
export function testRule(rule: LearnedRule, maskedText: string, todayISO: string): ForgeTest[] {
  const original = findAmount(maskedText);
  const originalDate = findDate(maskedText, todayISO);
  const cases: { text: string; amount: number; date: string }[] = [];
  if (original) {
    cases.push({ text: maskedText, amount: original.value, date: originalDate?.iso ?? todayISO });
  }
  const variants: [number, number][] = [
    [1.1, 7],
    [0.5, 15],
    [2, 30],
  ];
  for (const [mult, days] of variants) {
    const amount = Math.round((original?.value ?? 1000) * mult);
    const date = addDays(todayISO, days);
    let text = maskedText;
    if (original) text = text.replace(original.quote, `Rs ${amount.toLocaleString('en-IN')}`);
    if (originalDate) text = text.replace(originalDate.quote, date);
    else text = `${text} Due date ${date}.`;
    cases.push({ text, amount, date });
  }
  return cases.map((c) => {
    const matched = ruleMatches(rule, c.text);
    const a = matched ? findAmount(c.text) : null;
    const d = matched ? findDate(c.text, todayISO) : null;
    const gotAmount = a?.value ?? null;
    const gotDate = d?.iso ?? null;
    return {
      text: c.text,
      expectedAmount: c.amount,
      expectedDate: c.date,
      gotAmount,
      gotDate,
      pass: gotAmount === c.amount && gotDate === c.date,
    };
  });
}

/** Reads a message with code only. Uses a learned rule's category when one matches. */
export function readWithCode(
  maskedText: string,
  todayISO: string,
  members: FamilyMember[],
  rule?: LearnedRule
): MoneyItem | null {
  const amount = findAmount(maskedText);
  if (!amount) return null;
  const date = findDate(maskedText, todayISO) ?? { iso: todayISO, quote: todayISO };
  const cls = rule
    ? { category: rule.category, label: rule.label, frequency: rule.frequency }
    : classify(maskedText);
  const provider = senderOf(maskedText);
  const lower = maskedText.toLowerCase();
  const person = members.find((m) => lower.includes(m.name.toLowerCase().split(' ')[0]));
  const payFrom = maskedText.match(
    new RegExp(`(?:from|via|debit(?:ed)? from|into|to)\\s+(?:your\\s+)?${BANKS.source}`, 'i')
  );
  const explanationEn = rule
    ? `Read by Saarthi rule "${rule.name}". No AI used.`
    : 'Read by Saarthi rules. Check the amount and date.';
  const explanationHi = rule
    ? `सारथी नियम "${rule.name}" से पढ़ा। कोई AI नहीं।`
    : 'सारथी नियमों से पढ़ा। राशि और तारीख जांचें।';
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: cls.category as MoneyCategory,
    name: rule ? rule.name : `${provider} ${cls.label}`.trim(),
    provider,
    amount: amount.value,
    date: date.iso,
    frequency: cls.frequency as Frequency,
    owner: 'Self',
    ownerMemberId: '',
    accountId: null,
    confidence: rule ? 0.85 : 0.6,
    sourceQuotes: { amount: amount.quote, date: date.quote },
    explanationEn,
    explanationHi,
    borrowerOrBeneficiary: person?.name,
    accountBank: payFrom?.[1],
  } as MoneyItem;
}
