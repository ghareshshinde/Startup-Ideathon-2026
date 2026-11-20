import {
  STRINGS,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings.ts';
import { maskSensitiveData } from './masker.ts';
import type {
  AccountCashflowSummary,
  AccountDaySnapshot,
  CashflowSummary,
  DayForecastSnapshot,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  FilterKey,
  Language,
  MoneyItem,
  ReadHistoryEntry,
  RiskDetail,
  RiskStatus,
  TransferSuggestion,
} from '../types/money.ts';

export const INITIAL_FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: 'aarav',
    name: 'Aarav',
    relationKey: 'you',
    initials: 'A',
    shortLabelEn: 'Aarav',
    shortLabelHi: 'आरव',
  },
  {
    id: 'priya',
    name: 'Priya',
    relationKey: 'spouse',
    initials: 'P',
    shortLabelEn: 'Priya',
    shortLabelHi: 'प्रिया',
  },
  {
    id: 'rajesh',
    name: 'Rajesh',
    relationKey: 'papa',
    initials: 'R',
    shortLabelEn: 'Rajesh',
    shortLabelHi: 'राजेश',
  },
  {
    id: 'sunita',
    name: 'Sunita',
    relationKey: 'mummy',
    initials: 'S',
    shortLabelEn: 'Sunita',
    shortLabelHi: 'सुनीता',
  },
  {
    id: 'rohan',
    name: 'Rohan',
    relationKey: 'son_student',
    initials: 'Ro',
    shortLabelEn: 'Rohan',
    shortLabelHi: 'रोहन',
  },
];

export const INITIAL_FAMILY_ACCOUNTS: FamilyAccount[] = [
  {
    id: 'acc-aarav-hdfc',
    holderId: 'aarav',
    bank: 'HDFC',
    last4: '4821',
    balance: 18000,
    nominees: [
      { name: 'Priya', relation: 'spouse', share: 50 },
      { name: 'Rohan', relation: 'son', share: 30 },
    ],
  },
  {
    id: 'acc-rajesh-sbi',
    holderId: 'rajesh',
    bank: 'SBI',
    last4: '0917',
    balance: 9000,
    nominees: [{ name: 'Sunita', relation: 'spouse', share: 100 }],
  },
  {
    id: 'acc-sunita-icici',
    holderId: 'sunita',
    bank: 'ICICI',
    last4: '3310',
    balance: 18000,
    nominees: [],
  },
  {
    id: 'acc-priya-axis',
    holderId: 'priya',
    bank: 'Axis',
    last4: '7702',
    balance: 26500,
    nominees: [
      { name: 'Rohan', relation: 'son', share: 60 },
      { name: 'Aarav', relation: 'spouse', share: 30 },
    ],
  },
];

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, deltaDays: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns the upcoming 1st of the next calendar month (or today if today is the 1st).
 */
export function getNextFirstOfMonthISO(todayISO: string): string {
  const [y, m, d] = todayISO.split('-').map(Number);
  if (d === 1) return todayISO;
  const nextMonth = new Date(Date.UTC(y, m, 1));
  return nextMonth.toISOString().slice(0, 10);
}

/**
 * Returns the upcoming March 15 relative to todayISO (for Sunita's ICICI FD maturity).
 */
export function getNextMarchISO(todayISO: string): string {
  const [y, m, d] = todayISO.split('-').map(Number);
  const targetYear = m < 3 || (m === 3 && d <= 15) ? y : y + 1;
  return `${targetYear}-03-15`;
}

/**
 * Signed day difference: (toISO - fromISO) in whole calendar days.
 */
export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = fromISO.split('-').map(Number);
  const b = toISO.split('-').map(Number);
  if (a.length !== 3 || b.length !== 3 || a.some(Number.isNaN) || b.some(Number.isNaN)) {
    return 0;
  }
  const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
  const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((utcB - utcA) / 86400000);
}

/**
 * Initial household entries for the Sharma family relative to today:
 * - Aarav: Bajaj Finserv EMI Rs 3,499 bounced (Aarav's HDFC)
 * - Aarav: HDFC home loan EMI Rs 42,350 auto-debit in 3 days (Aarav's HDFC)
 * - Aarav: Salary credit Rs 1,12,000 in 6 days (Aarav's HDFC)
 * - Rohan: SBI education loan EMI Rs 6,800 debiting Rajesh's SBI in 4 days
 * - Rajesh (Papa): LIC premium Rs 18,240 from Rajesh's SBI in 30-day grace
 * - Rajesh (Papa): Pension Rs 38,500 crediting Rajesh's SBI on the 1st
 */
