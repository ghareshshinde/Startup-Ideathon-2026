/**
 * Paper drawer: what a paper from the family's cupboard means for the family's money.
 * Gemini only proposes the fields it can see. Every verdict, total, duplicate check and
 * "days since" figure below is plain code, so the same paper always gets the same answer.
 */
export const PAPER_KINDS = [
  'fixed_deposit', 'insurance_policy', 'share_certificate', 'passbook', 'bill', 'receipt', 'money_lent', 'other',
] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];
export type Bucket = 'in' | 'out' | 'held' | 'check' | 'ask';
export type NomineeState = 'named' | 'blank' | 'not_shown';

export interface PaperFields {
  kind: PaperKind;
  issuer: string | null;
  holder: string | null;
  /** Principal, balance, sum assured, bill amount or amount lent, in rupees. */
  amount: number | null;
  /** Amount printed as payable at maturity. Never calculated here. */
  maturityAmount: number | null;
  /** Number of shares on a certificate. */
  units: number | null;
  issueDate: string | null;
  /** Maturity date, due date or promised return date. */
  keyDate: string | null;
  /** Last entry in a passbook. */
  lastEntryDate: string | null;
  nominee: NomineeState;
  /** Last four characters of the paper's own number, only to spot the same paper twice. */
  refTail: string | null;
  /** Words copied from the paper that each value came from. */
  quotes: Record<string, string>;
  /** Fields the second look could not confirm. They are blanked and asked, never guessed. */
  unsure: string[];
  /** Fields a person typed in because the photo was unclear. */
  typed?: string[];
}

/** A value Saarthi could not read, and that the family can type in. */
export type Missing = 'amount' | 'maturityAmount' | 'keyDate' | 'lastEntryDate' | 'units';
/** Where very old money may have gone. Same keys as the reclaim guides in the main Saarthi app. */
export type Route = 'udgam' | 'iepf';

export interface KnownItem { name: string; provider: string; amount: number; dir?: string }

export interface Verdict {
  id: string;
  bucket: Bucket;
  title: string;
  amount: number | null;
  /** One or two sentences, spoken aloud. */
  say: string;
  sayHi: string;
  next: string;
  nextHi: string;
  /** First name of the person to act. Empty when the paper does not say whose it is. */
  who: string;
  missing: Missing | null;
  route: Route | null;
  duplicateOf: 'drawer' | 'mail' | null;
  flags: string[];
}

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const isISO = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(at(v)) && new Date(at(v)).toISOString().slice(0, 10) === v;
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);
export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const longDate = (iso: string, lang: 'en' | 'hi' = 'en') =>
  new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(at(iso));

/** "2 years 9 months", counted on the calendar. */
export function span(from: string, to: string, lang: 'en' | 'hi' = 'en'): string {
  const [a, b] = [new Date(at(from)), new Date(at(to))];
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (b.getUTCDate() < a.getUTCDate()) m -= 1;
  if (m < 1) { const d = Math.max(0, daysBetween(from, to)); return lang === 'hi' ? `${d} दिन` : `${d} day${d === 1 ? '' : 's'}`; }
  const y = Math.floor(m / 12), r = m % 12;
  const part = (n: number, en: string, hi: string) => (n ? (lang === 'hi' ? `${n} ${hi}` : `${n} ${en}${n === 1 ? '' : 's'}`) : '');
  return [part(y, 'year', 'साल'), part(r, 'month', 'महीने')].filter(Boolean).join(' ');
}

