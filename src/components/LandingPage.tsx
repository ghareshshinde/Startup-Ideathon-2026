import {
  ArrowRight,
  CalendarClock,
  Code2,
  Lock,
  ScanText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import { diffDaysISO } from '../engine/moneyBrain';
import { GmailConnectControl } from './GmailConnectControl';
import { SaarthiBrand } from './SaarthiBrand';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  GmailSyncProgress,
  GmailSyncStatus,
  Language,
} from '../types/money';

interface LandingPageProps {
  summary: CashflowSummary;
  urgentItems: EvaluatedMoneyItem[];
  totalItemCount: number;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  todayISO: string;
  onOpenApp: () => void;
  onHowItWorks: () => void;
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

const STEP_ICONS = [ScanText, CalendarClock, Send] as const;
const TRUST_ICONS = [ShieldCheck, Code2, Lock] as const;

export function LandingPage({
  summary,
  urgentItems,
  totalItemCount,
  members,
  accounts,
  language,
  todayISO,
  onOpenApp,
  onHowItWorks,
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
}: LandingPageProps) {
  const s = STRINGS[language];
  const topRow = urgentItems[0] ?? null;

  // Compute live verdict identical to Home HeroVerdict
  const hasUrgent = urgentItems.length > 0;
  const hasAtRisk = urgentItems.some((ev) => ev.status === 'at_risk');
  let liveVerdictText = s.homeEmptyTitle;
  let liveVerdictColor = 'text-[var(--color-text)]';

  if (totalItemCount > 0) {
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
      const deadline =
        upcomingDates.length > 0
          ? upcomingDates[upcomingDates.length - 1]
          : todayISO;
      liveVerdictText =
        deadline === todayISO
          ? s.heroNeedsYouToday(urgentItems.length)
          : s.heroNeedsYouBefore(
              urgentItems.length,
              formatWeekdayShort(deadline, language)
            );
      liveVerdictColor = hasAtRisk
        ? 'text-[var(--color-risk)]'
        : 'text-[var(--color-soon)]';
    } else if (summary.allAccountsNonNegative30d) {
      liveVerdictText = s.heroAllCovered;
      liveVerdictColor = 'text-[var(--color-safe)]';
    }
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

  const tightestColor =
    summary.tightestAccountBalance30d < 0
      ? 'text-[var(--color-risk)]'
      : summary.tightestAccountNext7dDues > 0 &&
        summary.tightestAccountBalance30d < summary.tightestAccountNext7dDues
      ? 'text-[var(--color-soon)]'
      : 'text-[var(--color-text)]';

  return (
    <div className="mx-auto w-full max-w-[1120px] px-[var(--space-page-x)]">
      {/* 1. Hero: Asymmetric 2-column split */}
      <section className="grid grid-cols-1 items-center gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
        <div className="flex flex-col items-start lg:col-span-7">
          <SaarthiBrand language={language} size="lg" />

          <h1 className="mt-6 text-[34px] font-semibold leading-[1.12] tracking-tight text-[var(--color-text)] text-balance sm:text-[44px]">
            {s.landing.heroHeadline}
          </h1>

          <p className="mt-4 max-w-[54ch] text-base leading-relaxed text-[var(--color-muted)] sm:text-lg">
            {s.landing.heroSubline}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenApp}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 active:scale-[0.99] whitespace-nowrap cursor-pointer"
            >
              <span>{s.landing.openSaarthiCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onHowItWorks}
              className="inline-flex min-h-[46px] items-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
            >
              {s.landing.howItWorksCta}
            </button>
          </div>

          <div className="mt-5 w-full max-w-md">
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
        </div>

        {/* Right: Live mini preview of real Home verdict + top Do this first row */}
        <div className="lg:col-span-5">
          <button
            type="button"
            onClick={onOpenApp}
            className="group block w-full rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-left transition-colors hover:border-[var(--color-accent)] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-border)]">
              <span className="text-xs font-medium text-[var(--color-muted)]">
                {s.householdName}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-link)] group-hover:underline">
                <span>{s.landing.previewOpenHint}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>

            <div className="pt-4">
              <p className="text-[11px] font-medium text-[var(--color-muted)]">
                {s.landing.previewLabel}
              </p>
              <p
                className={`mt-1.5 text-xl font-semibold leading-snug tracking-tight ${liveVerdictColor}`}
              >
                {liveVerdictText}
              </p>

              {tightestLine && totalItemCount > 0 && (
                <p className={`font-num mt-2 text-xs font-medium ${tightestColor}`}>
                  {s.lowestPointLabel} {s.metaSeparator} {tightestLine}
                </p>
              )}
            </div>

            {topRow && (
              <div className="mt-4 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3.5">
                <p className="text-[11px] font-semibold text-[var(--color-muted)]">
                  {s.doThisFirstTitle}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-[var(--radius-full)] shrink-0 ${
                        topRow.status === 'at_risk'
                          ? 'bg-[var(--color-risk)]'
                          : 'bg-[var(--color-soon)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                      {topRow.displayTitle}
                    </span>
                  </div>
                  <span className="font-num text-sm font-semibold text-[var(--color-text)] whitespace-nowrap shrink-0">
                    {formatINR(
                      topRow.item.category === 'Insurance' &&
                        topRow.item.premium !== undefined
                        ? topRow.item.premium
                        : topRow.item.amount
                    )}
                  </span>
                </div>
                <p className="mt-1.5 pl-4 text-xs font-medium text-[var(--color-accent)]">
                  {topRow.actionLine}
                </p>
              </div>
            )}
          </button>
        </div>
      </section>

      {/* 2. Story strip: Two real-life bounce cards */}
      <section
        aria-label={s.landing.storiesAria}
        className="border-t border-[var(--color-border)] py-10 sm:py-12"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
            <p className="text-base font-semibold leading-snug text-[var(--color-text)]">
              {s.landing.storyOneTitle}
            </p>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              {s.landing.storyOneBody}
            </p>
          </article>

          <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
            <p className="text-base font-semibold leading-snug text-[var(--color-text)]">
              {s.landing.storyTwoTitle}
            </p>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              {s.landing.storyTwoBody}
            </p>
          </article>
        </div>
      </section>

      {/* 3. How it works: 3 steps with icons */}
      <section
        id="how-it-works"
        aria-label={s.landing.howItWorksHeading}
        className="scroll-mt-20 border-t border-[var(--color-border)] py-10 sm:py-14"
      >
        <h2 className="text-sm font-semibold text-[var(--color-muted)]">
          {s.landing.howItWorksHeading}
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {s.landing.steps.map((step, idx) => {
            const Icon = STEP_ICONS[idx];
            return (
              <div
                key={step.title}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] text-[var(--color-accent)] shrink-0">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      {step.title}
                    </h3>
                  </div>
                  <span className="font-num text-xs text-[var(--color-muted)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">
                  {step.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Trust chips */}
      <section className="border-t border-[var(--color-border)] py-8">
        <div className="flex flex-wrap items-center gap-2.5">
          {s.landing.trustItems.map((label, idx) => {
            const Icon = TRUST_ICONS[idx];
            return (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)]"
              >
                <Icon
                  className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      </section>

      {/* 5. Footer */}
      <footer className="border-t border-[var(--color-border)] py-8">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <SaarthiBrand language={language} size="sm" showMark={false} />
          <p className="text-xs text-[var(--color-muted)]">
            {s.landing.footerAttribution}
          </p>
        </div>
      </footer>
    </div>
  );
}