export function createInitialHouseholdItems(
  todayISO: string = getTodayISO()
): MoneyItem[] {
  const sEn = STRINGS.en.initialEntries;
  const sHi = STRINGS.hi.initialEntries;
  const hdfcDate = addDaysISO(todayISO, 3);
  const salaryDate = addDaysISO(todayISO, 6);
  const bajajDate = addDaysISO(todayISO, -1);
  const rohanLoanDate = addDaysISO(todayISO, 4);
  const papaLicDate = addDaysISO(todayISO, -10);
  const pensionDate = getNextFirstOfMonthISO(todayISO);
  const papaSipDate = addDaysISO(todayISO, 10);
  const priyaPpfDate = addDaysISO(todayISO, 18);
  const mummyFdDate = getNextMarchISO(todayISO);

  return [
    {
      id: 'initial-bajaj-emi',
      category: 'Due',
      name: sEn.bajajName,
      shortTitleEn: sEn.bajajShort,
      shortTitleHi: sHi.bajajShort,
      provider: 'Bajaj Finserv',
      amount: 3499,
      date: bajajDate,
      frequency: 'monthly',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: 'acc-aarav-hdfc',
      confidence: 0.98,
      sourceQuotes: { amount: 'Rs 3,499', date: bajajDate },
      explanationEn: sEn.bajajExpEn,
      explanationHi: sEn.bajajExpHi,
      autoDebit: true,
      failed: true,
      isPaid: false,
    },
    {
      id: 'initial-hdfc-emi',
      category: 'Due',
      name: sEn.hdfcName,
      shortTitleEn: sEn.hdfcShort,
      shortTitleHi: sHi.hdfcShort,
      provider: 'HDFC Bank',
      amount: 42350,
      date: hdfcDate,
      frequency: 'monthly',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: 'acc-aarav-hdfc',
      confidence: 0.99,
      sourceQuotes: { amount: 'Rs 42,350', date: hdfcDate },
      explanationEn: sEn.hdfcExpEn,
      explanationHi: sEn.hdfcExpHi,
      autoDebit: true,
      failed: false,
      isPaid: false,
    },
    {
      id: 'initial-rohan-loan',
      category: 'Due',
      name: sEn.rohanLoanName,
      shortTitleEn: sEn.rohanLoanShort,
      shortTitleHi: sHi.rohanLoanShort,
      provider: 'SBI Education Loan',
      amount: 6800,
      date: rohanLoanDate,
      frequency: 'monthly',
      owner: 'Child',
      ownerMemberId: 'rohan',
      accountId: 'acc-rajesh-sbi',
      confidence: 0.97,
      sourceQuotes: { amount: 'Rs 6,800', date: rohanLoanDate },
      explanationEn: sEn.rohanLoanExpEn,
      explanationHi: sEn.rohanLoanExpHi,
      autoDebit: true,
      failed: false,
      isPaid: false,
    },
    {
      id: 'initial-papa-lic',
      category: 'Insurance',
      name: sEn.papaLicName,
      shortTitleEn: sEn.papaLicShort,
      shortTitleHi: sHi.papaLicShort,
      provider: 'LIC of India',
      amount: 18240,
      premium: 18240,
      cover: 1000000,
      date: papaLicDate,
      expiry: papaLicDate,
      frequency: 'yearly',
      owner: 'Father',
      ownerMemberId: 'rajesh',
      accountId: 'acc-rajesh-sbi',
      confidence: 0.97,
      sourceQuotes: { amount: 'Rs 18,240', date: papaLicDate },
      explanationEn: sEn.papaLicExpEn,
      explanationHi: sEn.papaLicExpHi,
      isPaid: false,
    },
    {
      id: 'initial-salary',
      category: 'Income',
      name: sEn.salaryName,
      shortTitleEn: sEn.salaryShort,
      shortTitleHi: sHi.salaryShort,
      provider: 'Employer Payroll',
      amount: 112000,
      date: salaryDate,
      frequency: 'monthly',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: 'acc-aarav-hdfc',
      confidence: 0.99,
      sourceQuotes: { amount: 'Rs 1,12,000', date: salaryDate },
      explanationEn: sEn.salaryExpEn,
      explanationHi: sEn.salaryExpHi,
      incomeStatus: 'expected',
    },
    {
      id: 'initial-papa-pension',
      category: 'Income',
      name: sEn.papaPensionName,
      shortTitleEn: sEn.papaPensionShort,
      shortTitleHi: sHi.papaPensionShort,
      provider: 'SBI Pension',
      amount: 38500,
      date: pensionDate,
      frequency: 'monthly',
      owner: 'Father',
      ownerMemberId: 'rajesh',
      accountId: 'acc-rajesh-sbi',
      confidence: 0.98,
      sourceQuotes: { amount: 'Rs 38,500', date: pensionDate },
      explanationEn: sEn.papaPensionExpEn,
      explanationHi: sEn.papaPensionExpHi,
      incomeStatus: 'expected',
    },
    {
      id: 'initial-papa-sip',
      category: 'Investment',
      name: sEn.papaSipName,
      shortTitleEn: sEn.papaSipShort,
      shortTitleHi: sHi.papaSipShort,
      provider: 'SBI Mutual Fund',
      amount: 5000,
      currentValue: 185000,
      date: papaSipDate,
      frequency: 'monthly',
      owner: 'Father',
      ownerMemberId: 'rajesh',
      accountId: 'acc-rajesh-sbi',
      confidence: 0.98,
      sourceQuotes: { amount: 'Rs 5,000', date: papaSipDate },
      explanationEn: sEn.papaSipExpEn,
      explanationHi: sEn.papaSipExpHi,
      autoDebit: true,
    },
    {
      id: 'initial-priya-ppf',
      category: 'Investment',
      name: sEn.priyaPpfName,
      shortTitleEn: sEn.priyaPpfShort,
      shortTitleHi: sHi.priyaPpfShort,
      provider: 'Sukanya Samriddhi PPF',
      amount: 12500,
      currentValue: 162500,
      date: priyaPpfDate,
      frequency: 'yearly',
      owner: 'Spouse',
      ownerMemberId: 'priya',
      accountId: 'acc-priya-axis',
      confidence: 0.98,
      sourceQuotes: { amount: 'Rs 12,500', date: priyaPpfDate },
      explanationEn: sEn.priyaPpfExpEn,
      explanationHi: sEn.priyaPpfExpHi,
    },
    {
      id: 'initial-mummy-fd',
      category: 'Asset',
      name: sEn.mummyFdName,
      shortTitleEn: sEn.mummyFdShort,
      shortTitleHi: sHi.mummyFdShort,
      provider: 'ICICI Bank',
      amount: 200000,
      date: mummyFdDate,
      frequency: 'once',
      owner: 'Mother',
      ownerMemberId: 'sunita',
      accountId: 'acc-sunita-icici',
      confidence: 0.99,
      sourceQuotes: { amount: 'Rs 2,00,000', date: mummyFdDate },
      explanationEn: sEn.mummyFdExpEn,
      explanationHi: sEn.mummyFdExpHi,
    },
    {
      id: 'initial-aarav-card',
      category: 'Liability',
      name: "Aarav's ICICI credit card",
      shortTitleEn: "Aarav's credit card",
      shortTitleHi: 'आरव का क्रेडिट कार्ड',
      provider: 'ICICI Bank Card',
      amount: 23918,
      outstanding: 23918,
      interestRate: 45,
      date: addDaysISO(todayISO, 12),
      frequency: 'monthly',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: 'acc-aarav-hdfc',
      confidence: 0.97,
      sourceQuotes: { amount: 'Rs 23,918', date: addDaysISO(todayISO, 12) },
      explanationEn: 'Card statement balance. Pay in full by the due date to avoid 3.75% monthly interest.',
      explanationHi: 'कार्ड बिल। 3.75% मासिक ब्याज से बचने के लिए नियत तारीख तक पूरा चुकाएं।',
      source: 'gmail',
    },
    {
      id: 'initial-mummy-gold-loan',
      category: 'Liability',
      name: "Sunita's gold loan",
      shortTitleEn: "Sunita's gold loan",
      shortTitleHi: 'सुनीता का गोल्ड लोन',
      provider: 'Muthoot Finance',
      amount: 80000,
      outstanding: 80000,
      interestRate: 9.5,
      date: addDaysISO(todayISO, 60),
      frequency: 'once',
      owner: 'Mother',
      ownerMemberId: 'sunita',
      accountId: 'acc-sunita-icici',
      confidence: 0.95,
      sourceQuotes: { amount: 'Rs 80,000', date: addDaysISO(todayISO, 60) },
      explanationEn: 'Gold loan at 9.5% a year. Repay or renew before the term ends.',
      explanationHi: '9.5% सालाना पर गोल्ड लोन। अवधि खत्म होने से पहले चुकाएं या रिन्यू करें।',
    },
    {
      id: 'initial-priya-term',
      category: 'Insurance',
      name: "Priya's term insurance",
      shortTitleEn: "Priya's term cover",
      shortTitleHi: 'प्रिया का टर्म बीमा',
      provider: 'Tata AIA',
      amount: 21800,
      premium: 21800,
      cover: 10000000,
      date: addDaysISO(todayISO, 40),
      expiry: addDaysISO(todayISO, 40),
      frequency: 'yearly',
      owner: 'Spouse',
      ownerMemberId: 'priya',
      accountId: 'acc-priya-axis',
      confidence: 0.97,
      sourceQuotes: { amount: 'Rs 21,800', date: addDaysISO(todayISO, 40) },
      explanationEn: '₹1 crore term cover. Premium renews in about 40 days.',
      explanationHi: '₹1 करोड़ टर्म कवर। प्रीमियम लगभग 40 दिन में रिन्यू।',
      source: 'gmail',
    },
    {
      id: 'initial-mummy-health',
      category: 'Insurance',
      name: "Sunita's health insurance",
      shortTitleEn: "Sunita's health cover",
      shortTitleHi: 'सुनीता का हेल्थ बीमा',
      provider: 'Star Health',
      amount: 41560,
      premium: 41560,
      cover: 1500000,
      date: addDaysISO(todayISO, 45),
      expiry: addDaysISO(todayISO, 45),
      frequency: 'yearly',
      owner: 'Mother',
      ownerMemberId: 'sunita',
      accountId: 'acc-sunita-icici',
      confidence: 0.96,
      sourceQuotes: { amount: 'Rs 41,560', date: addDaysISO(todayISO, 45) },
      explanationEn: 'Senior citizen health cover of ₹15 lakh. Renew before expiry to keep waiting periods.',
      explanationHi: '₹15 लाख का वरिष्ठ नागरिक हेल्थ कवर। वेटिंग पीरियड बचाने के लिए समय पर रिन्यू करें।',
      source: 'gmail',
    },
    {
      id: 'initial-aarav-epf',
      category: 'Asset',
      name: "Aarav's EPF",
      shortTitleEn: "Aarav's EPF",
      shortTitleHi: 'आरव का EPF',
      provider: 'EPFO',
      amount: 640000,
      date: addDaysISO(todayISO, 365),
      frequency: 'once',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: null,
      confidence: 0.98,
      sourceQuotes: { amount: 'Rs 6,40,000', date: addDaysISO(todayISO, 365) },
      explanationEn: 'Provident fund balance from the latest EPF passbook.',
      explanationHi: 'नवीनतम EPF पासबुक से भविष्य निधि बैलेंस।',
    },
    {
      id: 'initial-aarav-wallets',
      category: 'Asset',
      name: "Aarav's app wallets",
      shortTitleEn: "Aarav's app wallets",
      shortTitleHi: 'आरव के ऐप वॉलेट',
      provider: 'Wallets and app balances',
      amount: 2150,
      date: addDaysISO(todayISO, 365),
      frequency: 'once',
      owner: 'Self',
      ownerMemberId: 'aarav',
      accountId: null,
      confidence: 0.9,
      sourceQuotes: { amount: 'Rs 2,150', date: addDaysISO(todayISO, 365) },
      explanationEn: 'Money left in a cab app wallet, unused for 7 months. Ask for a refund.',
      explanationHi: 'कैब ऐप वॉलेट में पड़ा पैसा, 7 महीने से इस्तेमाल नहीं। रिफंड मांगें।',
    },
  ];
}

