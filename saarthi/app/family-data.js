// Synthetic demo household for the Saarthi family pages. No real people or accounts.
// Alex lives in London; Mom and Dad are back home in India; Sam is at college.
// Dates move with the calendar, so "due in 3 days" is always true. Written against 12 Dec 2026.
const BASE = '2026-12-12';
const iso = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
export const TODAY = iso(new Date());
const SHIFT = Math.round((Date.parse(TODAY) - Date.parse(BASE)) / 86400000);
/** A date written against the base day, moved to the same distance from today. */
export const day = (baseISO) => new Date(Date.parse(baseISO) + SHIFT * 86400000).toISOString().slice(0, 10);
/** "18 Dec" or "18 दिसंबर", n days from today. */
export const inDays = (n, lang = 'en', month = 'short') => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', { day: 'numeric', month: lang === 'hi' ? 'long' : month, timeZone: 'UTC' }).format(Date.parse(TODAY) + n * 86400000);
const say = (baseISO, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', ...opts }).format(Date.parse(day(baseISO)));
export const FX = { GBP: 0.0094, USD: 0.0118, EUR: 0.0111, AED: 0.0434, CAD: 0.0163, SGD: 0.0158 }; // indicative, 1 INR in each
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const local = (n, cur) => {
  if (!cur || cur === 'INR') return inr(n);
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n * FX[cur]); } catch { return `${(n * FX[cur]).toFixed(2)} ${cur}`; }
};

export const MEMBERS = [
  { id: 'alex', name: 'Alex', relationKey: 'you', initials: 'A', shortLabelEn: 'you, in London', shortLabelHi: 'आप, लंदन' },
  { id: 'maria', name: 'Maria', relationKey: 'mummy', initials: 'M', shortLabelEn: 'Mom, back home', shortLabelHi: 'माँ' },
  { id: 'david', name: 'David', relationKey: 'papa', initials: 'D', shortLabelEn: 'Dad, back home', shortLabelHi: 'पापा' },
  { id: 'sam', name: 'Sam', relationKey: 'son_student', initials: 'S', shortLabelEn: 'Sister, at college', shortLabelHi: 'सैम' },
];

export const ACCOUNTS = [
  { id: 'acc-david', holderId: 'david', bank: 'Northgate Bank', last4: '2219', balance: 61500 },
  { id: 'acc-maria', holderId: 'maria', bank: 'Harbour Bank', last4: '7704', balance: 18200 },
  { id: 'acc-sam', holderId: 'sam', bank: 'Campus Bank', last4: '5512', balance: 9400 },
  { id: 'acc-alex', holderId: 'alex', bank: 'Thames Bank (UK)', last4: '0831', balance: 212000 },
];

