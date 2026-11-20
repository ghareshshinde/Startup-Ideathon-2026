import {
  STRINGS,
  formatINR,
  formatShortDate,
  getAccountLabel,
} from '../config/strings';
import type {
  CashflowSummary,
  FamilyAccount,
  FamilyMember,
  Language,
} from '../types/money';

interface CashflowOverviewProps {
  summary: CashflowSummary;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  onOpenFamily: () => void;
  onOpenFamilyMap?: () => void;
}

export function CashflowOverview({
  summary,
  members,
  accounts,
  language,
  onOpenFamily,
}: CashflowOverviewProps) {
  const s = STRINGS[language];

  const tightestAccount = summary.tightestAccountId
    ? accounts.find((a) => a.id === summary.tightestAccountId)
    : undefined;

  const tightestBal = summary.tightestAccountBalance30d;
  const tightestNext7d = summary.tightestAccountNext7dDues;

  // Color rules: red below zero, amber below next 7 days of its dues, plain text otherwise, NEVER green
  const tightestColor =
    tightestBal < 0
      ? 'text-[var(--color-risk)]'
      : tightestNext7d > 0 && tightestBal < tightestNext7d
      ? 'text-[var(--color-soon)]'
      : 'text-[var(--color-text)]';

  const tightestText = tightestAccount
    ? s.tightestAccountLine(
        getAccountLabel(tightestAccount, members, language),
        tightestAccount.last4,
        formatINR(tightestBal),
        formatShortDate(summary.tightestAccountDate30d, language)
      )
    : formatINR(tightestBal);

  return (
    <section
      aria-label={s.next30DaysTitle}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[var(--color-border)]">
        <span className="text-xs font-semibold text-[var(--color-muted)]">
          {s.next30DaysTitle}
        </span>

        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-num text-[var(--color-muted)]">
            {s.allAccountsBalance(formatINR(summary.totalBalance))}
          </span>
          <button
            type="button"
            onClick={onOpenFamily}
            className="font-medium text-[var(--color-link)] hover:underline whitespace-nowrap cursor-pointer"
          >
            {s.editBalancesLink}
          </button>
        </div>
      </div>

      {/* Coming in (30 days) · Going out (30 days) · Tightest account */}
      <div className="grid grid-cols-2 gap-4 pt-3.5 md:grid-cols-12">
        <div className="min-w-0 md:col-span-3">
          <p className="text-xs text-[var(--color-muted)]">
            {s.moneyInLabel}
          </p>
          <p className="font-num mt-1 text-base font-semibold text-[var(--color-safe)] sm:text-lg truncate">
            {formatINR(summary.moneyIn30d)}
          </p>
        </div>

        <div className="min-w-0 md:col-span-3">
          <p className="text-xs text-[var(--color-muted)]">
            {s.moneyOutLabel}
          </p>
          <p className="font-num mt-1 text-base font-semibold text-[var(--color-text)] sm:text-lg truncate">
            {formatINR(summary.moneyOut30d)}
          </p>
        </div>

        <div className="col-span-2 min-w-0 border-t border-[var(--color-border)] pt-3 md:col-span-6 md:border-t-0 md:border-l md:pl-4 md:pt-0">
          <p className="text-xs text-[var(--color-muted)]">
            {s.lowestPointLabel}
          </p>
          <p
            className={`font-num mt-1 text-sm font-semibold sm:text-base leading-snug ${tightestColor}`}
          >
            {tightestText}
          </p>
        </div>
      </div>
    </section>
  );
}