export function createInitialReadHistory(
  todayISO: string = getTodayISO()
): ReadHistoryEntry[] {
  const hdfcDate = addDaysISO(todayISO, 3);
  const rohanDate = addDaysISO(todayISO, 4);
  const licDate = addDaysISO(todayISO, -10);

  const rawHdfc = `HDFC Bank Alert: Home Loan EMI Rs 42,350 auto-debit scheduled on ${hdfcDate} from A/c 50100234894821 (Aarav Sharma). PAN ABCDE1234F. Contact +91 98204 51234.`;
  const rawSbi = `SBI Alert: Rohan Sharma Education Loan EMI Rs 6,800 will auto-debit from Rajesh Sharma A/c 302918470917 on ${rohanDate}. Also LIC premium Rs 18,240 due ${licDate} is in 30-day grace. Email rajesh.sharma@mail.in.`;

  return [
    {
      id: 'hist-hdfc-emi',
      senderKind: 'bank',
      senderEn: 'HDFC Bank',
      senderHi: 'एचडीएफसी बैंक',
      previewEn: 'Home Loan EMI Rs 42,350 auto-debit scheduled in 3 days...',
      previewHi: 'होम लोन EMI ₹42,350 अगले 3 दिन में ऑटो-डेबिट के लिए निर्धारित...',
      timeEn: '3h',
      timeHi: '3 घं',
      itemCount: 1,
      privacyReceipt: maskSensitiveData(rawHdfc),
    },
    {
      id: 'hist-sbi-family',
      senderKind: 'insurance',
      senderEn: 'SBI & LIC of India',
      senderHi: 'SBI व एलआईसी ऑफ इंडिया',
      previewEn: 'Rohan Education Loan EMI Rs 6,800 & LIC premium Rs 18,240 in grace...',
      previewHi: 'रोहन एजुकेशन लोन EMI ₹6,800 व LIC प्रीमियम ₹18,240 ग्रेस में...',
      timeEn: '6h',
      timeHi: '6 घं',
      itemCount: 2,
      privacyReceipt: maskSensitiveData(rawSbi),
    },
  ];
}

