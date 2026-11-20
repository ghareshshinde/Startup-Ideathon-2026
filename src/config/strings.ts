import type {
  AppTab,
  FamilyAccount,
  FamilyMember,
  FilterKey,
  Frequency,
  InboxMessage,
  IncomeStatus,
  Language,
  MemberRelationKey,
  MoneyCategory,
  MoneyItem,
  Owner,
  RiskDetail,
  RiskStatus,
  TransferSuggestion,
} from '../types/money';

export interface AppStrings {
  logoAria: string;
  logoHomeAria: string;
  householdName: string;
  membersCountLabel: (count: number) => string;
  householdButtonAria: string;
  switcherAllFamily: string;
  switcherManageFamily: string;
  switcherMembersHeading: string;
  currencySymbol: string;
  percentSymbol: string;
  metaSeparator: string;
  bulletSeparator: string;
  maskedPrefix: string;
  quoteOpen: string;
  quoteClose: string;
  langEn: string;
  langHi: string;
  langToggleAria: string;
  // Navigation tabs
  tabs: Record<AppTab, string>;
  // Landing page (#/)
  landing: {
    heroHeadline: string;
    heroSubline: string;
    openSaarthiCta: string;
    howItWorksCta: string;
    previewLabel: string;
    previewOpenHint: string;
    storiesAria: string;
    storyOneTitle: string;
    storyOneBody: string;
    storyTwoTitle: string;
    storyTwoBody: string;
    howItWorksHeading: string;
    steps: [
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
    ];
    trustItems: [string, string, string];
    footerAttribution: string;
    eyebrow: string;
    seeHowLink: string;
    mapCaption: string;
    storiesTitle: string;
    costTitle: string;
    costRows: [
      { label: string; detail: string; amount: string },
      { label: string; detail: string; amount: string },
      { label: string; detail: string; amount: string },
    ];
    costTotal: string;
    costTotalLabel: string;
    costSaarthiPrice: string;
    costSaarthiLabel: string;
    costFootnote: string;
    stackTitle: string;
    stackItems: { name: string; role: string }[];
    trustTitle: string;
    trustBodies: [string, string, string];
    closeTitle: string;
  };
  // Member relations
  relations: Record<MemberRelationKey, string>;
  // Hero verdict
  heroNeedsYouBefore: (count: number, weekday: string) => string;
  heroNeedsYouToday: (count: number) => string;
  heroAllCovered: string;
  homeEmptyTitle: string;
  tightestAccountLine: (
    accountLabel: string,
    last4: string,
    formattedAmount: string,
    formattedDate: string
  ) => string;
  heroLowestAccount: (
    accountLabel: string,
    formattedAmount: string,
    formattedDate: string
  ) => string;
  heroLowestHousehold: (formattedAmount: string, formattedDate: string) => string;
  // Active member filter strip on Home
  filteringByMember: (memberName: string, relation: string) => string;
  showAllFamily: string;
  // Do this first
  doThisFirstTitle: string;
  // 30-day strip & Net Worth chip
  next30DaysTitle: string;
  moneyInLabel: string;
  moneyOutLabel: string;
  lowestPointLabel: string;
  allAccountsBalance: (formattedAmount: string) => string;
  editBalancesLink: string;
  netWorthShort: string;
  // Add Document & Inbox
  addDocumentButton: string;
  addDocumentCollapse: string;
  closeSheetAria: string;
  readerSubtitle: string;
  pastePlaceholder: string;
  pasteAria: string;
  inboxTitle: string;
  unreadMessagesHeading: string;
  unreadCountTag: (count: number) => string;
  noUnreadTitle: string;
  noUnreadBody: string;
  readHistoryHeading: string;
  readHistoryItems: (count: number) => string;
  readHistoryEmpty: string;
  readButton: string;
  readingButton: string;
  clearInputButton: string;
  clearAllButton: string;
  emptyInputError: string;
  readGenericError: string;
  retryButton: string;
  // Gmail Integration (read-only)
  connectGmailButton: string;
  readMyGmailButton: string;
  resumeGmailButton: string;
  connectingGmailButton: string;
  disconnectGmailLink: string;
  refreshGmailButton: string;
  gmailSectionTitle: string;
  gmailSectionSubtitle: string;
  gmailConnectedAs: (email: string) => string;
  gmailSearchingLabel: string;
  gmailProgressReading: (
    total: number,
    moneyEmails: number,
    itemsFound: number,
    skipped: number
  ) => string;
  gmailProgressDone: (
    total: number,
    moneyEmails: number,
    itemsFound: number,
    skipped: number
  ) => string;
  gmailProgressNone: string;
  gmailPausedQuota: (seconds: number) => string;
  gmailPausedVoice: string;
  gmailReadyToReadHint: string;
  gmailSkippedNotMoney: (count: number) => string;
  gmailApiChip: string;
  fromGmailTag: (sender: string, formattedDate: string) => string;
  whoIsThisFor: string;
  gmailErrorGeneric: string;
  gmailErrorPopupClosed: string;
  // Privacy Receipt
  privacyNoPii: string;
  privacyMaskedSummary: (count: number) => string;
  privacyMaskedCompact: (count: number) => string;
  privacyShowMasked: string;
  privacyHideMasked: string;
  privacySentHeader: string;
  privacyFields: {
    pan: string;
    card: string;
    aadhaar: string;
    phone: string;
    email: string;
    longNumber: string;
  };
  // Family tab & FamilyMap
  familyTitle: string;
  familyMapTitle: string;
  familyMapAria: string;
  familyMapHint: string;
  familyMapPinHint: string;
  familyMapEmpty: string;
  familyMapFitButton: string;
  familyMapClearFocus: string;
  familyMapFilterAll: string;
  familyMapFilterAtRisk: string;
  showOnMapButton: string;
  openFamilyMapLink: string;
  prepareMessageAction: string;
  seeItOnMapAction: string;
  copyMessageButton: string;
  copiedMessageLabel: string;
  whyAtRiskLabel: string;
  suggestedMoveLabel: string;
  buildPreparedMessage: (title: string, amountStr: string, actionLine: string) => string;
  familyMapMore: (count: number) => string;
  familyMapLegend: {
    income: string;
    due: string;
    atRisk: string;
    dueSoon: string;
    suggestedMove: string;
    person: string;
    account: string;
    item: string;
  };
  familyMapRescueLabel: (
    formattedAmount: string,
    shortDayLabel: string,
    isToday: boolean
  ) => string;
  familyMapRescueCaption: (
    fromAccountLabel: string,
    toAccountLabel: string,
    formattedAmount: string,
    shortDayLabel: string,
    isToday: boolean
  ) => string;
  familyMapTooltip: {
    paidFrom: string;
    creditedTo: string;
    dueDate: string;
    balance: string;
    lowest30d: string;
    status: string;
    unassigned: string;
    rescued: string;
    short30d: string;
    covered30d: string;
    covers30dPct: (pct: number) => string;
    itemsCount: (n: number) => string;
    accountsCount: (n: number) => string;
  };
  familyMapScrubber: {
    ariaLabel: string;
    playAria: string;
    pauseAria: string;
    todayLabel: string;
    plus30Label: string;
    dayOffsetTag: (days: number, formattedDate: string) => string;
    rescueDayTag: (
      fromLabel: string,
      toLabel: string,
      formattedAmount: string
    ) => string;
    shortDayTag: (accountLabel: string, formattedAmount: string) => string;
    calmDayTag: (formattedDate: string) => string;
  };
  familyMapAccountShortCaption: (
    accountLabel: string,
    shortAmount: string,
    weekday: string
  ) => string;
  familyMapAccountOkCaption: (
    accountLabel: string,
    lowestAmount: string
  ) => string;
  familyMapMemberCaption: (
    memberName: string,
    itemCount: number,
    totalAmount: string
  ) => string;
  familyMapItemCaption: (
    title: string,
    amount: string,
    dateStr: string,
    statusLabel: string
  ) => string;
  memberAccountsHeading: string;
  memberNoAccounts: string;
  memberItemsHeading: string;
  memberNoItems: string;
  viewMemberOnHome: (name: string) => string;
  editAccountBalanceAria: (accountLabel: string) => string;
  // Account picker on unmatched cards
  whichAccountPays: string;
  whichAccountReceives: string;
  cardFromAccount: (itemLabel: string, accountLabel: string) => string;
  cardToAccount: (itemLabel: string, accountLabel: string) => string;
  possessiveTitle: (ownerShort: string, itemShort: string) => string;
  accountDisplayName: (holderShort: string, bank: string) => string;
  // Filter Bar (Unified 7-item list)
  filters: Record<FilterKey, string>;
  // Feed & Cards
  itemsHeading: string;
  itemsCount: (count: number) => string;
  emptyFilterTitle: string;
  emptyFilterBody: string;
  emptyAllTitle: string;
  emptyAllBody: string;
  markPaid: string;
  markUnpaid: string;
  deleteItem: string;
  showDetails: string;
  hideDetails: string;
  sourceQuotesTitle: string;
  amountQuoteLabel: string;
  dateQuoteLabel: string;
  confidenceLabel: string;
  autoDebitYes: string;
  autoDebitNo: string;
  bouncedLabel: string;
  currentValueLabel: string;
  outstandingLabel: string;
  interestRateLabel: string;
  emiLabel: string;
  coverLabel: string;
  premiumLabel: string;
  expiryLabel: string;
  incomeStatusLabel: string;
  // Enum labels
  categories: Record<MoneyCategory, string>;
  frequencies: Record<Frequency, string>;
  owners: Record<Owner, string>;
  incomeStatuses: Record<IncomeStatus, string>;
  statuses: Record<RiskStatus, string>;
  // Ask Saarthi (P5a)
  askTitle: string;
  askSubtitle: string;
  askPlaceholder: string;
  askSendAria: string;
  askThinking: string;
  askSuggestions: [string, string, string];
  askTraceAgent: (agentName: string) => string;
  askTraceTools: (tools: string[]) => string;
  askGoogleSearchChip: string;
  askSourcesLabel: string;
  askVoiceOriginTag: string;
  askUnverifiedFallback: string;
  askErrorGeneric: string;
  askEmptyHint: string;
  askClearChat: string;
  // Voice with Gemini Live API (P5b + Fix 4)
  voiceFabAria: string;
  voiceTapOrbAria: string;
  voiceChipLabel: string;
  voiceFallbackChipLabel: string;
  voiceTransportLabels: {
    ephemeral: string;
    ws_bridge: string;
    browser_fallback: string;
  };
  playBriefingButton: string;
  voiceStates: {
    idle: string;
    connecting: string;
    listening: string;
    thinking: string;
    speaking: string;
    muted: string;
    unavailable: string;
  };
  voiceControls: {
    mute: string;
    unmute: string;
    close: string;
    resume: string;
    stop: string;
  };
  voiceMicErrors: {
    denied: string;
    frame_blocked: string;
    not_found: string;
    in_use: string;
  };
  voiceOpenNewTabButton: string;
  voiceMicDeniedBody: string;
  voiceMicDeniedAction: string;
  voiceListeningHint: string;
  voiceBriefingHint: string;
  voiceMinimizedLabel: string;
  voiceErrorGeneric: string;
  voiceLangShortEn: string;
  voiceLangShortHi: string;
  voiceSpeakerYou: string;
  voiceSpeakerSaarthi: string;
  voicePrivacyChip: string;
  voiceConnectTimeout: string;
  voiceQuotaLimitError: string;
  voiceTryAgainButton: string;
  voiceInterruptedTag: string;
  // Relative date helpers
  today: string;
  tomorrow: string;
  yesterday: string;
  inDays: (n: number) => string;
  daysAgo: (n: number) => string;
  // Initial household entries copy
  initialEntries: {
    hdfcShort: string;
    hdfcName: string;
    hdfcExpEn: string;
    hdfcExpHi: string;
    salaryShort: string;
    salaryName: string;
    salaryExpEn: string;
    salaryExpHi: string;
    bajajShort: string;
    bajajName: string;
    bajajExpEn: string;
    bajajExpHi: string;
    rohanLoanShort: string;
    rohanLoanName: string;
    rohanLoanExpEn: string;
    rohanLoanExpHi: string;
    papaLicShort: string;
    papaLicName: string;
    papaLicExpEn: string;
    papaLicExpHi: string;
    papaPensionShort: string;
    papaPensionName: string;
    papaPensionExpEn: string;
    papaPensionExpHi: string;
    papaSipShort: string;
    papaSipName: string;
    papaSipExpEn: string;
    papaSipExpHi: string;
    priyaPpfShort: string;
    priyaPpfName: string;
    priyaPpfExpEn: string;
    priyaPpfExpHi: string;
    mummyFdShort: string;
    mummyFdName: string;
    mummyFdExpEn: string;
    mummyFdExpHi: string;
  };
  // Risk detail formatters
  formatRiskDetail: (detail: RiskDetail) => string;
  // Deterministic action line builder (supports cross-account transfers)
  formatActionLine: (
    item: MoneyItem,
    status: RiskStatus,
    riskDetail: RiskDetail | null,
    transfer: TransferSuggestion | null,
    fromAccountLabel: string | null,
    toAccountLabel: string | null,
    shortDayLabel: string,
    shortDateLabel: string,
    isTodayDeadline: boolean
  ) => string;
}

