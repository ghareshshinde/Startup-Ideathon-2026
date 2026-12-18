// Household records for the Saarthi workspace.
// Arjun lives in London; Mom and Dad are back home in India; Riya is at college.
// Dates move with the calendar, so "due in 3 days" is always true. Written against 12 Dec 2026.
import { paperWorth } from '../../src/engine/paperVerdict.ts';
export const store = {
  get: (k, d) => { try { const v = localStorage.getItem('saarthi.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('saarthi.' + k, JSON.stringify(v)); } catch {} },
};

/** A person's own mail, read in this tab only. With it, the money map shows their money, not the sample family. */
const mineNow = () => { try { return /\/brain\.html$/.test(location.pathname) && new URLSearchParams(location.search).has('me') ? JSON.parse(sessionStorage.getItem('saarthi.mine')) : null; } catch { return null; } };
export const MINE = mineNow();
const BASE = '2026-12-12';
const iso = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
export const TODAY = iso(new Date());
const SHIFT = Math.round((Date.parse(TODAY) - Date.parse(BASE)) / 86400000);
/** A date written against the base day, moved to the same distance from today. */
export const day = (baseISO) => new Date(Date.parse(baseISO) + SHIFT * 86400000).toISOString().slice(0, 10);
/** "18 Dec" or "18 दिसंबर", n days from today. */
export const inDays = (n, lang = 'en', month = 'short') => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: lang === 'hi' ? 'long' : month, timeZone: 'UTC' }).format(Date.parse(TODAY) + n * 86400000);
const say = (baseISO, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', ...opts }).format(Date.parse(day(baseISO)));
const hi = (baseISO) => new Intl.DateTimeFormat('hi-IN', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(Date.parse(day(baseISO)));
export const FX = { GBP: 0.0094, USD: 0.0118, EUR: 0.0111, AED: 0.0434, CAD: 0.0163, SGD: 0.0158 }; // indicative, 1 INR in each
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const local = (n, cur) => {
  if (!cur || cur === 'INR') return inr(n);
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n * FX[cur]); } catch { return `${(n * FX[cur]).toFixed(2)} ${cur}`; }
};

export const MEMBERS = MINE ? [{ id: 'alex', name: 'You', relationKey: 'you', initials: 'Y', shortLabelEn: 'you', shortLabelHi: 'आप' }] : [
  { id: 'alex', name: 'Arjun', relationKey: 'you', initials: 'A', shortLabelEn: 'you, in London', shortLabelHi: 'आप, लंदन' },
  { id: 'maria', name: 'Sunita', relationKey: 'mummy', initials: 'M', shortLabelEn: 'Mom, back home', shortLabelHi: 'माँ' },
  { id: 'david', name: 'Rajesh', relationKey: 'papa', initials: 'D', shortLabelEn: 'Dad, back home', shortLabelHi: 'पापा' },
  { id: 'sam', name: 'Riya', relationKey: 'son_student', initials: 'R', shortLabelEn: 'Sister, at college', shortLabelHi: 'रिया' },
];

export const ACCOUNTS = MINE ? [] : [
  { id: 'acc-david', holderId: 'david', bank: 'Northgate Bank', last4: '2219', balance: 61500, nominee: null },
  { id: 'acc-maria', holderId: 'maria', bank: 'Harbour Bank', last4: '7704', balance: 18200, nominee: 'david' },
  { id: 'acc-sam', holderId: 'sam', bank: 'Campus Bank', last4: '5512', balance: 9400, nominee: 'maria' },
  { id: 'acc-alex', holderId: 'alex', bank: 'Thames Bank (UK)', last4: '0831', balance: 212000, nominee: 'maria' },
];

const q = (amount, date) => ({ amount, date });
// Money in and out this month. dir: in | out. status: paid | due | at_risk | expected
export const ITEMS = MINE ? MINE : [
  { id: 'ptax', category: 'Insurance', name: 'Family health cover renewal', provider: 'Mom’s insurer', amount: 24560, date: day('2026-12-15'), frequency: 'yearly', owner: 'Mother', ownerMemberId: 'maria', accountId: null, confidence: 0.96, sourceQuotes: q('USD 289.00', `${say('2026-12-15', { month: 'long' })}`), explanationEn: `$289 due ${say('2026-12-15', { year: undefined })}. Dad’s card was declined twice, so Arjun pays from London.`, explanationHi: `${hi('2026-12-15')} तक $289 भरना है।`, premium: 24560, cover: 500000, expiry: '2026-12-15', autoDebit: false, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
  { id: 'power', category: 'Due', name: 'Electricity bill, November', provider: 'City Power', amount: 3240, date: day('2026-12-18'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.94, sourceQuotes: q('₹3,240', `${say('2026-12-18')}`), explanationEn: 'Auto-debit from Dad’s Northgate account.', explanationHi: 'पापा के खाते से अपने आप कटेगा।', autoDebit: true, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
  { id: 'stream', category: 'Due', name: 'StreamPlus subscription', provider: 'StreamPlus', amount: 649, date: day('2026-12-20'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.9, sourceQuotes: q('₹649', `${say('2026-12-20', { month: 'long', year: undefined })}`), explanationEn: 'Not used since September. Cancel before it renews.', explanationHi: 'सितंबर से इस्तेमाल नहीं हुआ।', autoDebit: true, isPaid: false, source: 'gmail', dir: 'out', status: 'at_risk' },
  { id: 'fee', category: 'Due', name: 'College fee, term 2', provider: 'Riya’s college', amount: 85000, date: day('2026-12-02'), frequency: 'once', owner: 'Child', ownerMemberId: 'sam', accountId: 'acc-sam', confidence: 0.97, sourceQuotes: q('₹85,000', `${say('2026-12-02')}`), explanationEn: `Paid. Upload the receipt by ${say('2026-12-13', { year: undefined })}.`, explanationHi: `भरा हुआ। रसीद ${hi('2026-12-13')} तक अपलोड करें।`, isPaid: true, source: 'gmail', dir: 'out', status: 'paid' },
  { id: 'sip', category: 'Investment', name: 'Monthly SIP', provider: 'Bluechip Fund', amount: 5000, date: day('2026-12-10'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.93, sourceQuotes: q('₹5,000', `${say('2026-12-10').replace(/ /g, '-')}`), explanationEn: 'Debited on time.', explanationHi: 'समय पर कटा।', currentValue: 186000, isPaid: true, source: 'gmail', dir: 'out', status: 'paid' },
  { id: 'pension', category: 'Income', name: 'Pension', provider: 'Northgate Bank', amount: 42000, date: day('2026-12-01'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.95, sourceQuotes: q('₹42,000', `${day('2026-12-01').split('-').reverse().join('/')}`), explanationEn: 'Credited.', explanationHi: 'जमा हुआ।', incomeStatus: 'credited', source: 'gmail', dir: 'in', status: 'paid' },
  { id: 'transfer', category: 'Income', name: 'Monthly transfer from Arjun', provider: 'Thames Bank (UK)', amount: 42800, date: day('2026-12-05'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.92, sourceQuotes: q('GBP 400.00', `${say('2026-12-05')}`), explanationEn: 'GBP 400 received as about ₹42,800.', explanationHi: '£400 मिले।', incomeStatus: 'credited', source: 'gmail', dir: 'in', status: 'paid' },
  { id: 'card', category: 'Liability', name: 'Credit card statement', provider: 'Harbour Bank card', amount: 11870, date: day('2026-12-22'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.9, sourceQuotes: q('₹11,870', `${say('2026-12-22')}`), explanationEn: 'Pay in full to avoid interest.', explanationHi: 'पूरा भरें।', outstanding: 11870, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
  { id: 'emi-bounce', category: 'Due', name: 'Home loan EMI auto-debit (bounce risk)', provider: 'Harbour Housing Finance', amount: 18450, date: day('2026-12-14'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.96, sourceQuotes: q('₹18,450', `${say('2026-12-14')}`), explanationEn: 'Harbour Bank A/c 7704 has ₹18,200 (₹250 shortfall). Top up before debit to avoid bounce charges.', explanationHi: 'हार्बर बैंक खाते में ₹18,200 हैं (₹250 कम)। बाउंस शुल्क से बचने के लिए अभी जमा करें।', autoDebit: true, isPaid: false, source: 'gmail', dir: 'out', status: 'at_risk' },
];

/** Is everything in this person's name in place: nominees set, nominees missing, bills and income on their account. Plain sums over the records. */
export function handover(id, papers = []) {
  const first = MEMBERS.find((m) => m.id === id)?.name.toLowerCase();
  const own = papers.filter((p) => String(p.paper.holder ?? '').trim().split(/\s+/).some((w) => w.toLowerCase() === first) && p.verdict.bucket !== 'out');
  const acc = ACCOUNTS.filter((a) => a.holderId === id), accIds = acc.map((a) => a.id), sum = (l) => l.reduce((t, x) => t + (x ?? 0), 0);
  const open = acc.filter((a) => !a.nominee), ready = acc.filter((a) => a.nominee), blank = own.filter((p) => p.paper.nominee === 'blank'), named = own.filter((p) => p.paper.nominee === 'named');
  return {
    open, ready, blank, named, unknown: own.filter((p) => !['blank', 'named'].includes(p.paper.nominee)),
    openTotal: sum(open.map((a) => a.balance)) + sum(blank.map((p) => p.verdict.amount)), readyTotal: sum(ready.map((a) => a.balance)) + sum(named.map((p) => p.verdict.amount)),
    payments: ITEMS.filter((i) => i.dir === 'out' && accIds.includes(i.accountId)), income: ITEMS.filter((i) => i.dir === 'in' && i.ownerMemberId === id),
    namedHere: ACCOUNTS.filter((a) => a.nominee === id),
  };
}

/** Things the family owns outside its bank accounts. */
export const ASSETS = MINE ? [] : [
  { id: 'home', name: 'Family home, Pune', ownerMemberId: 'david', amount: 4800000, note: 'Value entered by the family' },
  { id: 'fund', name: 'Bluechip Fund', ownerMemberId: 'maria', amount: ITEMS.find((i) => i.id === 'sip')?.currentValue ?? 0, note: 'Grows with the monthly SIP' },
];

/** Papers the family has approved, with what each adds to net worth. */
export const approvedPapers = () => (MINE ? [] : store.get('papers', [])).filter((p) => p.verdict && !p.verdict.duplicateOf && p.verdict.bucket !== 'ask').map((p) => ({ ...p, worth: paperWorth(p.paper, p.verdict) }));
const holderId = (name) => MEMBERS.find((m) => name && m.name.toLowerCase() === String(name).trim().split(/\s+/)[0].toLowerCase())?.id ?? MEMBERS.at(MINE ? 0 : 2).id;

/** The family's money on one page. Plain sums, so every total matches the rows under it.
 *  Approved papers count from the moment they are approved, at the amount printed on them. */
export function balanceSheet(papers = approvedPapers()) {
  const sum = (l) => l.reduce((t, x) => t + x.amount, 0), by = (a, b) => b.amount - a.amount;
  const when = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(Date.parse(d));
  const paperRow = (p, note) => ({ id: 'paper-' + p.id, name: p.verdict.title, who: holderId(p.paper.holder), note, amount: Math.abs(p.worth), paper: true });
  const plus = papers.filter((p) => p.worth > 0).map((p) => paperRow(p, 'From paper, still to confirm')), minus = papers.filter((p) => p.worth < 0).map((p) => paperRow(p, 'Paper bill'));
  const own = [...ASSETS.map((a) => ({ id: a.id, name: a.name, who: a.ownerMemberId, note: a.note, amount: a.amount })), ...ACCOUNTS.map((a) => ({ id: a.id, name: a.bank, who: a.holderId, note: `Savings, ending ${a.last4}`, amount: a.balance })), ...plus].sort(by);
  const owe = [...ITEMS.filter((i) => i.category === 'Liability').map((i) => ({ id: i.id, name: i.name, who: i.ownerMemberId, note: `Due ${when(i.date)}`, amount: i.outstanding ?? i.amount })), ...minus].sort(by);
  const flow = (dir) => ITEMS.filter((i) => i.dir === dir).map((i) => ({ id: i.id, name: i.name.replace(', November', ''), who: i.ownerMemberId, note: `${i.status === 'paid' || i.isPaid || i.incomeStatus === 'credited' ? (dir === 'in' ? 'Received' : 'Paid') : dir === 'in' ? 'Expected' : 'Due'} ${when(i.date)}`, amount: i.amount }));
  const rows = { own, owe, in: flow('in').sort(by), out: [...flow('out'), ...minus].sort(by) };
  const totals = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, sum(v)]));
  return { rows, totals, netWorth: totals.own - totals.owe, month: totals.in - totals.out, fromPapers: sum(plus) - sum(minus) };
}

export const NET_WORTH = { assets: balanceSheet([]).totals.own, liabilities: balanceSheet([]).totals.owe, change: 38400 };

// Connected inbox messages. Sensitive identifiers are masked locally before processing.
export const INBOX = [
  { id: 'm1', from: 'Mom’s insurer <renewals@healthcover.co>', subject: 'Missed renewal grace alert: family health cover ending 4471', date: say('2026-12-09'), item: 'ptax',
    body: `Dear Sunita Sharma,\nYour family health cover (policy 7710-2290-4471) missed auto-renewal after card failure and is now in its grace window ending ${say('2026-12-15', { month: 'long' })}. Renewal amount USD 289.00 (INR 24,560). Pay before the grace deadline so waiting periods do not restart. Registered mobile 98201 55443.` },
  { id: 'm2', from: 'Northgate Bank <alerts@northgatebank.com>', subject: 'Action needed: add a nominee', date: say('2026-12-09'), item: null,
    body: `Dear Mr Rajesh Sharma,\nOur records show no nominee is registered for savings account 501002872219. Please add a nominee before ${say('2026-12-20', { month: 'long' })} in the Northgate app or at your home branch. PAN on file ABCPS1234D.` },
  { id: 'm3', from: 'City Power <billing@citypower.in>', subject: 'Your November electricity bill', date: say('2026-12-04'), item: 'power',
    body: `Consumer no. 1100457788. Amount due ₹3,240. Due date ${say('2026-12-18')}. This bill will be auto-debited from your registered Northgate account ending 2219.` },
  { id: 'm4', from: 'StreamPlus <billing@streamplus.tv>', subject: `Your plan renews on ${say('2026-12-20', { month: 'long', year: undefined })}`, date: say('2026-12-06'), item: 'stream',
    body: `Hi Sunita, your StreamPlus Premium plan renews on ${say('2026-12-20', { month: 'long', year: undefined })} for ₹649 on card 4532 1188 0042 7704. Last watched: 14 September.` },
  { id: 'm5', from: 'Bluechip Fund <sip@bluechipfunds.in>', subject: 'SIP instalment processed', date: say('2026-12-10'), item: 'sip',
    body: `Your SIP of ₹5,000 was processed on ${say('2026-12-10').replace(/ /g, '-')} from bank account ending 7704. Folio 9981223.` },
  { id: 'm6', from: 'Northgate Bank <alerts@northgatebank.com>', subject: 'Credit: pension received', date: say('2026-12-01'), item: 'pension',
    body: `INR 42,000 credited to A/c XX2219 on ${day('2026-12-01').split('-').reverse().join('/')}. Info: PENSION DEC. Avl bal INR 61,500.` },
  { id: 'm7', from: 'Harbour Bank Cards <cards@harbourbank.com>', subject: 'Statement for card ending 3310', date: say('2026-12-02'), item: 'card',
    body: `Total amount due ₹11,870. Minimum due ₹600. Payment due date ${say('2026-12-22')}. Card 5241 9900 1234 3310.` },
  { id: 'm8', from: 'Thames Bank <noreply@thamesbank.co.uk>', subject: 'Your international transfer has arrived', date: say('2026-12-05'), item: 'transfer',
    body: `Your transfer of GBP 400.00 to Sunita Sharma (Harbour Bank 7704) arrived on ${say('2026-12-05')}. She received INR 42,812.` },
  { id: 'm9', from: 'Harbour Housing Finance <ecs@harbourhousing.in>', subject: 'Upcoming Home Loan EMI ₹18,450 — ₹250 shortfall bounce risk', date: say('2026-12-11'), item: 'emi-bounce',
    body: `Dear Sunita Sharma,\nUpcoming Home Loan EMI of ₹18,450 is due on ${say('2026-12-14')} via ECS auto-debit from Harbour Bank A/c 662019447704. Current balance ₹18,200 leaves a ₹250 shortfall; please top up before debit to avoid EMI bounce charges. PAN ABCPS9911M.` },
];

// Snapshot shape the Gemini Live household tools expect.
export function snapshot(language = 'en') {
  const b = balanceSheet();
  return {
    familyLabel: MINE ? 'your own money' : 'the Sharma family',
    totals: { netWorth: inr(b.netWorth), weOwn: inr(b.totals.own), weOwe: inr(b.totals.owe), moneyInThisMonth: inr(b.totals.in), moneyOutThisMonth: inr(b.totals.out), addedByPapersStillToConfirm: inr(b.fromPapers) },
    members: MEMBERS,
    accounts: ACCOUNTS,
    items: ITEMS.map(({ dir, status, ...it }) => it),
    language,
    todayISO: TODAY,
    papers: store.get('papers', []).map(({ verdict: v }) => ({ title: v.title, amount: v.amount ? inr(v.amount) : null, state: v.bucket === 'check' ? 'check this' : v.bucket, say: v.say, next: v.next })),
  };
}