/**
 * Deterministically matches Gemini-extracted borrower/beneficiary and bank/last4
 * to a Sharma family member and family bank account.
 */
export function matchExtractedItemToFamily(
  item: MoneyItem,
  members: FamilyMember[],
  accounts: FamilyAccount[]
): MoneyItem {
  const hint = `${item.borrowerOrBeneficiary ?? ''} ${item.name} ${item.provider}`.toLowerCase();

  // 1. Match ownerMemberId
  let ownerMemberId = item.ownerMemberId;
  let ownerMatchedExplicitly = Boolean(
    ownerMemberId && members.some((m) => m.id === ownerMemberId)
  );

  if (!ownerMatchedExplicitly) {
    const byName = members.find(
      (m) =>
        hint.includes(m.name.toLowerCase()) ||
        hint.includes(m.shortLabelEn.toLowerCase()) ||
        hint.includes(m.shortLabelHi.toLowerCase())
    );
    if (byName) {
      ownerMemberId = byName.id;
      ownerMatchedExplicitly = true;
    } else if (
      item.owner === 'Spouse' ||
      hint.includes('spouse') ||
      hint.includes('wife')
    ) {
      ownerMemberId = 'priya';
      ownerMatchedExplicitly = true;
    } else if (
      item.owner === 'Father' ||
      hint.includes('father') ||
      hint.includes('papa')
    ) {
      ownerMemberId = 'rajesh';
      ownerMatchedExplicitly = true;
    } else if (
      item.owner === 'Mother' ||
      hint.includes('mother') ||
      hint.includes('mummy')
    ) {
      ownerMemberId = 'sunita';
      ownerMatchedExplicitly = true;
    } else if (
      item.owner === 'Child' ||
      hint.includes('son') ||
      hint.includes('child') ||
      hint.includes('student')
    ) {
      ownerMemberId = 'rohan';
      ownerMatchedExplicitly = true;
    } else {
      ownerMemberId = 'aarav';
    }
  }

  // 2. Match accountId (paidFrom / creditedTo)
  let accountId: string | null = item.accountId ?? null;
  if (accountId && !accounts.some((a) => a.id === accountId)) {
    accountId = null;
  }

  if (!accountId && item.accountLast4) {
    const cleanLast4 = item.accountLast4.replace(/\D/g, '').slice(-4);
    const exactLast4 = accounts.find((a) => a.last4 === cleanLast4);
    if (exactLast4) {
      accountId = exactLast4.id;
    }
  }

  if (!accountId && item.accountBank) {
    const bankLower = item.accountBank.toLowerCase();
    const bankMatches = accounts.filter((a) =>
      bankLower.includes(a.bank.toLowerCase())
    );
    if (bankMatches.length === 1) {
      accountId = bankMatches[0].id;
    } else if (bankMatches.length > 1) {
      const ownerBankMatch = bankMatches.find((a) => a.holderId === ownerMemberId);
      accountId = ownerBankMatch ? ownerBankMatch.id : bankMatches[0].id;
    }
  }

  // If a bank account matched directly, adopt its holder when owner was not explicitly named
  if (!ownerMatchedExplicitly && accountId) {
    const matchedAcc = accounts.find((a) => a.id === accountId);
    if (matchedAcc) {
      ownerMemberId = matchedAcc.holderId;
      ownerMatchedExplicitly = true;
    }
  }

  const needsOwnerMatch =
    item.source === 'gmail' ? !ownerMatchedExplicitly : Boolean(item.needsOwnerMatch);

  return {
    ...item,
    ownerMemberId,
    accountId,
    needsOwnerMatch,
  };
}

interface OutflowShortfall {
  itemId: string;
  accountId: string;
  effectiveDate: string;
  shortAmount: number;
  days: number | null;
}

interface PerAccountSimulation {
  accountSummaries: Record<string, AccountCashflowSummary>;
  itemShortfalls: Map<string, OutflowShortfall>;
  transfers: Map<string, TransferSuggestion>;
  aggregateLowestBalance: number;
  aggregateLowestDate: string;
  worstAccountId: string | null;
  worstAccountBalance: number;
  worstAccountDate: string;
  worstAccountNext7dDues: number;
  allAccountsNonNegative30d: boolean;
  dailyTimeline: DayForecastSnapshot[];
  headlineRescueDay: number | null;
}

function isActiveGraceInsurance(item: MoneyItem, todayISO: string): boolean {
  if (item.category !== 'Insurance' || item.isPaid) return false;
  const daysPastDue = diffDaysISO(item.date, todayISO);
  const expiryDate = item.expiry || item.date;
  const daysPastExpiry = diffDaysISO(expiryDate, todayISO);
  return (
    (daysPastDue > 0 && daysPastDue <= 30) ||
    (daysPastExpiry > 0 && daysPastExpiry <= 30)
  );
}

/**
 * Day-by-day per-account simulation across the next 30 days.
 * Computes:
 * - Each account's running balance curve and minimum balance
 * - Exact shortfall per item on its assigned account
 * - Non-conflicting cross-account donor transfer suggestions when another family
 *   account holds uncommitted surplus on that day
 */