const norm = (s: string | null | undefined) =>
  (s ?? '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g, ' ').replace(/\b(ltd|limited|bank|the|co|company|pvt|private|insurance|life)\b/g, ' ').replace(/\s+/g, ' ').trim();
const sameName = (a: string | null | undefined, b: string | null | undefined) => {
  const [x, y] = [norm(a), norm(b)];
  return !!x && !!y && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `));
};

export function samePaper(a: PaperFields, b: PaperFields): boolean {
  if (a.kind !== b.kind || !sameName(a.issuer, b.issuer)) return false;
  if (a.refTail && b.refTail) return a.refTail.toLowerCase() === b.refTail.toLowerCase();
  if (a.kind === 'share_certificate') return a.units !== null && a.units === b.units;
  return a.amount !== null && a.amount === b.amount && (!a.keyDate || !b.keyDate || a.keyDate === b.keyDate);
}

/** A bill or receipt already known from mail: same biller and the same amount. */
export const inMail = (p: PaperFields, known: KnownItem[]) =>
  (p.kind === 'bill' || p.kind === 'receipt') && p.amount !== null
    ? known.find((k) => k.amount === p.amount && sameName(k.provider, p.issuer)) ?? null
    : null;

const first = (s: string | null) => (s ? s.trim().split(/\s+/)[0] : null);
/** "MR RAJESH SHARMA" and "Mr. Rajesh Sharma" both become "Rajesh Sharma". */
const person = (s: string | null) => tidy(s?.replace(/^\s*((mr|mrs|ms|miss|shri|smt|sri|dr|master|kum)\b\.?\s*)+/i, '') || null);
const KEEP = new Set(['SBI', 'LIC', 'HDFC', 'ICICI', 'IDBI', 'PNB', 'UCO', 'BSNL', 'MTNL', 'NTPC', 'ONGC', 'DLF', 'ITC', 'TCS', 'UTI', 'NSC', 'PPF']);
/** Printed capitals read as shouting. Short known names stay as they are. */
const tidy = (s: string | null) => (s && s === s.toUpperCase() && /[A-Z]{4}/.test(s) ? s.replace(/[A-Z]+/g, (w) => (KEEP.has(w) ? w : w[0] + w.slice(1).toLowerCase())) : s);

/** After this many years a bank moves untouched money to RBI's fund. It can still be claimed. */
const UNCLAIMED_YEARS = 10;
const yearsSince = (iso: string, today: string) => Number(today.slice(0, 4)) - Number(iso.slice(0, 4)) - (today.slice(5) < iso.slice(5) ? 1 : 0);

/** helper: first name of the relative who handles letters and forms. Without one, the holder does it. */
export function judgePaper(p: PaperFields, todayISO: string, seen: PaperFields[] = [], known: KnownItem[] = [], helper?: string): Verdict {
  const issuer = p.issuer || 'an issuer I could not read';
  const who = first(p.holder) ?? '';
  const doer = who || 'Someone at home', doerHi = who || 'घर का कोई सदस्य';
  const flags: string[] = [];
  const base = { id: '', who, duplicateOf: null as Verdict['duplicateOf'], flags, missing: null as Missing | null, route: null as Route | null };
  const make = (bucket: Bucket, title: string, amount: number | null, say: string, sayHi: string, next: string, nextHi: string, extra: Partial<Verdict> = {}): Verdict =>
    ({ ...base, bucket, title, amount, say, sayHi, next, nextHi, ...extra });
  const DONE = ['Nothing to do.', 'कुछ नहीं करना है।'] as const;

  if (seen.some((s) => samePaper(s, p))) {
    return { ...make('held', `${issuer}, already in the drawer`, null, 'You showed me this one already. I count it once.', 'यह कागज़ आप पहले दिखा चुके हैं। मैं इसे एक ही बार गिनूँगा।', ...DONE), duplicateOf: 'drawer' };
  }
  const mail = inMail(p, known);
  if (mail) {
    return { ...make('held', `${mail.name}, already known`, null, `I already know this one from the family's mail: ${mail.name}, ${rupees(mail.amount)}. I won't count it twice.`, `यह मुझे परिवार के ईमेल से पहले से पता है: ${rupees(mail.amount)}। इसे दोबारा नहीं गिनूँगा।`, ...DONE), duplicateOf: 'mail' };
  }

  const ask = (what: string, whatHi: string, missing: Missing) =>
    make('ask', `${p.issuer ?? 'A paper'}, needs a closer look`, null, `I can't read ${what} on this one. Hold it closer, or type it in.`, `इस पर मुझे ${whatHi} साफ़ नहीं दिख रहा। थोड़ा पास लाइए, या टाइप कर दीजिए।`, `Show it again, or type in ${what}.`, `दोबारा दिखाइए, या ${whatHi} टाइप कीजिए।`, { missing });
  if (p.nominee === 'blank') flags.push('No nominee on this paper');

  switch (p.kind) {
    case 'fixed_deposit': {
      if (p.amount === null && p.maturityAmount === null) return ask('the amount', 'रकम', 'amount');
      if (!p.keyDate) return ask('the maturity date', 'मैच्योरिटी की तारीख', 'keyDate');
      if (p.unsure.includes('maturityAmount')) return ask('the maturity amount', 'मैच्योरिटी की रकम', 'maturityAmount');
      const amt = p.maturityAmount ?? p.amount!;
      const nom = p.nominee === 'blank' ? ' No nominee is written on it either.' : '';
      const nomHi = p.nominee === 'blank' ? ' इस पर नॉमिनी भी नहीं लिखा है।' : '';
      if (daysBetween(p.keyDate, todayISO) > 0) {
        const ago = span(p.keyDate, todayISO);
        if (yearsSince(p.keyDate, todayISO) >= UNCLAIMED_YEARS) {
          return make('check', `Fixed deposit, ${issuer}`, amt,
            `This deposit for ${rupees(amt)} at ${issuer} matured ${ago} ago. If nobody claimed it, the bank may have moved it to the Reserve Bank's fund for unclaimed deposits. The family can still ask for it back.${nom}`,
            `${issuer} की यह ${rupees(amt)} की एफ़डी ${span(p.keyDate, todayISO, 'hi')} पहले पूरी हो चुकी है। किसी ने पैसा नहीं लिया, तो वह रिज़र्व बैंक के फंड में चला गया हो सकता है। परिवार उसे अब भी वापस माँग सकता है।${nomHi}`,
            `${doer} searches for it on udgam.rbi.org.in, then claims it at ${issuer} with this receipt and an ID.`,
            `${doerHi} udgam.rbi.org.in पर इसे खोजें, फिर यह रसीद और पहचान पत्र लेकर ${issuer} में दावा करें।`, { route: 'udgam' });
        }
        return make('check', `Fixed deposit, ${issuer}`, amt,
          `This deposit for ${rupees(amt)} at ${issuer} matured ${ago} ago. I see no payout in the family's mail, so please ask the bank where that money is.${nom}`,
          `${issuer} की यह ${rupees(amt)} की एफ़डी ${span(p.keyDate, todayISO, 'hi')} पहले पूरी हो चुकी है। ईमेल में पैसा आने का कोई निशान नहीं है, बैंक से पूछ लीजिए।${nomHi}`,
          `${doer} takes this receipt and an ID to ${issuer} and asks if it was renewed or paid out.`,
          `${doerHi} यह रसीद और पहचान पत्र लेकर ${issuer} जाएँ और पूछें कि एफ़डी रिन्यू हुई या पैसा मिल गया।`);
      }
      return make('held', `Fixed deposit, ${issuer}`, p.amount ?? amt,
        `This deposit is safe. ${rupees(amt)} comes back on ${longDate(p.keyDate)}.${nom}`,
        `यह एफ़डी चालू है। ${longDate(p.keyDate, 'hi')} को ${rupees(amt)} वापस आएँगे।${nomHi}`,
        p.nominee === 'blank' ? `${doer} adds a nominee at ${issuer}.` : DONE[0],
        p.nominee === 'blank' ? `${doerHi} ${issuer} में नॉमिनी जुड़वाएँ।` : DONE[1]);
    }
    case 'insurance_policy': {
      if (!p.keyDate) return ask('the maturity date', 'मैच्योरिटी की तारीख', 'keyDate');
      if (p.unsure.includes('maturityAmount')) return ask('the maturity amount', 'मैच्योरिटी की रकम', 'maturityAmount');
      const amt = p.maturityAmount ?? p.amount;
      if (amt === null) return ask('the amount', 'रकम', 'amount');
      const left = daysBetween(todayISO, p.keyDate);
      if (left < 0) {
        return make('check', `Insurance policy, ${issuer}`, amt,
          `This policy for ${rupees(amt)} matured ${span(p.keyDate, todayISO)} ago, and I see no payout in the family's mail. Please ask ${issuer} if it was claimed.`,
          `${rupees(amt)} की यह पॉलिसी ${span(p.keyDate, todayISO, 'hi')} पहले पूरी हो गई, और पैसा आने का कोई निशान नहीं है। ${issuer} से पूछ लीजिए।`,
          `${doer} asks ${issuer} for a maturity claim form.`, `${doerHi} ${issuer} से मैच्योरिटी क्लेम फ़ॉर्म माँगें।`);
      }
      const soon = left <= 90;
      return make(soon ? 'in' : 'held', `Insurance policy, ${issuer}`, amt,
        soon ? `Good news. This policy matures in ${left} day${left === 1 ? '' : 's'}, and ${rupees(amt)} is printed as the amount payable. ${issuer} may ask for the original bond, so keep it safe.`
          : `This policy runs until ${longDate(p.keyDate)}, for ${rupees(amt)}. Keep the original bond safe.`,
        soon ? `अच्छी ख़बर है। यह पॉलिसी ${left} दिन में पूरी हो रही है, इस पर ${rupees(amt)} लिखे हैं। असली बॉन्ड सँभालकर रखिए।`
          : `यह पॉलिसी ${longDate(p.keyDate, 'hi')} तक है, ${rupees(amt)} की। असली बॉन्ड सँभालकर रखिए।`,
        soon ? `${doer} sends the maturity form and the original bond to ${issuer}.` : `Keep the original bond in one folder.`,
        soon ? `${doerHi} मैच्योरिटी फ़ॉर्म और असली बॉन्ड ${issuer} को भेजें।` : 'असली बॉन्ड एक फ़ोल्डर में सँभालकर रखिए।');
    }
    case 'share_certificate': {
      if (p.units === null) return ask('the number of shares', 'शेयरों की संख्या', 'units');
      return make('check', `${p.units} shares, ${issuer}`, null,
        `These are ${p.units} paper shares of ${issuer} in ${p.holder ?? 'a family member'}'s name. The paper doesn't say what they are worth today, so I won't guess. They may also have unpaid dividends.`,
        `ये ${issuer} के ${p.units} कागज़ी शेयर हैं। आज की क़ीमत कागज़ पर नहीं लिखी, इसलिए मैं अंदाज़ा नहीं लगाऊँगा। इन पर डिविडेंड भी बाकी हो सकता है।`,
        `${helper ?? doer} asks the company's share registrar what is held today, and whether the shares or dividends moved to the government's investor fund (IEPF).`,
        `${helper ?? doerHi} कंपनी के शेयर रजिस्ट्रार से पूछें कि आज कितने शेयर हैं, और क्या शेयर या डिविडेंड सरकार के IEPF फंड में चले गए।`, { route: 'iepf' });
    }
    case 'passbook': {
      if (p.amount === null) return ask('the last balance', 'आख़िरी बैलेंस', 'amount');
      if (!p.lastEntryDate) return ask('the last entry date', 'आख़िरी एंट्री की तारीख', 'lastEntryDate');
      const old = daysBetween(p.lastEntryDate, todayISO) > 730;
      if (yearsSince(p.lastEntryDate, todayISO) >= UNCLAIMED_YEARS) {
        return make('check', `Savings account, ${issuer}`, p.amount,
          `The last entry here is ${span(p.lastEntryDate, todayISO)} old, with ${rupees(p.amount)} in it. If nobody used the account since, the bank may have moved the money to the Reserve Bank's fund for unclaimed deposits. The family can still ask for it back.`,
          `इस पासबुक की आख़िरी एंट्री ${span(p.lastEntryDate, todayISO, 'hi')} पुरानी है, बैलेंस ${rupees(p.amount)} था। पैसा रिज़र्व बैंक के फंड में चला गया हो सकता है। परिवार उसे अब भी वापस माँग सकता है।`,
          `${doer} searches for it on udgam.rbi.org.in, then claims it at ${issuer} with this passbook and an ID.`,
          `${doerHi} udgam.rbi.org.in पर इसे खोजें, फिर यह पासबुक और पहचान पत्र लेकर ${issuer} में दावा करें।`, { route: 'udgam' });
      }
      return make(old ? 'check' : 'held', `Savings account, ${issuer}`, p.amount,
        old ? `The last entry here is ${span(p.lastEntryDate, todayISO)} old, with ${rupees(p.amount)} in it. If nobody used the account since, the bank may have marked it inoperative. It can be opened again.`
          : `${rupees(p.amount)} was here on ${longDate(p.lastEntryDate)}.`,
        old ? `इस पासबुक की आख़िरी एंट्री ${span(p.lastEntryDate, todayISO, 'hi')} पुरानी है, बैलेंस ${rupees(p.amount)} था। खाता बंद पड़ा हो सकता है, बैंक इसे फिर चालू कर देता है।`
          : `${longDate(p.lastEntryDate, 'hi')} को इसमें ${rupees(p.amount)} थे।`,
        old ? `${doer} gets the passbook updated and redoes KYC at ${issuer}.` : DONE[0], old ? `${doerHi} ${issuer} में पासबुक अपडेट कराएँ और दोबारा KYC करें।` : DONE[1]);
    }
    case 'bill': {
      if (p.amount === null) return ask('the amount', 'रकम', 'amount');
      const late = p.keyDate ? daysBetween(p.keyDate, todayISO) > 0 : false;
      return make('out', `Bill, ${issuer}`, p.amount,
        p.keyDate ? `${rupees(p.amount)} to ${issuer}, ${late ? `was due on ${longDate(p.keyDate)}. Check if it was paid.` : `due on ${longDate(p.keyDate)}.`}` : `${rupees(p.amount)} to ${issuer}. I can't see a due date.`,
        `${issuer} को ${rupees(p.amount)} देने हैं${p.keyDate ? `, ${longDate(p.keyDate, 'hi')} तक` : ''}।`,
        `${doer} pays it from their own bank app, then shows me the receipt.`, `${doerHi} अपने बैंक ऐप से इसे भरें, फिर मुझे रसीद दिखाएँ।`);
    }
    case 'receipt':
      if (p.amount === null) return ask('the amount', 'रकम', 'amount');
      return make('held', `Receipt, ${issuer}`, null, `Paid: ${rupees(p.amount)} to ${issuer}. I'll keep it with the family's records.`, `${issuer} को ${rupees(p.amount)} दिए जा चुके हैं। रसीद सँभाल ली है।`, ...DONE);
    case 'money_lent': {
      if (p.amount === null) return ask('the amount', 'रकम', 'amount');
      const name = p.issuer || 'someone';
      const late = p.keyDate ? daysBetween(p.keyDate, todayISO) > 0 : false;
      return make(late ? 'check' : 'in', `Money lent to ${name}`, p.amount,
        late ? `This note says ${name} owes the family ${rupees(p.amount)}, promised back by ${longDate(p.keyDate!)}. That was ${span(p.keyDate!, todayISO)} ago.`
          : `This note says ${name} owes the family ${rupees(p.amount)}${p.keyDate ? `, promised by ${longDate(p.keyDate)}` : ''}.`,
        `इस पर्ची के हिसाब से ${name} को परिवार के ${rupees(p.amount)} लौटाने हैं${p.keyDate ? `, ${longDate(p.keyDate, 'hi')} तक का वादा था` : ''}।`,
        `${doer} asks ${name} about it. I can keep the note as a reminder.`, `${doerHi} ${name} से इस बारे में बात करें।`);
    }
    default:
      return make('ask', p.issuer ?? 'Not a money paper', null, `I don't see money on this one. Show me the next paper.`, `इसमें पैसों की बात नहीं दिख रही। अगला कागज़ दिखाइए।`, ...DONE);
  }
}

/** What an approved paper adds to the family's net worth, at the amount printed on it. A bill takes away.
 * Cover that has not matured, shares with no price and copies of things already known add nothing. */
export function paperWorth(p: PaperFields, v: Verdict): number {
  if (v.amount === null || v.duplicateOf || v.bucket === 'ask' || p.kind === 'receipt') return 0;
  if (p.kind === 'insurance_policy' && v.bucket === 'held') return 0;
  return v.bucket === 'out' ? -v.amount : v.amount;
}

export interface DrawerTotals { in: number; out: number; held: number; check: number; unpriced: number; papers: number }
/** Money to check is never added to money held: nobody has confirmed it is there. */
export function totals(list: Verdict[]): DrawerTotals {
  const t: DrawerTotals = { in: 0, out: 0, held: 0, check: 0, unpriced: 0, papers: 0 };
  for (const v of list) {
    if (v.duplicateOf || v.bucket === 'ask') continue;
    t.papers += 1;
    if (v.amount === null) { if (v.bucket === 'check') t.unpriced += 1; continue; }
    t[v.bucket] += v.amount;
  }
  return t;
}

const text = (v: unknown, max = 80) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : null);
const number = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/[₹,\s]|\/-/g, '')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 1e10 ? n : null;
};

