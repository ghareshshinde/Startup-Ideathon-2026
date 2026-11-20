import { Plus, Volume2 } from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import { diffDaysISO } from '../engine/moneyBrain';
import { GmailConnectControl } from './GmailConnectControl';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  GmailSyncProgress,
  GmailSyncStatus,
  Language,
} from '../types/money';

interface HeroVerdictProps {
  summary: CashflowSummary;
  urgentItems: EvaluatedMoneyItem[];
  totalItemCount: number;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  todayISO: string;
  onPlayBriefing: () => void;
  onOpenAddDocument: () => void;
  gmailStatus: GmailSyncStatus;
  gmailEmail: string | null;
  gmailProgress: GmailSyncProgress;
  gmailResumeInSeconds: number;
  gmailHasResumeQueue: boolean;
  voiceOpen: boolean;
  gmailError: string | null;
  onConnectGmail: () => void;
  onReadGmail: () => void;
  onResumeGmail: () => void;
  onDisconnectGmail: () => void;
}

export function HeroVerdict({
  summary,
  urgentItems,
  totalItemCount,
  members,
  accounts,
  language,
  todayISO,
  onPlayBriefing,
  onOpenAddDocument,
  gmailStatus,
  gmailEmail,
  gmailProgress,
  gmailResumeInSeconds,
  gmailHasResumeQueue,
  voiceOpen,
  gmailError,
  onConnectGmail,
  onReadGmail,
  onResumeGmail,
  onDisconnectGmail,
}: HeroVerdictProps) {
  const s = STRINGS[language];

  // With 0 items: show onboarding prompt with Add document, and NO verdict
  if (totalItemCount === 0) {
    return (
      <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <h1 className="text-xl font-semibold leading-snug tracking-tight text-[var(--color-text)] sm:text-2xl">
          {s.homeEmptyTitle}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenAddDocument}
            className="inline-flex min-h-[var(--space-touch-min)] items-center justify-center gap-2 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 active:scale-[0.99] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{s.addDocumentButton}</span>
          </button>

          <GmailConnectControl
            variant="hero"
            status={gmailStatus}
            email={gmailEmail}
            progress={gmailProgress}
            resumeInSeconds={gmailResumeInSeconds}
            hasResumeQueue={gmailHasResumeQueue}
            voiceOpen={voiceOpen}
            error={gmailError}
            language={language}
            onConnect={onConnectGmail}
            onReadGmail={onReadGmail}
            onResumeGmail={onResumeGmail}
            onDisconnect={onDisconnectGmail}
          />
        </div>
      </section>
    );
  }

  // Headline count ALWAYS equals the exact number of rows in "Do this first"
  const urgentCount = urgentItems.length;
  const hasUrgent = urgentCount > 0;
  const hasAtRisk = urgentItems.some((ev) => ev.status === 'at_risk');

  let verdictText = s.heroAllCovered;
  let verdictColor = 'text-[var(--color-text)]';

  if (hasUrgent) {
    const upcomingDates = urgentItems
      .map((e) =>
        e.transferSuggestion
          ? e.transferSuggestion.byDate
          : e.item.category === 'Insurance' && e.item.expiry
          ? e.item.expiry
          : e.item.date
      )
      .filter((d) => diffDaysISO(todayISO, d) > 0)
      .sort((a, b) => a.localeCompare(b));

    const deadlineDate =
      upcomingDates.length > 0
        ? upcomingDates[upcomingDates.length - 1]
        : todayISO;

    if (deadlineDate === todayISO) {
      verdictText = s.heroNeedsYouToday(urgentCount);
    } else {
      const weekday = formatWeekdayShort(deadlineDate, language);
      verdictText = s.heroNeedsYouBefore(urgentCount, weekday);
    }
    verdictColor = hasAtRisk
      ? 'text-[var(--color-risk)]'
      : 'text-[var(--color-soon)]';
  } else if (summary.allAccountsNonNegative30d) {
    // Green "All covered" verdict shows ONLY when >= 1 item and every account stays >= 0
    verdictText = s.heroAllCovered;
    verdictColor = 'text-[var(--color-safe)]';
  }

  const tightestAccount = summary.tightestAccountId
    ? accounts.find((a) => a.id === summary.tightestAccountId)
    : undefined;

  const tightestLine = tightestAccount
    ? s.tightestAccountLine(
        getAccountLabel(tightestAccount, members, language),
        tightestAccount.last4,
        formatINR(summary.tightestAccountBalance30d),
        formatShortDate(summary.tightestAccountDate30d, language)
      )
    : null;

  const showMobileNetWorthChip =
    summary.hasNetWorthItems && summary.netWorth !== 0;

  return (
    <section className="pt-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1
          className={`text-[28px] font-semibold leading-[1.2] tracking-tight text-balance ${verdictColor}`}
        >
          {verdictText}
        </h1>

        <button
          type="button"
          onClick={onPlayBriefing}
          className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Volume2
            className="h-4 w-4 text-[var(--color-accent)] shrink-0"
            aria-hidden="true"
          />
          <span>{s.playBriefingButton}</span>
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {tightestLine && (
          <p className="font-num text-sm text-[var(--color-muted)]">
            {s.lowestPointLabel} {s.metaSeparator} {tightestLine}
          </p>
        )}

        {showMobileNetWorthChip && (
          <div className="inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs whitespace-nowrap shrink-0">
            <span className="text-[var(--color-muted)]">{s.netWorthShort}</span>
            <span
              className={`font-num font-semibold ${
                summary.netWorth < 0
                  ? 'text-[var(--color-risk)]'
                  : 'text-[var(--color-text)]'
              }`}
            >
              {formatINR(summary.netWorth)}
            </span>
          </div>
        )}
      </div>

      {/* Compact Connect / Read Gmail control directly beneath the verdict */}
      <div className="mt-3">
        <GmailConnectControl
          variant="hero"
          status={gmailStatus}
          email={gmailEmail}
          progress={gmailProgress}
          resumeInSeconds={gmailResumeInSeconds}
          hasResumeQueue={gmailHasResumeQueue}
          voiceOpen={voiceOpen}
          error={gmailError}
          language={language}
          onConnect={onConnectGmail}
          onReadGmail={onReadGmail}
          onResumeGmail={onResumeGmail}
          onDisconnect={onDisconnectGmail}
        />
      </div>
    </section>
  );
}