function simulateFamilyCashflow(
  items: MoneyItem[],
  accounts: FamilyAccount[],
  todayISO: string
): PerAccountSimulation {
  const accountSummaries: Record<string, AccountCashflowSummary> = {};
  const itemShortfalls = new Map<string, OutflowShortfall>();
  const transfers = new Map<string, TransferSuggestion>();

  // Helper: collect chronological events for a single account
  interface AccountEvent {
    date: string;
    kind: 'inflow' | 'outflow';
    amount: number;
    itemId: string;
  }

  const eventsByAccount = new Map<string, AccountEvent[]>();
  for (const acc of accounts) {
    eventsByAccount.set(acc.id, []);
  }

  for (const item of items) {
    if (!item.accountId || !eventsByAccount.has(item.accountId)) continue;
    const list = eventsByAccount.get(item.accountId)!;

    if (item.category === 'Income') {
      const delta = diffDaysISO(todayISO, item.date);
      if (delta >= 0 && delta <= 45 && item.incomeStatus !== 'credited') {
        list.push({
          date: item.date,
          kind: 'inflow',
          amount: item.amount,
          itemId: item.id,
        });
      }
    } else if (item.category === 'Due' && !item.isPaid && !item.failed) {
      const delta = diffDaysISO(todayISO, item.date);
      if (delta >= 0 && delta <= 45) {
        list.push({
          date: item.date,
          kind: 'outflow',
          amount: item.amount,
          itemId: item.id,
        });
      }
    } else if (item.category === 'Insurance' && !item.isPaid) {
      const prem = item.premium ?? item.amount;
      if (isActiveGraceInsurance(item, todayISO)) {
        // Past-due grace premium needs immediate funding today
        list.push({
          date: todayISO,
          kind: 'outflow',
          amount: prem,
          itemId: item.id,
        });
      } else {
        const targetDate = item.expiry || item.date;
        const delta = diffDaysISO(todayISO, targetDate);
        if (delta >= 0 && delta <= 45) {
          list.push({
            date: targetDate,
            kind: 'outflow',
            amount: prem,
            itemId: item.id,
          });
        }
      }
    }
  }

  // Track each account's minimum projected balance over next 30d (used as safe donor surplus)
  const accountMinSurplus = new Map<string, number>();

  for (const acc of accounts) {
    const events = (eventsByAccount.get(acc.id) ?? []).sort((a, b) => {
      const dCmp = a.date.localeCompare(b.date);
      if (dCmp !== 0) return dCmp;
      // Inflows before outflows on the same day
      return a.kind === b.kind ? 0 : a.kind === 'inflow' ? -1 : 1;
    });

    const startBal = Math.max(0, acc.balance);
    let running = startBal;
    let lowest30 = startBal;
    let lowestDate30 = todayISO;

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      const deltaFromToday = diffDaysISO(todayISO, ev.date);

      if (ev.kind === 'inflow') {
        running += ev.amount;
      } else {
        const beforeBalance = running;
        running -= ev.amount;

        if (running < 0 && deltaFromToday <= 30) {
          const neededNow =
            beforeBalance >= 0
              ? Math.round(ev.amount - beforeBalance)
              : Math.round(ev.amount);

          // Scan forward on the SAME account to see when an income covers the deficit
          let sim = running;
          let coverDays: number | null = null;
          for (let j = i + 1; j < events.length; j += 1) {
            if (events[j].kind === 'inflow') {
              sim += events[j].amount;
              if (sim >= 0) {
                coverDays = Math.max(1, diffDaysISO(ev.date, events[j].date));
                break;
              }
            }
          }

          itemShortfalls.set(ev.itemId, {
            itemId: ev.itemId,
            accountId: acc.id,
            effectiveDate: ev.date,
            shortAmount: neededNow,
            days: coverDays,
          });
        }
      }

      if (deltaFromToday <= 30 && running < lowest30) {
        lowest30 = running;
        lowestDate30 = ev.date;
      }
    }

    // Compute the next 7 days of unpaid dues on this specific account
    let next7dDues = 0;
    for (const ev of events) {
      if (ev.kind !== 'outflow') continue;
      const d = diffDaysISO(todayISO, ev.date);
      if (d >= 0 && d <= 7) {
        next7dDues += ev.amount;
      }
    }
    for (const item of items) {
      if (
        item.accountId === acc.id &&
        item.category === 'Due' &&
        !item.isPaid &&
        item.failed
      ) {
        next7dDues += item.amount;
      }
    }

    const roundedLowest = Math.round(lowest30);
    accountSummaries[acc.id] = {
      accountId: acc.id,
      startingBalance: startBal,
      lowestBalance30d: roundedLowest,
      lowestBalanceDate30d: lowestDate30,
      shortfallAmount: roundedLowest < 0 ? Math.abs(roundedLowest) : 0,
      next7dDues: Math.round(next7dDues),
    };

    accountMinSurplus.set(acc.id, Math.max(0, roundedLowest));
  }

  // Allocate cross-account transfer suggestions chronologically without double-counting donor surplus
  const remainingDonorSurplus = new Map<string, number>(accountMinSurplus);
  const sortedShortfalls = Array.from(itemShortfalls.values()).sort((a, b) => {
    const dCmp = a.effectiveDate.localeCompare(b.effectiveDate);
    if (dCmp !== 0) return dCmp;
    return b.shortAmount - a.shortAmount;
  });

  for (const sf of sortedShortfalls) {
    // Best-fit: pick the smallest donor account that fully covers the shortfall,
    // preserving larger surplus accounts for bigger upcoming shortfalls.
    let bestDonorId: string | null = null;
    let bestDonorAmount = Number.POSITIVE_INFINITY;

    for (const acc of accounts) {
      if (acc.id === sf.accountId) continue;
      const avail = remainingDonorSurplus.get(acc.id) ?? 0;
      if (avail >= sf.shortAmount && avail < bestDonorAmount) {
        bestDonorId = acc.id;
        bestDonorAmount = avail;
      }
    }

    // Fallback: largest positive surplus available even if partial
    if (!bestDonorId) {
      bestDonorAmount = 0;
      for (const acc of accounts) {
        if (acc.id === sf.accountId) continue;
        const avail = remainingDonorSurplus.get(acc.id) ?? 0;
        if (avail > bestDonorAmount) {
          bestDonorId = acc.id;
          bestDonorAmount = avail;
        }
      }
    }

    if (bestDonorId && bestDonorAmount > 0) {
      const moveAmount = Math.min(sf.shortAmount, Math.round(bestDonorAmount));
      remainingDonorSurplus.set(bestDonorId, bestDonorAmount - moveAmount);
      transfers.set(sf.itemId, {
        fromAccountId: bestDonorId,
        toAccountId: sf.accountId,
        amount: moveAmount,
        byDate: sf.effectiveDate,
      });
    }
  }

  // Compute aggregate 30-day lowest balance across all accounts combined
  const totalStart = accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const dailyAgg = new Map<string, { inflow: number; outflow: number }>();
  for (const list of eventsByAccount.values()) {
    for (const ev of list) {
      const delta = diffDaysISO(todayISO, ev.date);
      if (delta < 0 || delta > 30) continue;
      const bucket = dailyAgg.get(ev.date) ?? { inflow: 0, outflow: 0 };
      if (ev.kind === 'inflow') bucket.inflow += ev.amount;
      else bucket.outflow += ev.amount;
      dailyAgg.set(ev.date, bucket);
    }
  }

  let aggRunning = totalStart;
  let aggregateLowestBalance = totalStart;
  let aggregateLowestDate = todayISO;

  for (const dt of Array.from(dailyAgg.keys()).sort((a, b) => a.localeCompare(b))) {
    const bucket = dailyAgg.get(dt)!;
    aggRunning += bucket.inflow;
    aggRunning -= bucket.outflow;
    if (aggRunning < aggregateLowestBalance) {
      aggregateLowestBalance = aggRunning;
      aggregateLowestDate = dt;
    }
  }

  // Find the single tightest individual account over the next 30 days (strictly per account, never summed)
  let worstAccountId: string | null = null;
  let worstAccountBalance = Infinity;
  let worstAccountDate = todayISO;
  let worstAccountNext7dDues = 0;
  let allAccountsNonNegative30d = true;

  for (const acc of accounts) {
    const summary = accountSummaries[acc.id];
    if (!summary) continue;
    if (summary.lowestBalance30d < 0) {
      allAccountsNonNegative30d = false;
    }
    if (
      summary.lowestBalance30d < worstAccountBalance ||
      (summary.lowestBalance30d === worstAccountBalance &&
        summary.lowestBalanceDate30d < worstAccountDate)
    ) {
      worstAccountBalance = summary.lowestBalance30d;
      worstAccountId = acc.id;
      worstAccountDate = summary.lowestBalanceDate30d;
      worstAccountNext7dDues = summary.next7dDues;
    }
  }

  if (worstAccountBalance === Infinity) {
    worstAccountBalance = 0;
    worstAccountDate = todayISO;
    worstAccountNext7dDues = 0;
  }

  // Build read-only 31-day timeline (Day 0..Day 30) directly from the exact simulated events & transfers
  const allTransfers = Array.from(transfers.values());
  const dailyTimeline: DayForecastSnapshot[] = [];
  const runningPreRescue = new Map<string, number>();
  const runningPostRescue = new Map<string, number>();
  const rescuedAccountsEver = new Set<string>();

  for (const acc of accounts) {
    const startBal = Math.max(0, acc.balance);
    runningPreRescue.set(acc.id, startBal);
    runningPostRescue.set(acc.id, startBal);
  }

  for (let dayOffset = 0; dayOffset <= 30; dayOffset += 1) {
    const dateISO = addDaysISO(todayISO, dayOffset);
    const firingItemIds: string[] = [];
    const rescuesOnDay = allTransfers.filter((tr) => tr.byDate === dateISO);

    // Collect non-simulation items (investments/assets/bounced dues) whose date matches this day for firing bursts
    for (const item of items) {
      if (item.isPaid) continue;
      if (item.category === 'Due' && item.failed && dayOffset === 0) {
        firingItemIds.push(item.id);
      } else if (
        (item.category === 'Investment' || item.category === 'Asset') &&
        item.date === dateISO
      ) {
        firingItemIds.push(item.id);
      }
    }

    // Apply this day's inflows & outflows per account
    for (const acc of accounts) {
      const list = eventsByAccount.get(acc.id) ?? [];
      let delta = 0;
      for (const ev of list) {
        if (ev.date !== dateISO) continue;
        if (!firingItemIds.includes(ev.itemId)) {
          firingItemIds.push(ev.itemId);
        }
        delta += ev.kind === 'inflow' ? ev.amount : -ev.amount;
      }
      runningPreRescue.set(acc.id, (runningPreRescue.get(acc.id) ?? 0) + delta);
      runningPostRescue.set(acc.id, (runningPostRescue.get(acc.id) ?? 0) + delta);
    }

    // Apply rescue transfers scheduled on this day to the post-rescue balance curve
    for (const tr of rescuesOnDay) {
      runningPostRescue.set(
        tr.fromAccountId,
        (runningPostRescue.get(tr.fromAccountId) ?? 0) - tr.amount
      );
      runningPostRescue.set(
        tr.toAccountId,
        (runningPostRescue.get(tr.toAccountId) ?? 0) + tr.amount
      );
      rescuedAccountsEver.add(tr.toAccountId);
    }

    const dayAccounts: Record<string, AccountDaySnapshot> = {};
    const shortAccountIds: string[] = [];

    for (const acc of accounts) {
      const preBal = Math.round(runningPreRescue.get(acc.id) ?? 0);
      const postBal = Math.round(runningPostRescue.get(acc.id) ?? 0);

      // Compute remaining outflows from dayOffset..30 for this account
      const list = eventsByAccount.get(acc.id) ?? [];
      let remaining30dOutflows = 0;
      for (const ev of list) {
        if (ev.kind !== 'outflow') continue;
        const evDay = diffDaysISO(todayISO, ev.date);
        if (evDay >= dayOffset && evDay <= 30) {
          remaining30dOutflows += ev.amount;
        }
      }

      const calcRatio = (bal: number) => {
        if (bal < 0) return 0;
        if (remaining30dOutflows <= 0) return 1;
        return Math.max(0, Math.min(1, bal / remaining30dOutflows));
      };

      const isShort = preBal < 0;
      const isRescued = rescuedAccountsEver.has(acc.id) && postBal >= 0;
      if (isShort) shortAccountIds.push(acc.id);

      dayAccounts[acc.id] = {
        accountId: acc.id,
        balance: preBal,
        postRescueBalance: postBal,
        remaining30dOutflows: Math.round(remaining30dOutflows),
        coverageRatio: Math.round(calcRatio(preBal) * 1000) / 1000,
        postRescueCoverageRatio: Math.round(calcRatio(postBal) * 1000) / 1000,
        isShort,
        isRescued,
      };
    }

    dailyTimeline.push({
      dayOffset,
      dateISO,
      accounts: dayAccounts,
      firingItemIds,
      rescuesOnDay,
      shortAccountIds,
    });
  }

  // Headline rescue day for the one-time open scrubber auto-play:
  // Prefer the first upcoming rescue day (dayOffset > 0) so the scrubber visibly glides from Today to rescue;
  // fall back to Day 0 if all rescues happen today, or earliest shortfall day if no donor rescue exists.
  const upcomingRescueSnap = dailyTimeline.find(
    (d) => d.dayOffset > 0 && d.rescuesOnDay.length > 0
  );
  const anyRescueSnap = dailyTimeline.find((d) => d.rescuesOnDay.length > 0);
  const anyShortSnap =
    dailyTimeline.find((d) => d.dayOffset > 0 && d.shortAccountIds.length > 0) ??
    dailyTimeline.find((d) => d.shortAccountIds.length > 0);
  const headlineRescueDay =
    upcomingRescueSnap?.dayOffset ??
    anyRescueSnap?.dayOffset ??
    anyShortSnap?.dayOffset ??
    null;

  return {
    accountSummaries,
    itemShortfalls,
    transfers,
    aggregateLowestBalance: Math.round(aggregateLowestBalance),
    aggregateLowestDate,
    worstAccountId,
    worstAccountBalance: Math.round(worstAccountBalance),
    worstAccountDate,
    worstAccountNext7dDues: Math.round(worstAccountNext7dDues),
    allAccountsNonNegative30d,
    dailyTimeline,
    headlineRescueDay,
  };
}

