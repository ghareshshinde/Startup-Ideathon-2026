import { useMemo } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import { diffDaysISO } from '../engine/moneyBrain';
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
}

const LINE_COLORS = [
  'var(--color-google-blue)',
  'var(--color-voice-glow-saffron)',
  'var(--color-google-green)',
  'var(--color-orb-soft-mint)',
  'var(--color-google-yellow)',
];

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

  const tightest = summary.tightestAccountId
    ? accounts.find((a) => a.id === summary.tightestAccountId)
    : undefined;

  // Chart geometry
  const W = 640;
  const H = 260;
  const PAD_L = 8;
  const PAD_R = 8;
  const PAD_T = 18;
  const PAD_B = 28;

  const chart = useMemo(() => {
    const days = summary.dailyTimeline;
    if (days.length === 0) return null;
    let min = 0;
    let max = 0;
    for (const d of days) {
      for (const acc of accounts) {
        const b = d.accounts[acc.id]?.balance;
        if (typeof b === 'number') {
          min = Math.min(min, b);
          max = Math.max(max, b);
        }
      }
    }
    const span = Math.max(1, max - min);
    const x = (i: number) => PAD_L + (i / Math.max(1, days.length - 1)) * (W - PAD_L - PAD_R);
    const y = (v: number) => PAD_T + ((max - v) / span) * (H - PAD_T - PAD_B);
    const series = accounts.map((acc, idx) => {
      const pts = days.map((d, i) => [x(i), y(d.accounts[acc.id]?.balance ?? 0)] as const);
      const path = pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
      const last = days[days.length - 1].accounts[acc.id]?.balance ?? 0;
      const low = summary.accountSummaries[acc.id]?.lowestBalance30d ?? 0;
      const goesNegative = low < 0;
      return {
        acc,
        path,
        color: goesNegative ? 'var(--color-risk)' : LINE_COLORS[idx % LINE_COLORS.length],
        goesNegative,
        low,
        last,
        endX: pts[pts.length - 1][0],
        endY: pts[pts.length - 1][1],
      };
    });
    const zeroY = y(0);
    const ticks = [0, 7, 14, 21, 30].filter((t) => t < days.length).map((t) => ({
      x: x(t),
      label: t === 0 ? (hi ? 'आज' : 'Today') : formatShortDate(days[t].dateISO, language),
    }));
    return { series, zeroY, ticks };
  }, [summary, accounts, language, hi]);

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
          {tightest && (
            <p className="mt-5 text-[17px] leading-relaxed text-[var(--color-muted)]">
              {hi ? 'सबसे तंग खाता' : 'Tightest account'}{' '}
              <span className="font-semibold text-[var(--color-text)]">
                {getAccountLabel(tightest, members, language)}
              </span>{' '}
              {hi ? 'जाएगा' : 'falls to'}{' '}
              <span
                className="font-num font-semibold"
                style={{
                  color:
                    summary.tightestAccountBalance30d < 0 ? 'var(--color-risk)' : 'var(--color-text)',
                }}
              >
                {formatINR(summary.tightestAccountBalance30d)}
              </span>{' '}
              {hi ? 'पर' : 'on'} {formatShortDate(summary.tightestAccountDate30d, language)}.
            </p>
          )}
        </div>

        <div className="mt-8 grid grid-cols-3 gap-3">
          <Stat label={hi ? 'आएगा' : 'Coming in'} value={formatINR(summary.moneyIn30d)} color="var(--color-safe)" />
          <Stat label={hi ? 'जाएगा' : 'Going out'} value={formatINR(summary.moneyOut30d)} color="var(--color-text)" />
          <Stat label={hi ? 'नेट वर्थ' : 'Net worth'} value={formatINR(summary.netWorth)} color="var(--color-text)" />
        </div>

        <button
          type="button"
          onClick={onPlayBriefing}
          className="mt-6 inline-flex h-12 items-center justify-center gap-2 self-start rounded-full bg-[var(--color-btn-primary-bg)] px-6 text-[15px] font-semibold text-[var(--color-btn-primary-ink)] transition-transform hover:scale-[1.02] cursor-pointer"
        >
          <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
          {s.playBriefingButton}
        </button>
      </div>

      {/* 30-day runway chart */}
      <div className="rounded-[24px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)] md:p-8 lg:col-span-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[14px] font-semibold uppercase tracking-[0.12em] text-[var(--color-muted)]">
              {hi ? 'अगले 30 दिन, हर खाता' : 'Next 30 days, every account'}
            </p>
            <p className="mt-2 text-[16px] text-[var(--color-muted)]">
              {hi ? 'लाल लाइन शून्य से नीचे जाती है।' : 'A red line dips below zero before the money arrives.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFamilyMap}
            className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--color-link)] hover:underline cursor-pointer"
          >
            {hi ? 'परिवार का नक्शा' : 'Family map'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {chart && (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} className="mt-5 h-auto w-full" role="img" aria-label="30-day balance per account">
              <defs>
                <linearGradient id="hh-risk-zone" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-risk)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--color-risk)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <rect
                x={PAD_L}
                y={chart.zeroY}
                width={W - PAD_L - PAD_R}
                height={Math.max(0, H - PAD_B - chart.zeroY)}
                fill="url(#hh-risk-zone)"
              />
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={chart.zeroY}
                y2={chart.zeroY}
                stroke="var(--color-border)"
                strokeDasharray="4 5"
              />
              {chart.series.map((sr) => (
                <path
                  key={sr.acc.id}
                  d={sr.path}
                  fill="none"
                  stroke={sr.color}
                  strokeWidth={sr.goesNegative ? 3 : 2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={sr.goesNegative ? 1 : 0.75}
                />
              ))}
              {chart.ticks.map((t) => (
                <text
                  key={t.label}
                  x={t.x}
                  y={H - 6}
                  fill="var(--color-muted)"
                  fontSize="12"
                  textAnchor={t.x < 40 ? 'start' : t.x > W - 40 ? 'end' : 'middle'}
                >
                  {t.label}
                </text>
              ))}
            </svg>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {chart.series.map((sr) => (
                <span key={sr.acc.id} className="inline-flex items-center gap-2 text-[14px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: sr.color }} />
                  <span className="text-[var(--color-text)]">{getAccountLabel(sr.acc, members, language)}</span>
                  {sr.goesNegative && (
                    <span className="font-num font-semibold text-[var(--color-risk)]">{formatINR(sr.low)}</span>
                  )}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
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