const q = (amount, date) => ({ amount, date });
// Money in and out this month. dir: in | out. status: paid | due | at_risk | expected
export const ITEMS = [
  { id: 'ptax', category: 'Insurance', name: 'Family health cover renewal', provider: 'Mom’s insurer', amount: 24560, date: day('2026-12-15'), frequency: 'yearly', owner: 'Mother', ownerMemberId: 'maria', accountId: null, confidence: 0.96, sourceQuotes: q('USD 289.00', '15 December 2026'), explanationEn: '$289 due 15 Dec. Dad’s card was declined twice, so Alex pays from London.', explanationHi: '15 दिसंबर तक $289 भरना है।', premium: 24560, cover: 500000, expiry: '2026-12-15', autoDebit: false, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
  { id: 'power', category: 'Due', name: 'Electricity bill, November', provider: 'City Power', amount: 3240, date: day('2026-12-18'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.94, sourceQuotes: q('₹3,240', '18 Dec 2026'), explanationEn: 'Auto-debit from Dad’s Northgate account.', explanationHi: 'पापा के खाते से अपने आप कटेगा।', autoDebit: true, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
  { id: 'stream', category: 'Due', name: 'StreamPlus subscription', provider: 'StreamPlus', amount: 649, date: day('2026-12-20'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.9, sourceQuotes: q('₹649', '20 December'), explanationEn: 'Not used since September. Cancel before it renews.', explanationHi: 'सितंबर से इस्तेमाल नहीं हुआ।', autoDebit: true, isPaid: false, source: 'gmail', dir: 'out', status: 'at_risk' },
  { id: 'fee', category: 'Due', name: 'College fee, term 2', provider: 'Sam’s college', amount: 85000, date: day('2026-12-02'), frequency: 'once', owner: 'Child', ownerMemberId: 'sam', accountId: 'acc-sam', confidence: 0.97, sourceQuotes: q('₹85,000', '2 Dec 2026'), explanationEn: 'Paid. Upload the receipt by 13 Dec.', explanationHi: 'भरा हुआ। रसीद 13 दिसंबर तक अपलोड करें।', isPaid: true, source: 'gmail', dir: 'out', status: 'paid' },
  { id: 'sip', category: 'Investment', name: 'Monthly SIP', provider: 'Bluechip Fund', amount: 5000, date: day('2026-12-10'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.93, sourceQuotes: q('₹5,000', '10-Dec-2026'), explanationEn: 'Debited on time.', explanationHi: 'समय पर कटा।', currentValue: 186000, isPaid: true, source: 'gmail', dir: 'out', status: 'paid' },
  { id: 'pension', category: 'Income', name: 'Pension', provider: 'Northgate Bank', amount: 42000, date: day('2026-12-01'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.95, sourceQuotes: q('₹42,000', '01/12/2026'), explanationEn: 'Credited.', explanationHi: 'जमा हुआ।', incomeStatus: 'credited', source: 'gmail', dir: 'in', status: 'paid' },
  { id: 'transfer', category: 'Income', name: 'Monthly transfer from Alex', provider: 'Thames Bank (UK)', amount: 42800, date: day('2026-12-05'), frequency: 'monthly', owner: 'Mother', ownerMemberId: 'maria', accountId: 'acc-maria', confidence: 0.92, sourceQuotes: q('GBP 400.00', '05 Dec 2026'), explanationEn: 'GBP 400 received as about ₹42,800.', explanationHi: '£400 मिले।', incomeStatus: 'credited', source: 'gmail', dir: 'in', status: 'paid' },
  { id: 'card', category: 'Liability', name: 'Credit card statement', provider: 'Harbour Bank card', amount: 11870, date: day('2026-12-22'), frequency: 'monthly', owner: 'Father', ownerMemberId: 'david', accountId: 'acc-david', confidence: 0.9, sourceQuotes: q('₹11,870', '22 Dec 2026'), explanationEn: 'Pay in full to avoid interest.', explanationHi: 'पूरा भरें।', outstanding: 11870, isPaid: false, source: 'gmail', dir: 'out', status: 'due' },
];

export const NET_WORTH = { assets: 212000 + 61500 + 18200 + 9400 + 186000 + 4800000, liabilities: 11870 + 0, change: 38400 };

// Sample inbox for the Gmail step. Realistic, synthetic. Identifiers are fake and get masked anyway.
export const INBOX = [
  { id: 'm1', from: 'Mom’s insurer <renewals@insurer.example>', subject: 'Renewal due: family health cover, policy ending 4471', date: say('2026-12-09'), item: 'ptax',
    body: 'Dear Maria Carter,\nYour family health cover (policy 7710-2290-4471) renews on 15 December 2026. Renewal amount USD 289.00 (INR 24,560). Renew before the due date so your waiting periods do not restart. Registered mobile 98201 55443.' },
  { id: 'm2', from: 'Northgate Bank <alerts@northgate.example>', subject: 'Action needed: add a nominee', date: say('2026-12-09'), item: null,
    body: 'Dear Mr David Carter,\nOur records show no nominee is registered for savings account 501002872219. Please add a nominee before 20 December 2026 in the Northgate app or at your home branch. PAN on file ABCPC1234D.' },
  { id: 'm3', from: 'City Power <billing@citypower.example>', subject: 'Your November electricity bill', date: say('2026-12-04'), item: 'power',
    body: 'Consumer no. 1100457788. Amount due ₹3,240. Due date 18 Dec 2026. This bill will be auto-debited from your registered Northgate account ending 2219.' },
  { id: 'm4', from: 'StreamPlus <billing@streamplus.example>', subject: 'Your plan renews on 20 December', date: say('2026-12-06'), item: 'stream',
    body: 'Hi Maria, your StreamPlus Premium plan renews on 20 December for ₹649 on card 4532 1188 0042 7704. Last watched: 14 September.' },
  { id: 'm5', from: 'Bluechip Fund <sip@bluechip.example>', subject: 'SIP instalment processed', date: say('2026-12-10'), item: 'sip',
    body: 'Your SIP of ₹5,000 was processed on 10-Dec-2026 from bank account ending 7704. Folio 9981223.' },
  { id: 'm6', from: 'Northgate Bank <alerts@northgate.example>', subject: 'Credit: pension received', date: say('2026-12-01'), item: 'pension',
    body: 'INR 42,000 credited to A/c XX2219 on 01/12/2026. Info: PENSION DEC. Avl bal INR 61,500.' },
  { id: 'm7', from: 'Harbour Bank Cards <cards@harbour.example>', subject: 'Statement for card ending 3310', date: say('2026-12-02'), item: 'card',
    body: 'Total amount due ₹11,870. Minimum due ₹600. Payment due date 22 Dec 2026. Card 5241 9900 1234 3310.' },
  { id: 'm8', from: 'Thames Bank <noreply@thames.example>', subject: 'Your international transfer has arrived', date: say('2026-12-05'), item: 'transfer',
    body: 'Your transfer of GBP 400.00 to Maria Carter (Harbour Bank 7704) arrived on 05 Dec 2026. She received INR 42,812.' },
];

// Snapshot shape the Gemini Live household tools expect.
export function snapshot(language = 'en') {
  return {
    familyLabel: 'the Carter family',
    members: MEMBERS,
    accounts: ACCOUNTS,
    items: ITEMS.map(({ dir, status, ...it }) => it),
    language,
    todayISO: TODAY,
  };
}

const store = {
  get: (k, d) => { try { const v = localStorage.getItem('saarthi.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('saarthi.' + k, JSON.stringify(v)); } catch {} },
};
export { store };