function buildCardDisplayTitle(
  item: MoneyItem,
  members: FamilyMember[],
  accounts: FamilyAccount[],
  lang: Language
): string {
  const s = STRINGS[lang];
  const ownerMember = members.find((m) => m.id === item.ownerMemberId);
  const ownerShort = ownerMember
    ? lang === 'hi'
      ? ownerMember.shortLabelHi
      : ownerMember.shortLabelEn
    : s.owners[item.owner];

  const baseShort =
    lang === 'hi'
      ? item.shortTitleHi || item.name
      : item.shortTitleEn || item.name;

  // Strip any accidental account numbers like ••4821 or XXXX4821
  const cleanBase = baseShort.replace(/(?:••|XXXX)\d{4}/gi, '').trim();
  const itemPhrase = cleanBase.toLowerCase().startsWith(ownerShort.toLowerCase())
    ? cleanBase
    : s.possessiveTitle(ownerShort, cleanBase);

  const account = item.accountId
    ? accounts.find((a) => a.id === item.accountId)
    : undefined;

  if (!account) {
    return itemPhrase;
  }

  const accLabel = getAccountLabel(account, members, lang);
  if (item.category === 'Income') {
    return s.cardToAccount(itemPhrase, accLabel);
  }
  return s.cardFromAccount(itemPhrase, accLabel);
}

