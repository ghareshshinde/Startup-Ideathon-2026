import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { ArrowRight, CalendarPlus, Sheet, Volume2 } from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import { diffDaysISO } from '../engine/moneyBrain';
import { totalAtRisk } from '../engine/missCost';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  Language,
} from '../types/money';

interface HomeHeroProps {
  summary: CashflowSummary;
  urgentItems: EvaluatedMoneyItem[];
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  todayISO: string;
  onPlayBriefing: () => void;
  onOpenFamilyMap: () => void;
  onSyncCalendar?: () => void;
  onExportSheets?: () => void;
  workspaceStatus?: { text: string; link?: string; error?: boolean } | null;
  workspaceBusy?: boolean;
  /** When one member is selected, their own money network replaces the family runway. */
  network?: { title: string; node: ReactNode } | null;
  /** Member-scoped figures; family totals are used when absent. */
  stats?: { moneyIn: number; moneyOut: number; balance: number } | null;
}


/** Home hero: the verdict in big type, plus every family account's next 30 days as one chart. */
export function HomeHero({
  summary,
  urgentItems,
  members,
  accounts,
  language,
  todayISO,
  onPlayBriefing,
  onOpenFamilyMap,
  onSyncCalendar,
  onExportSheets,
  workspaceStatus,
  workspaceBusy,
  network,
  stats,
}: HomeHeroProps) {
  const s = STRINGS[language];
  const hi = language === 'hi';

  const hasAtRisk = urgentItems.some((e) => e.status === 'at_risk');
  let verdict = s.heroAllCovered;
  let verdictColor = 'var(--color-safe)';
  if (urgentItems.length > 0) {
    const upcoming = urgentItems
      .map((e) =>
        e.transferSuggestion
          ? e.transferSuggestion.byDate
          : e.item.category === 'Insurance' && e.item.expiry
          ? e.item.expiry
          : e.item.date
      )
      .filter((d) => diffDaysISO(todayISO, d) > 0)
      .sort((a, b) => a.localeCompare(b));
    const deadline = upcoming.length > 0 ? upcoming[upcoming.length - 1] : todayISO;
    verdict =
      deadline === todayISO
        ? s.heroNeedsYouToday(urgentItems.length)
        : s.heroNeedsYouBefore(urgentItems.length, formatWeekdayShort(deadline, language));
    verdictColor = hasAtRisk ? 'var(--color-risk)' : 'var(--color-soon)';
  }


  const runway = useMemo(
    () =>
      accounts.map((acc) => {
        const days = summary.dailyTimeline.map((d) => d.accounts[acc.id]?.balance ?? 0);
        const accSummary = summary.accountSummaries[acc.id];
        return {
          id: acc.id,
          label: getAccountLabel(acc, members, language),
          days,
          low: accSummary?.lowestBalance30d ?? 0,
          lowDate: accSummary?.lowestBalanceDate30d ?? todayISO,
        };
      }),
    [accounts, summary, members, language, todayISO]
  );

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Verdict */}
      <div className="flex flex-col justify-between rounded-[24px] bg-[var(--color-surface)] p-7 ring-1 ring-inset ring-[var(--color-border)] md:p-9 lg:col-span-5">
        <div>
          <p className="text-[14px] font-semibold uppercase tracking-[0.12em] text-[var(--color-muted)]">
            {hi ? 'आज का हाल' : "Today's verdict"}
          </p>
          <h1
            className="mt-4 text-[clamp(36px,3.6vw,52px)] font-semibold leading-[1.05] tracking-[-0.03em]"
            style={{ color: verdictColor }}
          >
            {verdict}
          </h1>
          {totalAtRisk(urgentItems) > 0 && (
            <p className="mt-4 text-[18px] leading-snug text-[var(--color-muted)]">
              <span className="font-num text-[26px] font-semibold text-[var(--color-risk)]">
                {formatINR(totalAtRisk(urgentItems))}
              </span>{' '}
              {hi ? 'का नुकसान, अगर कुछ नहीं किया' : 'lost in charges if nothing is done'}
            </p>
          )}
        </div>

        <div className="mt-8 grid grid-cols-3 gap-3">
          <Stat label={hi ? 'आएगा' : 'Coming in'} value={formatINR(stats ? stats.moneyIn : summary.moneyIn30d)} color="var(--color-safe)" />
          <Stat label={hi ? 'जाएगा' : 'Going out'} value={formatINR(stats ? stats.moneyOut : summary.moneyOut30d)} color="var(--color-text)" />
          {stats ? (
            <Stat label={hi ? 'खातों में' : 'In accounts'} value={formatINR(stats.balance)} color="var(--color-text)" />
          ) : (
            <Stat label={hi ? 'नेट वर्थ' : 'Net worth'} value={formatINR(summary.netWorth)} color="var(--color-text)" />
          )}
        </div>

        <button
          type="button"
          onClick={onPlayBriefing}
          className="mt-6 inline-flex h-12 items-center justify-center gap-2 self-start rounded-full bg-[var(--color-btn-primary-bg)] px-6 text-[15px] font-semibold text-[var(--color-btn-primary-ink)] transition-transform hover:scale-[1.02] cursor-pointer"
        >
          <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
          {s.playBriefingButton}
        </button>

        {(onSyncCalendar || onExportSheets) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {onSyncCalendar && (
              <button
                type="button"
                disabled={workspaceBusy}
                onClick={onSyncCalendar}
                className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-[var(--color-text)] ring-1 ring-inset ring-[var(--color-border)] hover:bg-[var(--color-elevated)] disabled:opacity-50 cursor-pointer"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                {hi ? 'Google कैलेंडर में जोड़ें' : 'Add dues to Google Calendar'}
              </button>
            )}
            {onExportSheets && (
              <button
                type="button"
                disabled={workspaceBusy}
                onClick={onExportSheets}
                className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-[var(--color-text)] ring-1 ring-inset ring-[var(--color-border)] hover:bg-[var(--color-elevated)] disabled:opacity-50 cursor-pointer"
              >
                <Sheet className="h-4 w-4" aria-hidden="true" />
                {hi ? 'Google शीट्स में भेजें' : 'Export plan to Google Sheets'}
              </button>
            )}
          </div>
        )}
        {workspaceStatus && (
          <p
            className="mt-3 text-[14px]"
            style={{ color: workspaceStatus.error ? 'var(--color-risk)' : 'var(--color-safe)' }}
          >
            {workspaceStatus.text}{' '}
            {workspaceStatus.link && (
              <a href={workspaceStatus.link} target="_blank" rel="noreferrer" className="font-semibold text-[var(--color-link)] underline">
                {hi ? 'खोलें' : 'Open'}
              </a>
            )}
          </p>
        )}
      </div>

      {network ? (
        <div className="rounded-[24px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)] md:p-8 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[14px] font-semibold uppercase tracking-[0.12em] text-[var(--color-muted)]">
              {network.title}
            </p>
            <button
              type="button"
              onClick={onOpenFamilyMap}
              className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--color-link)] hover:underline cursor-pointer"
            >
              {hi ? 'परिवार का नक्शा' : 'Family map'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-4">{network.node}</div>
        </div>
      ) : (
      <div className="rounded-[24px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)] md:p-8 lg:col-span-7">
        <div className="flex items-start justify-between gap-4">
          <p className="text-[14px] font-semibold uppercase tracking-[0.12em] text-[var(--color-muted)]">
            {hi ? 'अगले 30 दिन, हर खाता' : 'Next 30 days, every account'}
          </p>
          <button
            type="button"
            onClick={onOpenFamilyMap}
            className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--color-link)] hover:underline cursor-pointer"
          >
            {hi ? 'परिवार का नक्शा' : 'Family map'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-5">
          {runway.map((row) => (
            <div key={row.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-[16px] font-semibold text-[var(--color-text)]">{row.label}</p>
                <p
                  className="font-num shrink-0 text-[15px] font-semibold"
                  style={{ color: row.low < 0 ? 'var(--color-risk)' : 'var(--color-safe)' }}
                >
                  {row.low < 0
                    ? `${formatINR(row.low)} ${hi ? 'पर' : 'on'} ${formatShortDate(row.lowDate, language)}`
                    : hi
                    ? 'पूरा कवर'
                    : 'Covered'}
                </p>
              </div>
              <div className="mt-2 flex h-3 gap-[3px]" aria-hidden="true">
                {row.days.map((v, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-[3px]"
                    style={{
                      background: v < 0 ? 'var(--color-risk)' : 'var(--color-safe)',
                      opacity: v < 0 ? 0.9 : 0.35,
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-between text-[13px] text-[var(--color-muted)]">
          <span>{hi ? 'आज' : 'Today'}</span>
          <span>{hi ? '+30 दिन' : '+30 days'}</span>
        </div>
      </div>
      )}
    </section>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl bg-[var(--color-elevated)] px-4 py-3.5">
      <p className="text-[13px] text-[var(--color-muted)]">{label}</p>
      <p className="font-num mt-1 text-[19px] font-semibold leading-tight" style={{ color }}>
        {value}
      </p>
    </div>
  );
}