export function formatINR(amount: number, showSign = false): string {
  const safeVal = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safeVal).toLocaleString('en-IN');
  if (safeVal < 0) return `−₹${absFormatted}`;
  if (showSign && safeVal > 0) return `+₹${absFormatted}`;
  return `₹${absFormatted}`;
}

export function formatShortDate(isoDate: string, lang: Language): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function formatWeekdayShort(isoDate: string, lang: Language): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return d.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export function getAccountLabel(
  account: FamilyAccount,
  members: FamilyMember[],
  lang: Language
): string {
  const holder = members.find((m) => m.id === account.holderId);
  const holderShort = holder
    ? lang === 'hi'
      ? holder.shortLabelHi
      : holder.shortLabelEn
    : account.bank;
  return STRINGS[lang].accountDisplayName(holderShort, account.bank);
}

function shortenProvider(provider: string, maxWords = 2): string {
  const cleaned = provider.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Bank';
  const words = cleaned.split(' ');
  return words.slice(0, maxWords).join(' ');
}

function clampWords(line: string, maxWords = 8): string {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ');
}

function shiftISO(baseISO: string, deltaDays: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export const INITIAL_UNREAD_MESSAGES: InboxMessage[] = [
  {
    id: 'msg-sbi-card',
    senderKind: 'card',
    senderEn: 'SBI Card',
    senderHi: 'एसबीआई कार्ड',
    previewEn: 'आपके SBI क्रेडिट कार्ड का ₹14,200 बिल 5 दिन में देय है। ऑटो-डेबिट चालू नहीं है...',
    previewHi: 'आपके SBI क्रेडिट कार्ड का ₹14,200 बिल 5 दिन में देय है। ऑटो-डेबिट चालू नहीं है...',
    timeEn: '24m',
    timeHi: '24 मि',
    buildText: (todayISO) => {
      const dueDate = shiftISO(todayISO, 5);
      return `प्रिय ग्राहक Aarav, आपके SBI क्रेडिट कार्ड 4532-8910-2234-6789 का ₹14,200 बिल ${dueDate} तक देय है। ऑटो-डेबिट चालू नहीं है। भुगतान HDFC खाता XXXX4821 से करें। मोबाइल +91 98112 77890।`;
    },
  },
  {
    id: 'msg-cams-mf',
    senderKind: 'fund',
    senderEn: 'CAMS Statement',
    senderHi: 'CAMS स्टेटमेंट',
    previewEn: 'Priya: Parag Parikh Flexi Cap Rs 4,85,000, monthly SIP Rs 15,000 via Axis...',
    previewHi: 'प्रिया: पराग पारिख फ्लेक्सी कैप ₹4,85,000, मासिक SIP ₹15,000 एक्सिस बैंक से...',
    timeEn: '2h',
    timeHi: '2 घं',
    buildText: (todayISO) => {
      const stmtDate = shiftISO(todayISO, 0);
      return `CAMS Consolidated Statement (${stmtDate}) for Priya Sharma (PAN BKPPS4821M / Aadhaar 4321 8765 9012): Parag Parikh Flexi Cap Fund current value Rs 4,85,000, monthly SIP Rs 15,000 debited from Axis Bank A/c 914010023487702. Also HDFC Home Loan (Aarav) A/c 50100234894821 outstanding Rs 36,40,000 at 8.75% interest, EMI Rs 42,350.`;
    },
  },
  {
    id: 'msg-star-health',
    senderKind: 'insurance',
    senderEn: 'Star Health',
    senderHi: 'स्टार हेल्थ',
    previewEn: 'Sunita Family Optima Policy cover Rs 15,00,000 expires in 11 days...',
    previewHi: 'सुनीता फैमिली ऑप्टिमा पॉलिसी ₹15,00,000 कवर 11 दिन में समाप्त...',
    timeEn: '5h',
    timeHi: '5 घं',
    buildText: (todayISO) => {
      const expiryDate = shiftISO(todayISO, 11);
      return `Star Health Family Optima Policy 11223344556677 for Sunita (Mother) cover Rs 15,00,000 expires on ${expiryDate}. Annual renewal premium Rs 24,800 via ICICI Bank A/c 0004015583310. Write to claims@starhealth.in or call 9876543210.`;
    },
  },
  {
    id: 'msg-bescom-bill',
    senderKind: 'bank',
    senderEn: 'Electricity Board',
    senderHi: 'बिजली विभाग',
    previewEn: 'Monthly electricity bill Rs 4,620 due in 6 days. Pay before due date...',
    previewHi: 'मासिक बिजली बिल ₹4,620 6 दिनों में देय है। अंतिम तिथि से पहले भुगतान करें...',
    timeEn: '1d',
    timeHi: '1 दि',
    buildText: (todayISO) => {
      const dueDate = shiftISO(todayISO, 6);
      return `Electricity Bill Notice for Rajesh Sharma (Consumer 998877665544): Amount Rs 4,620 due on ${dueDate}. Manual payment required before due date to avoid late fee. Helpline +91 98204 51234.`;
    },
  },
];

export const UNIFIED_FILTERS: FilterKey[] = [
  'all',
  'at_risk',
  'dues',
  'income',
  'investments',
  'assets_loans',
  'insurance',
];

export const STRINGS: Record<Language, AppStrings> = {
  en: {
    logoAria: 'saarthi',
    logoHomeAria: 'Go to Saarthi landing page',
    householdName: 'Sharma family',
    membersCountLabel: (count) => `${count}`,
    householdButtonAria: 'Open Sharma family switcher',
    switcherAllFamily: 'All Sharma family',
    switcherManageFamily: 'Manage family & map',
    switcherMembersHeading: 'Filter Home by member',
    currencySymbol: '₹',
    percentSymbol: '%',
    metaSeparator: '·',
    bulletSeparator: '·',
    maskedPrefix: '••',
    quoteOpen: '“',
    quoteClose: '”',
    langEn: 'EN',
    langHi: 'हिंदी',
    langToggleAria: 'Switch language between English and Hindi',
    tabs: {
      home: 'Home',
      family: 'Family',
      inbox: 'Inbox',
      ask: 'Ask',
    },
    landing: {
      heroHeadline: 'No missed dues. No money lost.',
      heroSubline:
        "Saarthi reads your family's bills, loans and income, and tells you which account will fall short, days before it does.",
      openSaarthiCta: 'Get started',
      howItWorksCta: 'How it works',
      previewLabel: 'Live household verdict',
      previewOpenHint: 'Open full view',
      storiesAria: 'Why families miss payments',
      storyOneTitle: 'An insurance premium was missed. The cheque came back.',
      storyOneBody: 'Money was in the other account.',
      storyTwoTitle: 'Your Google Cloud bill: card declined, site went down.',
      storyTwoBody: 'Money was in the other account.',
      howItWorksHeading: 'How it works',
      steps: [
        {
          title: 'Read',
          body: 'Gemini reads bills, statements and messages',
        },
        {
          title: 'Forecast',
          body: 'Code checks every family account day by day',
        },
        {
          title: 'Prepare',
          body: 'One action and a message ready to send; you decide',
        },
      ],
      trustItems: [
        'Account numbers masked before AI',
        'Numbers decided by code, not AI',
        'Saarthi never moves money',
      ],
      footerAttribution: 'Built with Gemini on Google AI Studio',
      eyebrow: 'AI money brain for Indian families',
      seeHowLink: 'See how it works',
      mapCaption: 'Every kind of family money, one brain',
      storiesTitle: 'It happens when money sits in the wrong account.',
      costTitle: 'A year of missed payments costs 12x Saarthi.',
      costRows: [
        { label: 'Cheque or auto-debit return', detail: 'Bank charge + GST', amount: '₹590' },
        { label: 'Missed home loan EMI', detail: 'Bank + lender charge + penal interest', amount: '₹1,458' },
        { label: 'Credit card bill paid late', detail: 'Late fee + 3.75% a month interest + GST', amount: '₹3,968' },
      ],
      costTotal: '₹12,032',
      costTotalLabel: 'lost in a year if this happens twice',
      costSaarthiPrice: '₹999',
      costSaarthiLabel: 'Saarthi, for the whole family, a year',
      costFootnote: 'Typical bank and lender charges incl. 18% GST; they vary by bank.',
      stackTitle: 'Built on Google AI',
      stackItems: [
        { name: 'Gemini', role: 'Reads bills, mail and statements' },
        { name: 'Agent Development Kit', role: 'Answers from your own numbers' },
        { name: 'Google Search grounding', role: 'Checks bank and RBI rules' },
        { name: 'Gemini Live API', role: 'Talk in Hindi or English' },
        { name: 'Gmail API', role: 'Read-only money mail' },
        { name: 'Google AI Studio', role: 'Where Saarthi was built' },
      ],
      trustTitle: 'Built so a family can trust it.',
      trustBodies: [
        'PAN, Aadhaar, card and account numbers are hidden before any AI reads a word.',
        'Every rupee you see is calculated by code. AI only explains it.',
        'Saarthi prepares the move and the message. You decide and act.',
      ],
      closeTitle: "See your family's next 30 days.",
    },
    relations: {
      you: 'You',
      spouse: 'Spouse',
      papa: 'Father',
      mummy: 'Mother',
      son_student: 'Son, student',
    },
    heroNeedsYouBefore: (count, weekday) =>
      count === 1
        ? `1 thing needs you before ${weekday}`
        : `${count} things need you before ${weekday}`,
    heroNeedsYouToday: (count) =>
      count === 1 ? '1 thing needs you today' : `${count} things need you today`,
    heroAllCovered: 'All covered for 30 days',
    homeEmptyTitle: 'Add your first bill or statement to see your next 30 days',
    tightestAccountLine: (accountLabel, last4, formattedAmount, formattedDate) =>
      `${accountLabel} ••${last4}: ${formattedAmount} on ${formattedDate}`,
    heroLowestAccount: (accountLabel, formattedAmount, formattedDate) =>
      `Lowest balance ${formattedAmount} in ${accountLabel} on ${formattedDate}`,
    heroLowestHousehold: (formattedAmount, formattedDate) =>
      `Lowest balance ${formattedAmount} on ${formattedDate}`,
    filteringByMember: (memberName, relation) =>
      `Showing ${memberName} (${relation})`,
    showAllFamily: 'Show all family',
    doThisFirstTitle: 'Do this first',
    next30DaysTitle: 'Next 30 days',
    moneyInLabel: 'Coming in (30 days)',
    moneyOutLabel: 'Going out (30 days)',
    lowestPointLabel: 'Tightest account',
    allAccountsBalance: (formattedAmount) => `4 accounts · ${formattedAmount}`,
    editBalancesLink: 'Edit balances',
    netWorthShort: 'Net worth',
    addDocumentButton: 'Add document',
    addDocumentCollapse: 'Close',
    closeSheetAria: 'Close add document sheet',
    readerSubtitle: 'Paste any SMS, email, statement, or notice in English or Hindi.',
    pastePlaceholder:
      'Paste any bank SMS, EMI alert, salary email, insurance notice, or statement...',
    pasteAria: 'Paste household financial text to read',
    inboxTitle: 'Inbox',
    unreadMessagesHeading: 'Unread money messages',
    unreadCountTag: (count) => `${count} unread`,
    noUnreadTitle: 'All messages read',
    noUnreadBody: 'Use Add document anytime to paste a new SMS, email, or notice.',
    readHistoryHeading: 'Read',
    readHistoryItems: (count) => `${count} ${count === 1 ? 'item' : 'items'} extracted`,
    readHistoryEmpty: 'Messages you read will appear here with their privacy receipts.',
    readButton: 'Read',
    readingButton: 'Reading...',
    clearInputButton: 'Clear',
    clearAllButton: 'Clear all',
    emptyInputError: 'Paste a message before tapping Read.',
    readGenericError: 'Could not read this document right now. Please retry.',
    retryButton: 'Retry',
    connectGmailButton: 'Connect Gmail',
    readMyGmailButton: 'Read my Gmail',
    resumeGmailButton: 'Resume',
    connectingGmailButton: 'Connecting...',
    disconnectGmailLink: 'Disconnect Gmail',
    refreshGmailButton: 'Read my Gmail',
    gmailSectionTitle: 'Gmail',
    gmailSectionSubtitle:
      'Read-only scan of the last 6 months (up to 50 emails). Filtered locally before reading; email bodies are never stored.',
    gmailConnectedAs: (email) => `Connected · ${email}`,
    gmailSearchingLabel: 'Checking last 6 months of Gmail...',
    gmailProgressReading: (total, moneyEmails, itemsFound, skipped) =>
      `Read ${total} emails: ${moneyEmails} money emails, ${itemsFound} items found, ${skipped} skipped`,
    gmailProgressDone: (total, moneyEmails, itemsFound, skipped) =>
      `Read ${total} emails: ${moneyEmails} money emails, ${itemsFound} items found, ${skipped} skipped`,
    gmailProgressNone: 'No money emails found in the last 6 months.',
    gmailPausedQuota: (seconds) =>
      seconds > 0
        ? `Paused, Gemini limit reached. Resume in ${seconds}s`
        : 'Paused, Gemini limit reached. Tap Resume to continue',
    gmailPausedVoice: 'Paused while voice is open',
    gmailReadyToReadHint: 'Connected. Tap Read my Gmail when ready.',
    gmailSkippedNotMoney: (count) => `${count} skipped, not money mail`,
    gmailApiChip: 'Gmail API',
    fromGmailTag: (sender, formattedDate) =>
      `From Gmail · ${sender} · ${formattedDate}`,
    whoIsThisFor: 'Who is this for?',
    gmailErrorGeneric: 'Could not connect to Gmail right now. Please try again.',
    gmailErrorPopupClosed: 'Google sign-in was closed before completing.',
    privacyNoPii: 'Checked locally · No sensitive IDs found',
    privacyMaskedSummary: (count) =>
      `Masked ${count} sensitive ${count === 1 ? 'field' : 'fields'} locally before reading`,
    privacyMaskedCompact: (count) =>
      count > 0 ? `${count} masked` : 'No IDs found',
    privacyShowMasked: 'Inspect masked text',
    privacyHideMasked: 'Hide masked text',
    privacySentHeader: 'Exact text sent to Gemini',
    privacyFields: {
      pan: 'PAN',
      card: 'Card',
      aadhaar: 'Aadhaar',
      phone: 'Phone',
      email: 'Email',
      longNumber: '9+ digit ID',
    },
    familyTitle: 'Sharma family',
    familyMapTitle: 'Household money map',
    familyMapAria: 'Interactive family money network connecting members, accounts, and cashflow items',
    familyMapHint: 'Hover or tap any neuron to trace its cashflow path · scrub below to replay 30 days',
    familyMapPinHint: 'Drag gently to inspect · zoom in for item labels',
    familyMapEmpty: 'No active household money flows to map yet.',
    familyMapFitButton: 'Fit to view',
    familyMapClearFocus: 'Clear',
    familyMapFilterAll: 'All',
    familyMapFilterAtRisk: 'At risk only',
    showOnMapButton: 'Show on map',
    openFamilyMapLink: 'Open family map',
    prepareMessageAction: 'Prepare message',
    seeItOnMapAction: 'See it on the map',
    copyMessageButton: 'Copy',
    copiedMessageLabel: 'Copied',
    whyAtRiskLabel: 'Why it is at risk',
    suggestedMoveLabel: 'Suggested move',
    buildPreparedMessage: (title, amountStr, actionLine) =>
      `Quick reminder for ${title} (${amountStr}): ${actionLine}.`,
    familyMapMore: (count) => `+${count} more`,
    familyMapLegend: {
      income: 'Income',
      due: 'Due',
      atRisk: 'At risk',
      dueSoon: 'Due in 7d',
      suggestedMove: 'Rescue signal',
      person: 'Person',
      account: 'Account (ring = 30-day cover)',
      item: 'Money item',
    },
    familyMapRescueLabel: (formattedAmount, shortDayLabel, isToday) =>
      isToday
        ? `Move ${formattedAmount} today`
        : `Move ${formattedAmount} by ${shortDayLabel}`,
    familyMapRescueCaption: (
      fromAccountLabel,
      toAccountLabel,
      formattedAmount,
      shortDayLabel,
      isToday
    ) =>
      isToday
        ? `Rescue signal: ${formattedAmount} from ${fromAccountLabel} to ${toAccountLabel} today`
        : `Rescue signal: ${formattedAmount} from ${fromAccountLabel} to ${toAccountLabel} by ${shortDayLabel}`,
    familyMapTooltip: {
      paidFrom: 'Paid from',
      creditedTo: 'Credited to',
      dueDate: 'Due date',
      balance: 'Balance',
      lowest30d: '30-day low',
      status: 'Status',
      unassigned: 'Unassigned',
      rescued: 'Settled by rescue',
      short30d: 'Short in 30 days',
      covered30d: 'Covered for 30 days',
      covers30dPct: (pct) => `Covers ${pct}% of 30d dues`,
      itemsCount: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
      accountsCount: (n) => `${n} ${n === 1 ? 'account' : 'accounts'}`,
    },
    familyMapScrubber: {
      ariaLabel: '30-day forecast timeline scrubber',
      playAria: 'Play 30-day forecast',
      pauseAria: 'Pause 30-day forecast',
      todayLabel: 'Today',
      plus30Label: '+30 days',
      dayOffsetTag: (days, formattedDate) =>
        days === 0 ? `Today · ${formattedDate}` : `+${days}d · ${formattedDate}`,
      rescueDayTag: (fromLabel, toLabel, formattedAmount) =>
        `Rescue: ${formattedAmount} ${fromLabel} → ${toLabel}`,
      shortDayTag: (accountLabel, formattedAmount) =>
        `${accountLabel} short ${formattedAmount}`,
      calmDayTag: (formattedDate) => `Forecast · ${formattedDate}`,
    },
    familyMapAccountShortCaption: (accountLabel, shortAmount, weekday) =>
      `${accountLabel}: short ${shortAmount} on ${weekday}`,
    familyMapAccountOkCaption: (accountLabel, lowestAmount) =>
      `${accountLabel}: covered · lowest ${lowestAmount}`,
    familyMapMemberCaption: (memberName, itemCount, totalAmount) =>
      `${memberName}: ${itemCount} ${itemCount === 1 ? 'item' : 'items'} · ${totalAmount}`,
    familyMapItemCaption: (title, amount, dateStr, statusLabel) =>
      `${title}: ${amount} on ${dateStr} · ${statusLabel}`,
    memberAccountsHeading: 'Accounts',
    memberNoAccounts: 'No linked bank account',
    memberItemsHeading: 'Owns or pays',
    memberNoItems: 'No upcoming items',
    viewMemberOnHome: (name) => `Filter Home to ${name}`,
    editAccountBalanceAria: (accountLabel) => `Edit balance for ${accountLabel}`,
    whichAccountPays: 'Which account pays?',
    whichAccountReceives: 'Which account receives?',
    cardFromAccount: (itemLabel, accountLabel) =>
      `${itemLabel} · from ${accountLabel}`,
    cardToAccount: (itemLabel, accountLabel) => `${itemLabel} · to ${accountLabel}`,
    possessiveTitle: (ownerShort, itemShort) => `${ownerShort}'s ${itemShort}`,
    accountDisplayName: (holderShort, bank) => `${holderShort}'s ${bank}`,
    filters: {
      all: 'All',
      at_risk: 'At risk',
      dues: 'Dues',
      income: 'Income',
      investments: 'Investments',
      assets_loans: 'Assets & Loans',
      insurance: 'Insurance',
    },
    itemsHeading: 'All items',
    itemsCount: (count) => `${count} ${count === 1 ? 'item' : 'items'}`,
    emptyFilterTitle: 'No items in this view',
    emptyFilterBody: 'Switch filters or add a money message to update your picture.',
    emptyAllTitle: 'No money items yet',
    emptyAllBody: 'Tap Add document to read an SMS, email, statement, or notice.',
    markPaid: 'Mark paid',
    markUnpaid: 'Undo paid',
    deleteItem: 'Delete',
    showDetails: 'Source & details',
    hideDetails: 'Hide details',
    sourceQuotesTitle: 'Exact source quotes',
    amountQuoteLabel: 'Amount quote',
    dateQuoteLabel: 'Date quote',
    confidenceLabel: 'Extraction confidence',
    autoDebitYes: 'Auto-debit on',
    autoDebitNo: 'Manual payment',
    bouncedLabel: 'Missed',
    currentValueLabel: 'Current value',
    outstandingLabel: 'Outstanding',
    interestRateLabel: 'Interest rate',
    emiLabel: 'Monthly EMI',
    coverLabel: 'Cover',
    premiumLabel: 'Premium',
    expiryLabel: 'Policy expiry',
    incomeStatusLabel: 'Credit status',
    categories: {
      Income: 'Income',
      Due: 'Due',
      Investment: 'Investment',
      Asset: 'Asset',
      Liability: 'Liability',
      Insurance: 'Insurance',
    },
    frequencies: {
      once: 'Once',
      monthly: 'Monthly',
      quarterly: 'Quarterly',
      yearly: 'Yearly',
    },
    owners: {
      Self: 'Self',
      Father: 'Father',
      Mother: 'Mother',
      Child: 'Child',
      Spouse: 'Spouse',
    },
    incomeStatuses: {
      credited: 'Credited',
      expected: 'Expected',
    },
    statuses: {
      at_risk: 'At risk',
      due_soon: 'Due soon',
      on_track: 'On track',
      paid: 'Paid',
    },
    askTitle: 'Ask Saarthi',
    askSubtitle: 'Every rupee figure is checked against live Sharma family accounts.',
    askPlaceholder: 'Ask about any due, balance, transfer, or bank rule…',
    askSendAria: 'Send question to Saarthi',
    askThinking: 'Checking family numbers…',
    askSuggestions: [
      'Can Rajesh pay his LIC premium this week?',
      'What needs me before Monday?',
      'क्या इस महीने पैसे कम पड़ेंगे?',
    ],
    askTraceAgent: (agentName) => `Agent: ${agentName}`,
    askTraceTools: (tools) => `Tools: ${tools.join(', ')}`,
    askGoogleSearchChip: 'Google Search',
    askSourcesLabel: 'Source',
    askVoiceOriginTag: 'Voice',
    askUnverifiedFallback: 'Let me check that again',
    askErrorGeneric: 'Could not reach Saarthi right now. Please try again.',
    askEmptyHint: 'Tap a question below or type in English or Hindi.',
    askClearChat: 'Clear chat',
    voiceFabAria: 'Tap to talk to Saarthi',
    voiceTapOrbAria: 'Tap to talk',
    voiceChipLabel: 'Gemini Live',
    voiceFallbackChipLabel: 'Voice (fallback)',
    voiceTransportLabels: {
      ephemeral: 'Direct token',
      ws_bridge: 'Live',
      browser_fallback: 'Browser speech',
    },
    playBriefingButton: 'Play my briefing',
    voiceStates: {
      idle: 'Tap to talk',
      connecting: 'Connecting to Gemini Live',
      listening: 'Listening',
      thinking: 'Thinking',
      speaking: 'Speaking',
      muted: 'Muted',
      unavailable: 'Voice is unavailable right now',
    },
    voiceControls: {
      mute: 'Mute',
      unmute: 'Unmute',
      close: 'Minimise',
      resume: 'Open voice',
      stop: 'End voice',
    },
    voiceMicErrors: {
      denied: 'Allow the mic for this site in the address bar, then tap again',
      frame_blocked: 'Open Saarthi in a new tab to talk',
      not_found: 'No microphone found',
      in_use: 'Another app is using the mic',
    },
    voiceOpenNewTabButton: 'Open in new tab',
    voiceMicDeniedBody: 'You can keep using text Ask anytime.',
    voiceMicDeniedAction: 'Switch to Ask',
    voiceListeningHint: 'Speak in English or Hindi',
    voiceBriefingHint: 'Reading your top 3 family risks',
    voiceMinimizedLabel: 'Saarthi Voice',
    voiceErrorGeneric: 'Voice is unavailable right now',
    voiceLangShortEn: 'EN',
    voiceLangShortHi: 'हि',
    voiceSpeakerYou: 'You',
    voiceSpeakerSaarthi: 'Saarthi',
    voicePrivacyChip: "Only your family's data",
    voiceConnectTimeout: 'Could not connect. Try again',
    voiceQuotaLimitError: 'Gemini voice limit reached, try again in a minute',
    voiceTryAgainButton: 'Try again',
    voiceInterruptedTag: '(interrupted)',
    today: 'Today',
    tomorrow: 'Tomorrow',
    yesterday: 'Yesterday',
    inDays: (n) => `In ${n} ${n === 1 ? 'day' : 'days'}`,
    daysAgo: (n) => `${n} ${n === 1 ? 'day' : 'days'} ago`,
    initialEntries: {
      hdfcShort: 'home loan',
      hdfcName: 'HDFC Home Loan EMI',
      hdfcExpEn: 'Auto-debit home loan EMI scheduled in 3 days.',
      hdfcExpHi: 'होम लोन ईएमआई 3 दिन में ऑटो-डेबिट होगी।',
      salaryShort: 'salary',
      salaryName: 'Monthly Salary Credit',
      salaryExpEn: 'Expected monthly salary credit arriving in 6 days.',
      salaryExpHi: 'मासिक वेतन 6 दिनों में खाते में आएगा।',
      bajajShort: 'Bajaj EMI',
      bajajName: 'Bajaj Finserv EMI',
      bajajExpEn: 'EMI was missed because the balance was too low.',
      bajajExpHi: 'कम बैलेंस के कारण ईएमआई छूट गई।',
      rohanLoanShort: 'student loan',
      rohanLoanName: 'SBI Education Loan EMI',
      rohanLoanExpEn: 'Rohan education loan EMI debits Rajesh SBI in 4 days.',
      rohanLoanExpHi: 'रोहन का शिक्षा लोन EMI 4 दिन में राजेश के SBI से कटेगा।',
      papaLicShort: 'LIC premium',
      papaLicName: 'LIC Jeevan Anand Premium',
      papaLicExpEn: 'LIC renewal premium is within its 30-day grace window.',
      papaLicExpHi: 'LIC प्रीमियम 30 दिन की ग्रेस अवधि के भीतर बकाया है।',
      papaPensionShort: 'pension',
      papaPensionName: 'Monthly Pension Credit',
      papaPensionExpEn: 'Monthly pension credits Rajesh SBI account on the 1st.',
      papaPensionExpHi: 'राजेश की मासिक पेंशन 1 तारीख को SBI खाते में आएगी।',
      papaSipShort: 'SIP',
      papaSipName: 'SBI Mutual Fund SIP',
      papaSipExpEn: 'Monthly ₹5,000 SIP invested from Rajesh SBI account.',
      papaSipExpHi: 'राजेश के SBI खाते से हर महीने ₹5,000 की SIP निवेश होती है।',
      priyaPpfShort: 'Sukanya Samriddhi PPF',
      priyaPpfName: 'Sukanya Samriddhi PPF',
      priyaPpfExpEn: 'Yearly ₹12,500 Sukanya Samriddhi PPF from Priya Axis account.',
      priyaPpfExpHi: 'प्रिया के Axis खाते से वार्षिक ₹12,500 सुकन्या समृद्धि PPF।',
      mummyFdShort: 'ICICI FD',
      mummyFdName: 'ICICI Fixed Deposit',
      mummyFdExpEn: 'Fixed deposit of ₹2,00,000 at ICICI maturing in March.',
      mummyFdExpHi: 'ICICI बैंक में ₹2,00,000 की FD मार्च में मैच्योर होगी।',
    },
    formatRiskDetail: (detail) => {
      switch (detail.type) {
        case 'bounced':
          return 'Missed';
        case 'shortfall':
          return detail.days !== null
            ? `Short ${formatINR(detail.shortAmount)} for ${detail.days} ${
                detail.days === 1 ? 'day' : 'days'
              }`
            : `Short ${formatINR(detail.shortAmount)}`;
        case 'manual_urgent':
          return detail.daysUntil <= 0
            ? 'Manual due today'
            : `Manual pay in ${detail.daysUntil} ${
                detail.daysUntil === 1 ? 'day' : 'days'
              }`;
        case 'due_soon':
          return `Due in ${detail.daysUntil} ${detail.daysUntil === 1 ? 'day' : 'days'}`;
        case 'grace':
          return `Grace ends in ${detail.daysRemaining} ${
            detail.daysRemaining === 1 ? 'day' : 'days'
          }`;
        case 'expiring_soon':
          return `Expires in ${detail.daysUntil} ${
            detail.daysUntil === 1 ? 'day' : 'days'
          }`;
        case 'lapsed':
          return 'Grace period ended';
      }
    },
    formatActionLine: (
      item,
      status,
      riskDetail,
      transfer,
      fromAccountLabel,
      toAccountLabel,
      shortDayLabel,
      shortDateLabel,
      isTodayDeadline
    ) => {
      const prov = shortenProvider(item.provider, 2);
      const amt = formatINR(item.amount);

      if (status === 'paid') {
        return clampWords(`Marked paid, save ${prov} receipt`);
      }

      // Cross-account transfer suggestion when another family account has surplus
      if (transfer && fromAccountLabel && toAccountLabel) {
        const timing = isTodayDeadline ? 'today' : `by ${shortDayLabel}`;
        return `Move ${formatINR(transfer.amount)} from ${fromAccountLabel} to ${toAccountLabel} ${timing}`;
      }

      if (item.category === 'Due') {
        if (riskDetail?.type === 'bounced') {
          return clampWords(`Pay ${amt} to ${prov} today`);
        }
        if (riskDetail?.type === 'shortfall') {
          const target = toAccountLabel ?? prov;
          return clampWords(
            `Move ${formatINR(riskDetail.shortAmount)} to ${target} by ${shortDayLabel}`
          );
        }
        if (riskDetail?.type === 'manual_urgent') {
          return clampWords(`Pay ${amt} to ${prov} by ${shortDayLabel}`);
        }
        if (status === 'due_soon') {
          return clampWords(`Keep ${amt} ready for ${prov}`);
        }
        return clampWords(`Track ${prov} debit on ${shortDateLabel}`);
      }

      if (item.category === 'Insurance') {
        const prem = formatINR(item.premium ?? item.amount);
        if (riskDetail?.type === 'grace') {
          return clampWords(`Pay ${prem} to ${prov} before grace ends`);
        }
        if (riskDetail?.type === 'lapsed') {
          return clampWords(`Contact ${prov} to revive policy now`);
        }
        if (riskDetail?.type === 'expiring_soon') {
          return clampWords(`Renew ${prov} policy by ${shortDateLabel}`);
        }
        return clampWords(`Keep ${prov} policy active till ${shortDateLabel}`);
      }

      if (item.category === 'Income') {
        if (item.incomeStatus === 'credited') {
          return clampWords(`Verify ${amt} credit from ${prov}`);
        }
        return clampWords(`Confirm ${amt} credit on ${shortDateLabel}`);
      }

      if (item.category === 'Investment') {
        return clampWords(`Review ${prov} portfolio this quarter`);
      }

      if (item.category === 'Liability') {
        return clampWords(`Check ${prov} loan balance and rate`);
      }

      return clampWords(`Keep ${prov} asset record updated`);
    },
  },
  hi: {
    logoAria: 'सारथी',
    logoHomeAria: 'सारथी मुख्य पृष्ठ पर जाएं',
    householdName: 'शर्मा परिवार',
    membersCountLabel: (count) => `${count}`,
    householdButtonAria: 'शर्मा परिवार स्विचर खोलें',
    switcherAllFamily: 'पूरा शर्मा परिवार',
    switcherManageFamily: 'परिवार और मैप देखें',
    switcherMembersHeading: 'सदस्य के अनुसार होम फ़िल्टर करें',
    currencySymbol: '₹',
    percentSymbol: '%',
    metaSeparator: '·',
    bulletSeparator: '·',
    maskedPrefix: '••',
    quoteOpen: '“',
    quoteClose: '”',
    langEn: 'EN',
    langHi: 'हिंदी',
    langToggleAria: 'भाषा अंग्रेज़ी और हिंदी के बीच बदलें',
    tabs: {
      home: 'होम',
      family: 'परिवार',
      inbox: 'इनबॉक्स',
      ask: 'पूछें',
    },
    landing: {
      heroHeadline: 'कोई बकाया नहीं छूटेगा। कोई पैसा नहीं डूबेगा।',
      heroSubline:
        'सारथी आपके परिवार के बिल, लोन और आय पढ़ता है और दिन पहले बता देता है कि किस खाते में पैसे कम पड़ेंगे।',
      openSaarthiCta: 'शुरू करें',
      howItWorksCta: 'यह कैसे काम करता है',
      previewLabel: 'लाइव परिवार स्थिति',
      previewOpenHint: 'पूरा विवरण खोलें',
      storiesAria: 'भुगतान क्यों चूकते हैं',
      storyOneTitle: 'बीमा प्रीमियम छूट गया। चेक लौट आया।',
      storyOneBody: 'पैसा दूसरे खाते में पड़ा था।',
      storyTwoTitle: 'आपका Google Cloud बिल: कार्ड अस्वीकार, साइट बंद हो गई।',
      storyTwoBody: 'पैसा दूसरे खाते में पड़ा था।',
      howItWorksHeading: 'यह कैसे काम करता है',
      steps: [
        {
          title: 'पढ़ें',
          body: 'Gemini बिल, स्टेटमेंट और संदेश पढ़ता है',
        },
        {
          title: 'पूर्वानुमान',
          body: 'कोड दिन-प्रतिदिन हर परिवार के खाते की जांच करता है',
        },
        {
          title: 'तैयारी',
          body: 'एक कदम और भेजने के लिए संदेश तैयार; फैसला आपका',
        },
      ],
      trustItems: [
        'AI से पहले खाता नंबर मास्क होते हैं',
        'आंकड़े कोड तय करता है, AI नहीं',
        'सारथी कभी पैसा ट्रांसफर नहीं करता',
      ],
      footerAttribution: 'Built with Gemini on Google AI Studio',
      eyebrow: 'भारतीय परिवारों के लिए AI मनी ब्रेन',
      seeHowLink: 'देखें यह कैसे काम करता है',
      mapCaption: 'परिवार का हर पैसा, एक ब्रेन में',
      storiesTitle: 'ऐसा तब होता है जब पैसा गलत खाते में पड़ा हो।',
      costTitle: 'एक साल की चूकें सारथी से 12 गुना महंगी।',
      costRows: [
        { label: 'चेक या ऑटो-डेबिट रिटर्न', detail: 'बैंक शुल्क + GST', amount: '₹590' },
        { label: 'होम लोन EMI चूकी', detail: 'बैंक + लेंडर शुल्क + दंड ब्याज', amount: '₹1,458' },
        { label: 'क्रेडिट कार्ड बिल देर से', detail: 'लेट फीस + 3.75% मासिक ब्याज + GST', amount: '₹3,968' },
      ],
      costTotal: '₹12,032',
      costTotalLabel: 'साल में दो बार ऐसा हुआ तो नुकसान',
      costSaarthiPrice: '₹999',
      costSaarthiLabel: 'पूरे परिवार के लिए सारथी, एक साल',
      costFootnote: 'सामान्य बैंक और लेंडर शुल्क, 18% GST सहित; बैंक के अनुसार अलग।',
      stackTitle: 'Google AI पर बना',
      stackItems: [
        { name: 'Gemini', role: 'बिल, मेल और स्टेटमेंट पढ़ता है' },
        { name: 'Agent Development Kit', role: 'आपके अपने आंकड़ों से जवाब' },
        { name: 'Google Search grounding', role: 'बैंक और RBI नियम जांचता है' },
        { name: 'Gemini Live API', role: 'हिंदी या अंग्रेज़ी में बात करें' },
        { name: 'Gmail API', role: 'सिर्फ़ पढ़ने के लिए, पैसे वाले मेल' },
        { name: 'Google AI Studio', role: 'जहां सारथी बना' },
      ],
      trustTitle: 'ऐसा बना कि परिवार भरोसा कर सके।',
      trustBodies: [
        'PAN, आधार, कार्ड और खाता नंबर AI के पढ़ने से पहले छिपा दिए जाते हैं।',
        'हर रुपया कोड से गिना जाता है। AI सिर्फ़ समझाता है।',
        'सारथी कदम और संदेश तैयार करता है। फ़ैसला आपका।',
      ],
      closeTitle: 'अपने परिवार के अगले 30 दिन देखें।',
    },
    relations: {
      you: 'आप',
      spouse: 'जीवनसाथी',
      papa: 'पिता',
      mummy: 'माता',
      son_student: 'बेटा, छात्र',
    },
    heroNeedsYouBefore: (count, weekday) =>
      `${weekday} से पहले ${count} काम ज़रूरी हैं`,
    heroNeedsYouToday: (count) => `आज ${count} काम ज़रूरी हैं`,
    heroAllCovered: 'अगले 30 दिन सुरक्षित हैं',
    homeEmptyTitle: 'अपने अगले 30 दिन देखने के लिए पहला बिल या स्टेटमेंट जोड़ें',
    tightestAccountLine: (accountLabel, last4, formattedAmount, formattedDate) =>
      `${accountLabel} ••${last4}: ${formattedDate} को ${formattedAmount}`,
    heroLowestAccount: (accountLabel, formattedAmount, formattedDate) =>
      `${accountLabel} में सबसे कम बैलेंस ${formattedDate} को ${formattedAmount}`,
    heroLowestHousehold: (formattedAmount, formattedDate) =>
      `सबसे कम बैलेंस ${formattedDate} को ${formattedAmount}`,
    filteringByMember: (memberName, relation) =>
      `${memberName} (${relation}) के आइटम`,
    showAllFamily: 'पूरा परिवार देखें',
    doThisFirstTitle: 'सबसे पहले यह करें',
    next30DaysTitle: 'अगले 30 दिन',
    moneyInLabel: 'आने वाला (30 दिन)',
    moneyOutLabel: 'जाने वाला (30 दिन)',
    lowestPointLabel: 'सबसे कड़ा खाता',
    allAccountsBalance: (formattedAmount) => `4 खाते · ${formattedAmount}`,
    editBalancesLink: 'बैलेंस बदलें',
    netWorthShort: 'नेट वर्थ',
    addDocumentButton: 'दस्तावेज़ जोड़ें',
    addDocumentCollapse: 'बंद करें',
    closeSheetAria: 'दस्तावेज़ शीट बंद करें',
    readerSubtitle: 'अंग्रेज़ी या हिंदी में SMS, ईमेल, स्टेटमेंट या नोटिस पेस्ट करें।',
    pastePlaceholder:
      'कोई भी बैंक SMS, ईएमआई अलर्ट, सैलरी ईमेल, बीमा नोटिस या स्टेटमेंट पेस्ट करें...',
    pasteAria: 'पढ़ने के लिए वित्तीय संदेश पेस्ट करें',
    inboxTitle: 'इनबॉक्स',
    unreadMessagesHeading: 'अपठित पैसे के संदेश',
    unreadCountTag: (count) => `${count} अपठित`,
    noUnreadTitle: 'सभी संदेश पढ़े जा चुके हैं',
    noUnreadBody: 'नया SMS, ईमेल या नोटिस जोड़ने के लिए दस्तावेज़ जोड़ें पर टैप करें।',
    readHistoryHeading: 'पढ़े गए',
    readHistoryItems: (count) => `${count} आइटम निकाले गए`,
    readHistoryEmpty: 'पढ़े गए संदेश अपनी प्राइवेसी रसीद के साथ यहां दिखेंगे।',
    readButton: 'पढ़ें',
    readingButton: 'पढ़ रहा है...',
    clearInputButton: 'साफ़ करें',
    clearAllButton: 'सभी हटाएं',
    emptyInputError: 'पढ़ने से पहले कोई संदेश पेस्ट करें।',
    readGenericError: 'दस्तावेज़ अभी पढ़ा नहीं जा सका। कृपया फिर प्रयास करें।',
    retryButton: 'फिर प्रयास करें',
    connectGmailButton: 'Gmail जोड़ें',
    readMyGmailButton: 'मेरा Gmail पढ़ें',
    resumeGmailButton: 'जारी रखें',
    connectingGmailButton: 'जुड़ रहा है...',
    disconnectGmailLink: 'Gmail हटाएं',
    refreshGmailButton: 'मेरा Gmail पढ़ें',
    gmailSectionTitle: 'Gmail',
    gmailSectionSubtitle:
      'पिछले 6 महीनों के अधिकतम 50 ईमेल (केवल पढ़ने की अनुमति)। पढ़ने से पहले स्थानीय फ़िल्टर और मास्क; ईमेल बॉडी कभी सेव नहीं होती।',
    gmailConnectedAs: (email) => `जुड़ा हुआ · ${email}`,
    gmailSearchingLabel: 'पिछले 6 महीनों के Gmail संदेश जांच रहे हैं...',
    gmailProgressReading: (total, moneyEmails, itemsFound, skipped) =>
      `${total} ईमेल पढ़े: ${moneyEmails} पैसे के ईमेल, ${itemsFound} आइटम मिले, ${skipped} छोड़े गए`,
    gmailProgressDone: (total, moneyEmails, itemsFound, skipped) =>
      `${total} ईमेल पढ़े: ${moneyEmails} पैसे के ईमेल, ${itemsFound} आइटम मिले, ${skipped} छोड़े गए`,
    gmailProgressNone: 'पिछले 6 महीनों में कोई पैसे का ईमेल नहीं मिला।',
    gmailPausedQuota: (seconds) =>
      seconds > 0
        ? `रुका हुआ, Gemini सीमा पूरी। ${seconds} सेकंड में जारी रखें`
        : 'रुका हुआ, Gemini सीमा पूरी। जारी रखें पर टैप करें',
    gmailPausedVoice: 'वॉइस खुला होने तक रुका हुआ',
    gmailReadyToReadHint: 'जुड़ा हुआ। तैयार होने पर मेरा Gmail पढ़ें पर टैप करें।',
    gmailSkippedNotMoney: (count) => `${count} छोड़े गए, पैसे के ईमेल नहीं`,
    gmailApiChip: 'Gmail API',
    fromGmailTag: (sender, formattedDate) =>
      `Gmail से · ${sender} · ${formattedDate}`,
    whoIsThisFor: 'यह किसके लिए है?',
    gmailErrorGeneric: 'अभी Gmail से जुड़ नहीं सका। कृपया फिर प्रयास करें।',
    gmailErrorPopupClosed: 'पूरा होने से पहले Google साइन-इन बंद हो गया।',
    privacyNoPii: 'स्थानीय जांच · कोई संवेदनशील नंबर नहीं मिला',
    privacyMaskedSummary: (count) =>
      `पढ़ने से पहले ${count} संवेदनशील विवरण स्थानीय रूप से छिपाए गए`,
    privacyMaskedCompact: (count) =>
      count > 0 ? `${count} छिपाए गए` : 'कोई ID नहीं',
    privacyShowMasked: 'मास्क किया टेक्स्ट देखें',
    privacyHideMasked: 'मास्क टेक्स्ट छिपाएं',
    privacySentHeader: 'Gemini को भेजा गया सटीक टेक्स्ट',
    privacyFields: {
      pan: 'पैन (PAN)',
      card: 'कार्ड',
      aadhaar: 'आधार',
      phone: 'फ़ोन',
      email: 'ईमेल',
      longNumber: '9+ अंक ID',
    },
    familyTitle: 'शर्मा परिवार',
    familyMapTitle: 'परिवार मनी मैप',
    familyMapAria: 'परिवार के सदस्यों, खातों और नकदी प्रवाह का इंटरैक्टिव नेटवर्क मैप',
    familyMapHint: 'नकदी प्रवाह पथ देखने किसी नोड पर होवर या टैप करें · 30 दिन चलाने नीचे स्लाइड करें',
    familyMapPinHint: 'खींचकर देखें · आइटम नाम के लिए ज़ूम करें',
    familyMapEmpty: 'मैप के लिए अभी कोई सक्रिय वित्तीय आइटम नहीं है।',
    familyMapFitButton: 'फ़िट करें',
    familyMapClearFocus: 'साफ़ करें',
    familyMapFilterAll: 'सभी',
    familyMapFilterAtRisk: 'केवल जोखिम',
    showOnMapButton: 'मैप पर देखें',
    openFamilyMapLink: 'परिवार मैप खोलें',
    prepareMessageAction: 'संदेश तैयार करें',
    seeItOnMapAction: 'मैप पर देखें',
    copyMessageButton: 'कॉपी करें',
    copiedMessageLabel: 'कॉपी हो गया',
    whyAtRiskLabel: 'जोखिम क्यों है',
    suggestedMoveLabel: 'सुझाया गया कदम',
    buildPreparedMessage: (title, amountStr, actionLine) =>
      `${title} (${amountStr}) के लिए याद दिलाना: ${actionLine}।`,
    familyMapMore: (count) => `+${count} और`,
    familyMapLegend: {
      income: 'आय',
      due: 'बकाया',
      atRisk: 'जोखिम में',
      dueSoon: '7 दिन में देय',
      suggestedMove: 'बचाव संकेत',
      person: 'व्यक्ति',
      account: 'खाता (घेरा = 30 दिन का कवर)',
      item: 'पैसे की चीज़',
    },
    familyMapRescueLabel: (formattedAmount, shortDayLabel, isToday) =>
      isToday
        ? `आज ${formattedAmount} भेजें`
        : `${shortDayLabel} तक ${formattedAmount} भेजें`,
    familyMapRescueCaption: (
      fromAccountLabel,
      toAccountLabel,
      formattedAmount,
      shortDayLabel,
      isToday
    ) =>
      isToday
        ? `बचाव संकेत: आज ${fromAccountLabel} से ${toAccountLabel} में ${formattedAmount}`
        : `बचाव संकेत: ${shortDayLabel} तक ${fromAccountLabel} से ${toAccountLabel} में ${formattedAmount}`,
    familyMapTooltip: {
      paidFrom: 'भुगतान खाता',
      creditedTo: 'जमा खाता',
      dueDate: 'देय तिथि',
      balance: 'बैलेंस',
      lowest30d: '30 दिन न्यूनतम',
      status: 'स्थिति',
      unassigned: 'चयनित नहीं',
      rescued: 'ट्रांसफर से सुरक्षित',
      short30d: '30 दिन में कमी',
      covered30d: '30 दिन सुरक्षित',
      covers30dPct: (pct) => `30 दिन के ${pct}% देय सुरक्षित`,
      itemsCount: (n) => `${n} आइटम`,
      accountsCount: (n) => `${n} खाते`,
    },
    familyMapScrubber: {
      ariaLabel: '30-दिन पूर्वानुमान टाइमलाइन स्लाइडर',
      playAria: '30-दिन पूर्वानुमान चलाएं',
      pauseAria: '30-दिन पूर्वानुमान रोकें',
      todayLabel: 'आज',
      plus30Label: '+30 दिन',
      dayOffsetTag: (days, formattedDate) =>
        days === 0 ? `आज · ${formattedDate}` : `+${days} दिन · ${formattedDate}`,
      rescueDayTag: (fromLabel, toLabel, formattedAmount) =>
        `बचाव: ${fromLabel} → ${toLabel} (${formattedAmount})`,
      shortDayTag: (accountLabel, formattedAmount) =>
        `${accountLabel} में ${formattedAmount} की कमी`,
      calmDayTag: (formattedDate) => `पूर्वानुमान · ${formattedDate}`,
    },
    familyMapAccountShortCaption: (accountLabel, shortAmount, weekday) =>
      `${accountLabel}: ${weekday} को ${shortAmount} कम`,
    familyMapAccountOkCaption: (accountLabel, lowestAmount) =>
      `${accountLabel}: सुरक्षित · न्यूनतम ${lowestAmount}`,
    familyMapMemberCaption: (memberName, itemCount, totalAmount) =>
      `${memberName}: ${itemCount} आइटम · ${totalAmount}`,
    familyMapItemCaption: (title, amount, dateStr, statusLabel) =>
      `${title}: ${dateStr} को ${amount} · ${statusLabel}`,
    memberAccountsHeading: 'बैंक खाते',
    memberNoAccounts: 'कोई जुड़ा बैंक खाता नहीं',
    memberItemsHeading: 'संबद्ध आइटम',
    memberNoItems: 'कोई आगामी आइटम नहीं',
    viewMemberOnHome: (name) => `होम पर ${name} के आइटम देखें`,
    editAccountBalanceAria: (accountLabel) => `${accountLabel} का बैलेंस बदलें`,
    whichAccountPays: 'किस खाते से भुगतान होगा?',
    whichAccountReceives: 'किस खाते में आएगा?',
    cardFromAccount: (itemLabel, accountLabel) =>
      `${itemLabel} · ${accountLabel} से`,
    cardToAccount: (itemLabel, accountLabel) => `${itemLabel} · ${accountLabel} में`,
    possessiveTitle: (ownerShort, itemShort) => `${ownerShort} का ${itemShort}`,
    accountDisplayName: (holderShort, bank) => `${holderShort} का ${bank}`,
    filters: {
      all: 'सभी',
      at_risk: 'जोखिम में',
      dues: 'बकाया',
      income: 'आय',
      investments: 'निवेश',
      assets_loans: 'संपत्ति व लोन',
      insurance: 'बीमा',
    },
    itemsHeading: 'सभी आइटम',
    itemsCount: (count) => `${count} आइटम`,
    emptyFilterTitle: 'इस सूची में कोई आइटम नहीं',
    emptyFilterBody: 'दूसरा फ़िल्टर चुनें या नया संदेश जोड़ें।',
    emptyAllTitle: 'अभी कोई वित्तीय आइटम नहीं',
    emptyAllBody: 'SMS, ईमेल या नोटिस पढ़ने के लिए दस्तावेज़ जोड़ें पर टैप करें।',
    markPaid: 'भुगतान हो गया',
    markUnpaid: 'भुगतान हटाएं',
    deleteItem: 'हटाएं',
    showDetails: 'स्रोत व विवरण',
    hideDetails: 'विवरण छिपाएं',
    sourceQuotesTitle: 'मूल संदेश से उद्धरण',
    amountQuoteLabel: 'राशि उद्धरण',
    dateQuoteLabel: 'तारीख उद्धरण',
    confidenceLabel: 'विश्वसनीयता',
    autoDebitYes: 'ऑटो-डेबिट चालू',
    autoDebitNo: 'मैन्युअल भुगतान',
    bouncedLabel: 'छूट गई',
    currentValueLabel: 'वर्तमान मूल्य',
    outstandingLabel: 'बकाया राशि',
    interestRateLabel: 'ब्याज दर',
    emiLabel: 'मासिक EMI',
    coverLabel: 'बीमा कवर',
    premiumLabel: 'प्रीमियम',
    expiryLabel: 'पॉलिसी समाप्ति',
    incomeStatusLabel: 'क्रेडिट स्थिति',
    categories: {
      Income: 'आय',
      Due: 'बकाया',
      Investment: 'निवेश',
      Asset: 'संपत्ति',
      Liability: 'लोन',
      Insurance: 'बीमा',
    },
    frequencies: {
      once: 'एक बार',
      monthly: 'मासिक',
      quarterly: 'तिमाही',
      yearly: 'वार्षिक',
    },
    owners: {
      Self: 'स्वयं',
      Father: 'पिता',
      Mother: 'माता',
      Child: 'बच्चा',
      Spouse: 'जीवनसाथी',
    },
    incomeStatuses: {
      credited: 'जमा हो गया',
      expected: 'अपेक्षित',
    },
    statuses: {
      at_risk: 'जोखिम में',
      due_soon: 'जल्द देय',
      on_track: 'सही राह पर',
      paid: 'भुगतान पूर्ण',
    },
    askTitle: 'सारथी से पूछें',
    askSubtitle: 'हर रुपये का आंकड़ा शर्मा परिवार के लाइव खातों से जांचा जाता है।',
    askPlaceholder: 'किसी बकाया, बैलेंस, ट्रांसफर या बैंक नियम के बारे में पूछें…',
    askSendAria: 'सारथी को सवाल भेजें',
    askThinking: 'परिवार के खाते जांच रहे हैं…',
    askSuggestions: [
      'Can Rajesh pay his LIC premium this week?',
      'What needs me before Monday?',
      'क्या इस महीने पैसे कम पड़ेंगे?',
    ],
    askTraceAgent: (agentName) => `Agent: ${agentName}`,
    askTraceTools: (tools) => `Tools: ${tools.join(', ')}`,
    askGoogleSearchChip: 'Google Search',
    askSourcesLabel: 'स्रोत',
    askVoiceOriginTag: 'वॉइस',
    askUnverifiedFallback: 'मुझे एक बार फिर से जांचने दें',
    askErrorGeneric: 'अभी सारथी से संपर्क नहीं हो पाया। कृपया फिर से कोशिश करें।',
    askEmptyHint: 'नीचे कोई सवाल चुनें या अंग्रेज़ी या हिंदी में पूछें।',
    askClearChat: 'चैट साफ़ करें',
    voiceFabAria: 'सारथी से बात करने के लिए टैप करें',
    voiceTapOrbAria: 'बात करने के लिए टैप करें',
    voiceChipLabel: 'Gemini Live',
    voiceFallbackChipLabel: 'वॉइस (फ़ॉलबैक)',
    voiceTransportLabels: {
      ephemeral: 'डायरेक्ट टोकन',
      ws_bridge: 'लाइव',
      browser_fallback: 'ब्राउज़र स्पीच',
    },
    playBriefingButton: 'मेरा ब्रीफिंग सुनें',
    voiceStates: {
      idle: 'बात करने के लिए टैप करें',
      connecting: 'Gemini Live से जुड़ रहे हैं',
      listening: 'सुन रहे हैं',
      thinking: 'सोच रहे हैं',
      speaking: 'बोल रहे हैं',
      muted: 'म्यूट',
      unavailable: 'वॉइस अभी उपलब्ध नहीं है',
    },
    voiceControls: {
      mute: 'म्यूट',
      unmute: 'अनम्यूट',
      close: 'छोटा करें',
      resume: 'वॉइस खोलें',
      stop: 'बंद करें',
    },
    voiceMicErrors: {
      denied: 'एड्रेस बार में इस साइट के लिए माइक की अनुमति दें, फिर दोबारा टैप करें',
      frame_blocked: 'बात करने के लिए सारथी को नए टैब में खोलें',
      not_found: 'कोई माइक्रोफ़ोन नहीं मिला',
      in_use: 'कोई दूसरा ऐप माइक का इस्तेमाल कर रहा है',
    },
    voiceOpenNewTabButton: 'नए टैब में खोलें',
    voiceMicDeniedBody: 'आप कभी भी लिखकर पूछें टैब इस्तेमाल कर सकते हैं।',
    voiceMicDeniedAction: 'पूछें टैब खोलें',
    voiceListeningHint: 'हिंदी या अंग्रेज़ी में बोलें',
    voiceBriefingHint: 'परिवार के 3 सबसे ज़रूरी जोखिम बता रहे हैं',
    voiceMinimizedLabel: 'सारथी वॉइस',
    voiceErrorGeneric: 'वॉइस अभी उपलब्ध नहीं है',
    voiceLangShortEn: 'EN',
    voiceLangShortHi: 'हि',
    voiceSpeakerYou: 'आप',
    voiceSpeakerSaarthi: 'सारथी',
    voicePrivacyChip: 'केवल आपके परिवार का डेटा',
    voiceConnectTimeout: 'कनेक्ट नहीं हो सका। फिर से कोशिश करें',
    voiceQuotaLimitError: 'Gemini वॉइस सीमा पूरी हो गई, एक मिनट में फिर कोशिश करें',
    voiceTryAgainButton: 'फिर से कोशिश करें',
    voiceInterruptedTag: '(बीच में रुका)',
    today: 'आज',
    tomorrow: 'कल',
    yesterday: 'बीता कल',
    inDays: (n) => `${n} दिन में`,
    daysAgo: (n) => `${n} दिन पहले`,
    initialEntries: {
      hdfcShort: 'होम लोन',
      hdfcName: 'HDFC होम लोन EMI',
      hdfcExpEn: 'Auto-debit home loan EMI scheduled in 3 days.',
      hdfcExpHi: 'होम लोन ईएमआई 3 दिन में ऑटो-डेबिट होगी।',
      salaryShort: 'सैलरी',
      salaryName: 'मासिक सैलरी क्रेडिट',
      salaryExpEn: 'Expected monthly salary credit arriving in 6 days.',
      salaryExpHi: 'मासिक वेतन 6 दिनों में खाते में आएगा।',
      bajajShort: 'बजाज EMI',
      bajajName: 'Bajaj Finserv EMI',
      bajajExpEn: 'EMI was missed because the balance was too low.',
      bajajExpHi: 'कम बैलेंस के कारण ईएमआई छूट गई।',
      rohanLoanShort: 'एजुकेशन लोन',
      rohanLoanName: 'SBI एजुकेशन लोन EMI',
      rohanLoanExpEn: 'Rohan education loan EMI debits Rajesh SBI in 4 days.',
      rohanLoanExpHi: 'रोहन का शिक्षा लोन EMI 4 दिन में राजेश के SBI से कटेगा।',
      papaLicShort: 'LIC प्रीमियम',
      papaLicName: 'LIC जीवन आनंद प्रीमियम',
      papaLicExpEn: 'LIC renewal premium is within its 30-day grace window.',
      papaLicExpHi: 'LIC प्रीमियम 30 दिन की ग्रेस अवधि के भीतर बकाया है।',
      papaPensionShort: 'पेंशन',
      papaPensionName: 'मासिक पेंशन क्रेडिट',
      papaPensionExpEn: 'Monthly pension credits Rajesh SBI account on the 1st.',
      papaPensionExpHi: 'राजेश की मासिक पेंशन 1 तारीख को SBI खाते में आएगी।',
      papaSipShort: 'SIP',
      papaSipName: 'SBI म्यूचुअल फंड SIP',
      papaSipExpEn: 'Monthly ₹5,000 SIP invested from Rajesh SBI account.',
      papaSipExpHi: 'राजेश के SBI खाते से हर महीने ₹5,000 की SIP निवेश होती है।',
      priyaPpfShort: 'सुकन्या समृद्धि PPF',
      priyaPpfName: 'सुकन्या समृद्धि PPF',
      priyaPpfExpEn: 'Yearly ₹12,500 Sukanya Samriddhi PPF from Priya Axis account.',
      priyaPpfExpHi: 'प्रिया के Axis खाते से वार्षिक ₹12,500 सुकन्या समृद्धि PPF।',
      mummyFdShort: 'ICICI FD',
      mummyFdName: 'ICICI फिक्स्ड डिपॉज़िट',
      mummyFdExpEn: 'Fixed deposit of ₹2,00,000 at ICICI maturing in March.',
      mummyFdExpHi: 'ICICI बैंक में ₹2,00,000 की FD मार्च में मैच्योर होगी।',
    },
    formatRiskDetail: (detail) => {
      switch (detail.type) {
        case 'bounced':
          return 'छूट गई';
        case 'shortfall':
          return detail.days !== null
            ? `${detail.days} दिन के लिए ${formatINR(detail.shortAmount)} कम`
            : `${formatINR(detail.shortAmount)} की कमी`;
        case 'manual_urgent':
          return detail.daysUntil <= 0
            ? 'आज मैन्युअल भुगतान'
            : `${detail.daysUntil} दिन में मैन्युअल भुगतान`;
        case 'due_soon':
          return `${detail.daysUntil} दिन में देय`;
        case 'grace':
          return `ग्रेस अवधि ${detail.daysRemaining} दिन में समाप्त`;
        case 'expiring_soon':
          return `${detail.daysUntil} दिन में समाप्त`;
        case 'lapsed':
          return 'ग्रेस अवधि समाप्त';
      }
    },
    formatActionLine: (
      item,
      status,
      riskDetail,
      transfer,
      fromAccountLabel,
      toAccountLabel,
      shortDayLabel,
      shortDateLabel,
      isTodayDeadline
    ) => {
      const prov = shortenProvider(item.provider, 2);
      const amt = formatINR(item.amount);

      if (status === 'paid') {
        return clampWords(`${prov} की रसीद सुरक्षित रखें`);
      }

      if (transfer && fromAccountLabel && toAccountLabel) {
        const timing = isTodayDeadline ? 'आज' : `${shortDayLabel} तक`;
        return `${timing} ${fromAccountLabel} से ${toAccountLabel} में ${formatINR(
          transfer.amount
        )} भेजें`;
      }

      if (item.category === 'Due') {
        if (riskDetail?.type === 'bounced') {
          return clampWords(`आज ${prov} को ${amt} भरें`);
        }
        if (riskDetail?.type === 'shortfall') {
          const target = toAccountLabel ?? prov;
          return clampWords(
            `${shortDayLabel} तक ${target} में ${formatINR(riskDetail.shortAmount)} डालें`
          );
        }
        if (riskDetail?.type === 'manual_urgent') {
          return clampWords(`${shortDayLabel} तक ${prov} को ${amt} भरें`);
        }
        if (status === 'due_soon') {
          return clampWords(`${prov} के लिए ${amt} तैयार रखें`);
        }
        return clampWords(`${shortDateLabel} को ${prov} डेबिट जांचें`);
      }

      if (item.category === 'Insurance') {
        const prem = formatINR(item.premium ?? item.amount);
        if (riskDetail?.type === 'grace') {
          return clampWords(`ग्रेस से पहले ${prem} प्रीमियम भरें`);
        }
        if (riskDetail?.type === 'lapsed') {
          return clampWords(`पॉलिसी चालू करने ${prov} से बात करें`);
        }
        if (riskDetail?.type === 'expiring_soon') {
          return clampWords(`${shortDateLabel} तक ${prov} पॉलिसी रिन्यू करें`);
        }
        return clampWords(`${prov} पॉलिसी ${shortDateLabel} तक सक्रिय है`);
      }

      if (item.category === 'Income') {
        if (item.incomeStatus === 'credited') {
          return clampWords(`${prov} से ${amt} क्रेडिट जांचें`);
        }
        return clampWords(`${shortDateLabel} को ${amt} क्रेडिट जांचें`);
      }

      if (item.category === 'Investment') {
        return clampWords(`इस तिमाही ${prov} निवेश की समीक्षा करें`);
      }

      if (item.category === 'Liability') {
        return clampWords(`${prov} लोन बकाया और ब्याज दर जांचें`);
      }

      return clampWords(`${prov} संपत्ति का रिकॉर्ड अपडेट रखें`);
    },
  },
};