function evaluateSingleItem(
  item: MoneyItem,
  shortfall: OutflowShortfall | undefined,
  transfer: TransferSuggestion | undefined,
  members: FamilyMember[],
  accounts: FamilyAccount[],
  lang: Language,
  todayISO: string
): EvaluatedMoneyItem {
  const daysFromToday = diffDaysISO(todayISO, item.date);
  let status: RiskStatus = 'on_track';
  let riskDetail: RiskDetail | null = null;

  if (item.isPaid && (item.category === 'Due' || item.category === 'Insurance')) {
    status = 'paid';
    riskDetail = null;
  } else if (item.category === 'Due') {
    if (item.failed) {
      status = 'at_risk';
      riskDetail = { type: 'bounced' };
    } else if (shortfall) {
      status = 'at_risk';
      riskDetail = {
        type: 'shortfall',
        shortAmount: shortfall.shortAmount,
        days: shortfall.days,
      };
    } else if (daysFromToday <= 7 && !item.autoDebit) {
      status = 'at_risk';
      riskDetail = { type: 'manual_urgent', daysUntil: daysFromToday };
    } else if (daysFromToday <= 15) {
      status = 'due_soon';
      riskDetail = { type: 'due_soon', daysUntil: Math.max(0, daysFromToday) };
    } else {
      status = 'on_track';
    }
  } else if (item.category === 'Insurance') {
    const expiryDate = item.expiry || item.date;
    const daysToDue = diffDaysISO(todayISO, item.date);
    const daysToExpiry = diffDaysISO(todayISO, expiryDate);
    const daysPastDue = -daysToDue;
    const daysPastExpiry = -daysToExpiry;

    if (daysPastDue > 0 && daysPastDue <= 30) {
      status = 'at_risk';
      riskDetail = { type: 'grace', daysRemaining: Math.max(1, 30 - daysPastDue) };
    } else if (daysPastExpiry > 0 && daysPastExpiry <= 30) {
      status = 'at_risk';
      riskDetail = {
        type: 'grace',
        daysRemaining: Math.max(1, 30 - daysPastExpiry),
      };
    } else if (daysPastDue > 30 || daysPastExpiry > 30) {
      status = 'at_risk';
      riskDetail = { type: 'lapsed' };
    } else if (shortfall) {
      status = 'at_risk';
      riskDetail = {
        type: 'shortfall',
        shortAmount: shortfall.shortAmount,
        days: shortfall.days,
      };
    } else if (daysToExpiry >= 0 && daysToExpiry <= 15) {
      status = 'due_soon';
      riskDetail = { type: 'expiring_soon', daysUntil: daysToExpiry };
    } else if (daysToDue >= 0 && daysToDue <= 15) {
      status = 'due_soon';
      riskDetail = { type: 'due_soon', daysUntil: daysToDue };
    } else {
      status = 'on_track';
    }
  } else {
    status = 'on_track';
  }

  const effectiveTargetDate = transfer
    ? transfer.byDate
    : item.category === 'Insurance' && item.expiry
    ? item.expiry
    : item.date;
  const isTodayDeadline = diffDaysISO(todayISO, effectiveTargetDate) <= 0;
  const shortDayLabel = formatWeekdayShort(effectiveTargetDate, lang);
  const shortDateLabel = formatShortDate(effectiveTargetDate, lang);

  const fromAcc = transfer
    ? accounts.find((a) => a.id === transfer.fromAccountId)
    : undefined;
  const toAcc = transfer
    ? accounts.find((a) => a.id === transfer.toAccountId)
    : item.accountId
    ? accounts.find((a) => a.id === item.accountId)
    : undefined;

  const fromAccountLabel = fromAcc ? getAccountLabel(fromAcc, members, lang) : null;
  const toAccountLabel = toAcc ? getAccountLabel(toAcc, members, lang) : null;

  const actionLine = STRINGS[lang].formatActionLine(
    item,
    status,
    riskDetail,
    transfer ?? null,
    fromAccountLabel,
    toAccountLabel,
    shortDayLabel,
    shortDateLabel,
    isTodayDeadline
  );

  const displayTitle = buildCardDisplayTitle(item, members, accounts, lang);

  return {
    item,
    status,
    riskDetail,
    transferSuggestion: transfer ?? null,
    actionLine,
    displayTitle,
    daysFromToday,
  };
}

