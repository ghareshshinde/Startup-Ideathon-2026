export type MoneyCategory =
  | 'Income'
  | 'Due'
  | 'Investment'
  | 'Asset'
  | 'Liability'
  | 'Insurance';

export type Frequency = 'once' | 'monthly' | 'quarterly' | 'yearly';

export type Owner = 'Self' | 'Father' | 'Mother' | 'Child' | 'Spouse';

export type IncomeStatus = 'credited' | 'expected';

export type Language = 'en' | 'hi';

export type AppTab = 'home' | 'family' | 'inbox' | 'ask';

export type AppRoute = 'landing' | AppTab | 'sources' | 'stack';

export type FilterKey =
  | 'all'
  | 'at_risk'
  | 'dues'
  | 'income'
  | 'investments'
  | 'assets_loans'
  | 'insurance';

export type RiskStatus = 'at_risk' | 'due_soon' | 'on_track' | 'paid';

export type InboxSenderKind = 'insurance' | 'card' | 'fund' | 'bank';

export type MemberRelationKey = 'you' | 'spouse' | 'papa' | 'mummy' | 'son_student';

export interface FamilyMember {
  id: string;
  name: string;
  relationKey: MemberRelationKey;
  initials: string;
  shortLabelEn: string;
  shortLabelHi: string;
}

export interface Nominee {
  name: string;
  relation: string;
  share: number; // percent
  isMinor?: boolean;
  guardian?: string;
}

export interface FamilyAccount {
  id: string;
  holderId: string;
  bank: string;
  last4: string;
  balance: number;
  nominees?: Nominee[];
  nominee?: string | null;
}

export interface SourceQuotes {
  amount: string;
  date: string;
}

export interface MoneyItem {
  id: string;
  category: MoneyCategory;
  name: string;
  shortTitleEn?: string;
  shortTitleHi?: string;
  provider: string;
  amount: number;
  date: string; // YYYY-MM-DD
  frequency: Frequency;
  owner: Owner;
  ownerMemberId: string;
  accountId: string | null; // paidFrom (outflows) or creditedTo (income)
  confidence: number; // 0 to 1
  sourceQuotes: SourceQuotes;
  explanationEn: string;
  explanationHi: string;
  // Optional extracted matching hints from Gemini
  borrowerOrBeneficiary?: string;
  accountBank?: string;
  accountLast4?: string;
  // Category-specific optional fields
  incomeStatus?: IncomeStatus; // Income
  autoDebit?: boolean; // Due
  failed?: boolean; // Due (bounce)
  currentValue?: number; // Investment
  outstanding?: number; // Liability
  interestRate?: number; // Liability (% p.a.)
  emi?: number; // Liability
  cover?: number; // Insurance
  premium?: number; // Insurance
  expiry?: string; // Insurance (YYYY-MM-DD)
  // Local UI state
  isPaid?: boolean;
  // Gmail integration metadata (no full email bodies ever stored)
  source?: 'manual' | 'gmail';
  gmailMessageId?: string;
  gmailSender?: string;
  gmailDate?: string; // YYYY-MM-DD
  needsOwnerMatch?: boolean;
}

export type GmailSyncStatus =
  | 'disconnected'
  | 'connecting'
  | 'syncing'
  | 'paused_quota'
  | 'paused_voice'
  | 'connected'
  | 'error';

export interface GmailSyncProgress {
  scanned: number;
  total: number;
  moneyEmails: number;
  itemsFound: number;
  skipped: number;
}

export interface TransferSuggestion {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  byDate: string; // YYYY-MM-DD
}

export type RiskDetail =
  | { type: 'bounced' }
  | { type: 'shortfall'; shortAmount: number; days: number | null }
  | { type: 'manual_urgent'; daysUntil: number }
  | { type: 'due_soon'; daysUntil: number }
  | { type: 'grace'; daysRemaining: number }
  | { type: 'expiring_soon'; daysUntil: number }
  | { type: 'lapsed' };

export interface EvaluatedMoneyItem {
  item: MoneyItem;
  status: RiskStatus;
  riskDetail: RiskDetail | null;
  transferSuggestion: TransferSuggestion | null;
  actionLine: string;
  displayTitle: string;
  daysFromToday: number;
}