/** Fields where two separate readings of the same photo do not match. */
export function disagreements(a: PaperFields, b: PaperFields): string[] {
  const out: string[] = [];
  for (const k of ['amount', 'maturityAmount', 'units', 'issueDate', 'keyDate', 'lastEntryDate', 'nominee'] as const) if (a[k] !== b[k]) out.push(k);
  if (a.issuer && !sameName(a.issuer, b.issuer)) out.push('issuer');
  if (a.holder && !sameName(a.holder, b.holder)) out.push('holder');
  return out;
}

/** Clean the model's proposal. Anything that is not a plain value becomes null and gets asked. */
export function cleanFields(raw: Record<string, unknown>, unsure: string[] = []): PaperFields {
  const date = (v: unknown) => (isISO(v) ? v : null);
  const q = raw.quotes && typeof raw.quotes === 'object' ? (raw.quotes as Record<string, unknown>) : {};
  const ref = text(raw.refTail, 24)?.replace(/[^A-Za-z0-9]/g, '') ?? '';
  const f: PaperFields = {
    kind: (PAPER_KINDS as readonly string[]).includes(String(raw.kind)) ? (raw.kind as PaperKind) : 'other',
    issuer: tidy(text(raw.issuer)), holder: person(text(raw.holder)),
    amount: number(raw.amount), maturityAmount: number(raw.maturityAmount), units: number(raw.units),
    issueDate: date(raw.issueDate), keyDate: date(raw.keyDate), lastEntryDate: date(raw.lastEntryDate),
    nominee: raw.nominee === 'named' || raw.nominee === 'blank' ? raw.nominee : 'not_shown',
    refTail: ref ? ref.slice(-4) : null,
    quotes: Object.fromEntries(Object.entries(q).map(([k, v]) => [k, text(v, 120)]).filter((e): e is [string, string] => !!e[1]).slice(0, 12)),
    unsure: [],
  };
  const blankable = ['issuer', 'holder', 'amount', 'maturityAmount', 'units', 'issueDate', 'keyDate', 'lastEntryDate'] as const;
  for (const k of blankable) if (unsure.includes(k) && f[k] !== null) { (f as unknown as Record<string, unknown>)[k] = null; f.unsure.push(k); }
  if (unsure.includes('nominee') && f.nominee !== 'not_shown') { f.nominee = 'not_shown'; f.unsure.push('nominee'); }
  return f;
}

/** Put a typed value into the paper. Returns null when the value makes no sense, so it is asked again. */
export function answer(p: PaperFields, field: Missing, value: string): PaperFields | null {
  const v = field === 'keyDate' || field === 'lastEntryDate' ? (isISO(value) ? value : null) : number(value);
  if (v === null || (field === 'units' && !Number.isInteger(v))) return null;
  return { ...p, [field]: v, unsure: p.unsure.filter((u) => u !== field), typed: [...new Set([...(p.typed ?? []), field])] };
}