const STATUS_PRIORITY: Record<RiskStatus, number> = {
  at_risk: 0,
  due_soon: 1,
  on_track: 2,
  paid: 3,
};

export function evaluateHouseholdMoney(
  items: MoneyItem[],
  members: FamilyMember[],
  accounts: FamilyAccount[],
  lang: Language,
  todayISO: string = getTodayISO()
): { evaluated: EvaluatedMoneyItem[]; summary: CashflowSummary } {
  const sim = simulateFamilyCashflow(items, accounts, todayISO);

  const evaluated = items
    .map((item) =>
      evaluateSingleItem(
        item,
        sim.itemShortfalls.get(item.id),
        sim.transfers.get(item.id),
        members,
        accounts,
        lang,
        todayISO
      )
    )
    .sort((a, b) => {
      const rankDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (rankDiff !== 0) return rankDiff;
      // Prioritize items with active transfer suggestions first within at_risk
      const aHasTransfer = a.transferSuggestion ? 0 : 1;
      const bHasTransfer = b.transferSuggestion ? 0 : 1;
      if (aHasTransfer !== bHasTransfer) return aHasTransfer - bHasTransfer;
      return a.item.date.localeCompare(b.item.date);
    });

  let moneyIn30d = 0;
  let moneyOut30d = 0;

  for (const ev of evaluated) {
    const { item, status } = ev;
    const delta = diffDaysISO(todayISO, item.date);

    if (item.category === 'Income') {
      if (delta >= 0 && delta <= 30) {
        moneyIn30d += item.amount;
      }
    } else if (item.category === 'Due' && !item.isPaid) {
      if (delta <= 30 && (delta >= 0 || item.failed || status === 'at_risk')) {
        moneyOut30d += item.amount;
      }
    } else if (item.category === 'Insurance' && !item.isPaid) {
      const premiumAmount = item.premium ?? item.amount;
      const expiryDelta = item.expiry ? diffDaysISO(todayISO, item.expiry) : delta;
      const inNext30 =
        (delta >= 0 && delta <= 30) || (expiryDelta >= 0 && expiryDelta <= 30);
      const inGrace = status === 'at_risk' && ev.riskDetail?.type === 'grace';
      if (inNext30 || inGrace) {
        moneyOut30d += premiumAmount;
      }
    }
  }

  const totalBalance = accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const gap30d = moneyIn30d - moneyOut30d;

  let assetsTotal = 0;
  let investmentsTotal = 0;
  let liabilitiesTotal = 0;
  let hasNetWorthItems = false;

  for (const item of items) {
    if (item.category === 'Asset') {
      hasNetWorthItems = true;
      assetsTotal += item.amount;
    } else if (item.category === 'Investment') {
      hasNetWorthItems = true;
      investmentsTotal += item.currentValue ?? item.amount;
    } else if (item.category === 'Liability') {
      hasNetWorthItems = true;
      liabilitiesTotal += item.outstanding ?? item.amount;
    }
  }

  const netWorth = assetsTotal + investmentsTotal - liabilitiesTotal;

  const atRiskItems = evaluated.filter((e) => e.status === 'at_risk');
  const atRiskCount = atRiskItems.length;
  const dueSoonCount = evaluated.filter((e) => e.status === 'due_soon').length;

  let heroDeadlineDate: string | null = null;
  if (atRiskCount > 0) {
    const upcomingAtRiskDates = atRiskItems
      .map((e) =>
        e.transferSuggestion
          ? e.transferSuggestion.byDate
          : e.item.category === 'Insurance' && e.item.expiry
          ? e.item.expiry
          : e.item.date
      )
      .filter((d) => diffDaysISO(todayISO, d) > 0)
      .sort((a, b) => a.localeCompare(b));
    heroDeadlineDate =
      upcomingAtRiskDates.length > 0
        ? upcomingAtRiskDates[upcomingAtRiskDates.length - 1]
        : todayISO;
  }

  return {
    evaluated,
    summary: {
      totalBalance,
      moneyIn30d,
      moneyOut30d,
      gap30d,
      lowestBalance30d: sim.aggregateLowestBalance,
      lowestBalanceDate30d: sim.aggregateLowestDate,
      worstAccountId: sim.worstAccountId,
      worstAccountBalance30d: sim.worstAccountBalance,
      worstAccountDate30d: sim.worstAccountDate,
      tightestAccountId: sim.worstAccountId,
      tightestAccountBalance30d: sim.worstAccountBalance,
      tightestAccountDate30d: sim.worstAccountDate,
      tightestAccountNext7dDues: sim.worstAccountNext7dDues,
      allAccountsNonNegative30d: sim.allAccountsNonNegative30d,
      heroDeadlineDate,
      accountSummaries: sim.accountSummaries,
      dailyTimeline: sim.dailyTimeline,
      headlineRescueDay: sim.headlineRescueDay,
      assetsTotal,
      investmentsTotal,
      liabilitiesTotal,
      netWorth,
      hasNetWorthItems,
      atRiskCount,
      dueSoonCount,
    },
  };
}

export function matchesUnifiedFilter(
  ev: EvaluatedMoneyItem,
  filter: FilterKey
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'at_risk':
      return ev.status === 'at_risk';
    case 'dues':
      return ev.item.category === 'Due';
    case 'income':
      return ev.item.category === 'Income';
    case 'investments':
      return ev.item.category === 'Investment';
    case 'assets_loans':
      return ev.item.category === 'Asset' || ev.item.category === 'Liability';
    case 'insurance':
      return ev.item.category === 'Insurance';
  }
}

export function memberInvolvesItem(
  memberId: string,
  item: MoneyItem,
  accounts: FamilyAccount[]
): boolean {
  if (item.ownerMemberId === memberId) return true;
  if (!item.accountId) return false;
  const acc = accounts.find((a) => a.id === item.accountId);
  return acc ? acc.holderId === memberId : false;
}

export function formatRelativeDayText(
  daysFromToday: number,
  lang: Language
): string {
  const s = STRINGS[lang];
  if (daysFromToday === 0) return s.today;
  if (daysFromToday === 1) return s.tomorrow;
  if (daysFromToday === -1) return s.yesterday;
  if (daysFromToday > 1) return s.inDays(daysFromToday);
  return s.daysAgo(Math.abs(daysFromToday));
}