export interface AccountCashflowSummary {
  accountId: string;
  startingBalance: number;
  lowestBalance30d: number;
  lowestBalanceDate30d: string;
  shortfallAmount: number; // positive when lowestBalance30d < 0
  next7dDues: number;
}

export interface AccountDaySnapshot {
  accountId: string;
  balance: number; // projected balance before rescue transfer
  postRescueBalance: number; // projected balance after rescue transfers on or before this day
  remaining30dOutflows: number; // outflows remaining from this day..day 30
  coverageRatio: number; // 0..1 fraction of remaining 30d outflows covered
  postRescueCoverageRatio: number; // 0..1 coverage after rescue transfer
  isShort: boolean; // projected balance < 0 on this day (pre-rescue)
  isRescued: boolean; // shortfall covered by a rescue transfer on or before this day
}

export interface DayForecastSnapshot {
  dayOffset: number; // 0..30
  dateISO: string;
  accounts: Record<string, AccountDaySnapshot>;
  firingItemIds: string[];
  rescuesOnDay: TransferSuggestion[];
  shortAccountIds: string[];
}

export interface CashflowSummary {
  totalBalance: number;
  moneyIn30d: number;
  moneyOut30d: number;
  gap30d: number;
  lowestBalance30d: number;
  lowestBalanceDate30d: string;
  worstAccountId: string | null;
  worstAccountBalance30d: number;
  worstAccountDate30d: string;
  tightestAccountId: string | null;
  tightestAccountBalance30d: number;
  tightestAccountDate30d: string;
  tightestAccountNext7dDues: number;
  allAccountsNonNegative30d: boolean;
  heroDeadlineDate: string | null;
  accountSummaries: Record<string, AccountCashflowSummary>;
  dailyTimeline: DayForecastSnapshot[];
  headlineRescueDay: number | null;
  assetsTotal: number;
  investmentsTotal: number;
  liabilitiesTotal: number;
  netWorth: number;
  hasNetWorthItems: boolean;
  atRiskCount: number;
  dueSoonCount: number;
}

export interface MaskBreakdown {
  pan: number;
  card: number;
  aadhaar: number;
  phone: number;
  email: number;
  longNumber: number;
}

export interface PrivacyReceipt {
  maskedText: string;
  totalMasked: number;
  breakdown: MaskBreakdown;
  timestamp: string;
}

export interface InboxMessage {
  id: string;
  senderKind: InboxSenderKind;
  senderEn: string;
  senderHi: string;
  previewEn: string;
  previewHi: string;
  timeEn: string;
  timeHi: string;
  buildText: (todayISO: string) => string;
  /** Family member this message belongs to (family messages in Inbox). */
  memberId?: string;
}

export interface ReadHistoryEntry {
  id: string;
  senderKind: InboxSenderKind;
  senderEn: string;
  senderHi: string;
  previewEn: string;
  previewHi: string;
  timeEn: string;
  timeHi: string;
  itemCount: number;
  privacyReceipt: PrivacyReceipt;
}

export interface HouseholdPaperSummary {
  title: string;
  holder?: string;
  amount: string | number | null;
  worth?: number;
  check?: boolean;
  state?: string;
  say: string;
  next: string;
}

export interface HouseholdSnapshot {
  members: FamilyMember[];
  accounts: FamilyAccount[];
  items: MoneyItem[];
  language: Language;
  todayISO: string;
  /** What the paper drawer found, already in plain words. */
  papers?: HouseholdPaperSummary[];
}

export interface AskSourceLink {
  title: string;
  uri: string;
}

export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  source: 'text' | 'voice';
  text: string;
  timestamp: string;
  agentName?: string;
  toolsUsed?: string[];
  usedGoogleSearch?: boolean;
  sources?: AskSourceLink[];
  verified?: boolean;
}

export type VoiceModeState = 'closed' | 'open' | 'minimized';

export type VoiceMicStatus =
  | 'idle'
  | 'requesting'
  | 'ready'
  | 'denied'
  | 'frame_blocked'
  | 'not_found'
  | 'in_use';

export type VoiceConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'unavailable';

export type VoiceTransportKind =
  | 'none'
  | 'ephemeral'
  | 'ws_bridge'
  | 'browser_fallback';

export type VoicePhase =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'muted'
  | 'unavailable';

