import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Trash2,
  ArrowRight,
  RotateCcw,
  MapPin,
} from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  getAccountLabel,
} from '../config/strings';
import { formatRelativeDayText } from '../engine/moneyBrain';
import type {
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  Language,
  RiskStatus,
} from '../types/money';

interface MoneyCardProps {
  evaluated: EvaluatedMoneyItem;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onTogglePaid: () => void;
  onDelete: () => void;
  onAssignAccount: (accountId: string) => void;
  onAssignOwner?: (memberId: string) => void;
  onShowOnMap?: () => void;
}

function getStatusChipStyle(status: RiskStatus): string {
  switch (status) {
    case 'at_risk':
      return 'bg-[var(--color-risk-tint)] text-[var(--color-risk)]';
    case 'due_soon':
      return 'bg-[var(--color-soon-tint)] text-[var(--color-soon)]';
    case 'paid':
      return 'bg-[var(--color-accent-tint)] text-[var(--color-accent)]';
    case 'on_track':
      return 'bg-[var(--color-safe-tint)] text-[var(--color-safe)]';
  }
}

export function MoneyCard({
  evaluated,
  members,
  accounts,
  language,
  isExpanded,
  onToggleExpand,
  onTogglePaid,
  onDelete,
  onAssignAccount,
  onAssignOwner,
  onShowOnMap,
}: MoneyCardProps) {
  const { item, status, riskDetail, actionLine, displayTitle, daysFromToday } =
    evaluated;
  const s = STRINGS[language];
  const explanation = language === 'hi' ? item.explanationHi : item.explanationEn;
  const canMarkPaid = item.category === 'Due' || item.category === 'Insurance';
  const needsAccountPicker = item.accountId === null;
  const needsOwnerPicker = Boolean(item.needsOwnerMatch && onAssignOwner);
  const isFromGmail = item.source === 'gmail';

  const displayAmount =
    item.category === 'Investment' && item.currentValue !== undefined
      ? item.currentValue
      : item.category === 'Liability' && item.outstanding !== undefined
      ? item.outstanding
      : item.category === 'Insurance' && item.premium !== undefined
      ? item.premium
      : item.amount;

  const riskDetailText = riskDetail ? s.formatRiskDetail(riskDetail) : null;
  const relativeDay = formatRelativeDayText(daysFromToday, language);
  const formattedDate = formatShortDate(item.date, language);

  const actionAccentColor =
    status === 'at_risk'
      ? 'text-[var(--color-risk)]'
      : status === 'due_soon'
      ? 'text-[var(--color-soon)]'
      : 'text-[var(--color-accent)]';

  const ownerMember = members.find((m) => m.id === item.ownerMemberId);

  return (
    <article
      id={`card-${item.id}`}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)] transition-colors"
    >
      {/* Top row: Named title (never account numbers) + Large mono amount */}
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-base font-semibold leading-snug text-[var(--color-text)] min-w-0">
          {displayTitle}
        </h3>
        <span className="font-num text-xl font-semibold text-[var(--color-text)] whitespace-nowrap shrink-0">
          {formatINR(displayAmount)}
        </span>
      </div>

      {/* Second row: Date + tinted status chip + optional Gmail API chip */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--color-muted)]">
          <span className="font-num">{formattedDate}</span>
          <span className="mx-1.5" aria-hidden="true">
            {s.metaSeparator}
          </span>
          <span>{relativeDay}</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {isFromGmail && (
            <span className="inline-flex items-center rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-accent)] whitespace-nowrap">
              {s.gmailApiChip}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] px-2 py-0.5 text-xs font-semibold ${getStatusChipStyle(
              status
            )}`}
          >
            <span>{s.statuses[status]}</span>
            {riskDetailText && (
              <>
                <span aria-hidden="true">{s.metaSeparator}</span>
                <span className="font-num">{riskDetailText}</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Gmail sender & date provenance tag (no body stored) */}
      {isFromGmail && (
        <p className="mt-1.5 truncate text-xs text-[var(--color-muted)]">
          {s.fromGmailTag(
            item.gmailSender || item.provider,
            formatShortDate(item.gmailDate || item.date, language)
          )}
        </p>
      )}

      {/* One-tap owner picker when Gmail/extracted item did not match a family member */}
      {needsOwnerPicker && onAssignOwner && (
        <div className="mt-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-2.5">
          <p className="mb-2 text-xs font-medium text-[var(--color-soon)]">
            {s.whoIsThisFor}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {members.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => onAssignOwner(member.id)}
                className="min-h-[36px] rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
              >
                {language === 'hi' ? member.shortLabelHi : member.shortLabelEn}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* One-tap account picker when extracted document did not match a family account */}
      {needsAccountPicker && (
        <div className="mt-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-2.5">
          <p className="mb-2 text-xs font-medium text-[var(--color-soon)]">
            {item.category === 'Income'
              ? s.whichAccountReceives
              : s.whichAccountPays}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onAssignAccount(acc.id)}
                className="min-h-[36px] rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap cursor-pointer"
              >
                {getAccountLabel(acc, members, language)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Deterministic single action line (including cross-account transfers) */}
      <div className="mt-3 flex items-center gap-2 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2.5">
        <ArrowRight
          className={`h-4 w-4 shrink-0 ${actionAccentColor}`}
          aria-hidden="true"
        />
        <span className="text-sm font-medium text-[var(--color-text)]">
          {actionLine}
        </span>
      </div>

      {/* Footer controls: Source & details, Mark paid, Delete */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 text-xs font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isExpanded ? s.hideDetails : s.showDetails}</span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onShowOnMap && status === 'at_risk' && (
            <button
              type="button"
              onClick={onShowOnMap}
              className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 text-xs font-medium text-[var(--color-link)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{s.showOnMapButton}</span>
            </button>
          )}

          {canMarkPaid && (
            <button
              type="button"
              onClick={onTogglePaid}
              className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.isPaid ? (
                <>
                  <RotateCcw
                    className="h-3.5 w-3.5 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <span>{s.markUnpaid}</span>
                </>
              ) : (
                <>
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[var(--color-safe)]"
                    aria-hidden="true"
                  />
                  <span>{s.markPaid}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onDelete}
            aria-label={`${s.deleteItem} ${displayTitle}`}
            className="inline-flex min-h-[var(--space-touch-min)] min-w-[var(--space-touch-min)] items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-2.5 text-xs text-[var(--color-muted)] transition-colors hover:border-[var(--color-risk)] hover:text-[var(--color-risk)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expanded drawer: explanation, member/provider metadata, exact source quotes, category fields */}
      {isExpanded && (
        <div className="mt-2 border-t border-[var(--color-border)] pt-3 text-xs space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-text)]">
                {item.provider}
              </span>
              <span aria-hidden="true">{s.metaSeparator}</span>
              <span>{s.categories[item.category]}</span>
              <span aria-hidden="true">{s.metaSeparator}</span>
              <span>{ownerMember ? ownerMember.name : s.owners[item.owner]}</span>
              <span aria-hidden="true">{s.metaSeparator}</span>
              <span>{s.frequencies[item.frequency]}</span>
            </div>
            <p className="text-sm leading-relaxed text-[var(--color-muted)]">
              {explanation}
            </p>
          </div>

          <div>
            <p className="mb-1.5 font-medium text-[var(--color-muted)]">
              {s.sourceQuotesTitle}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-2.5">
                <span className="block text-[var(--color-muted)]">
                  {s.amountQuoteLabel}
                </span>
                <span className="font-num mt-0.5 block text-[var(--color-text)]">
                  {s.quoteOpen}
                  {item.sourceQuotes.amount}
                  {s.quoteClose}
                </span>
              </div>
              <div className="rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-2.5">
                <span className="block text-[var(--color-muted)]">
                  {s.dateQuoteLabel}
                </span>
                <span className="font-num mt-0.5 block text-[var(--color-text)]">
                  {s.quoteOpen}
                  {item.sourceQuotes.date}
                  {s.quoteClose}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[var(--color-muted)]">
            <span>
              {s.confidenceLabel}{' '}
              <strong className="font-num font-medium text-[var(--color-text)]">
                {Math.round(item.confidence * 100)}
                {s.percentSymbol}
              </strong>
            </span>

            {item.category === 'Income' && item.incomeStatus && (
              <span>
                {s.incomeStatusLabel}{' '}
                <strong className="font-medium text-[var(--color-text)]">
                  {s.incomeStatuses[item.incomeStatus]}
                </strong>
              </span>
            )}

            {item.category === 'Due' && (
              <>
                <span className="text-[var(--color-text)]">
                  {item.autoDebit ? s.autoDebitYes : s.autoDebitNo}
                </span>
                {item.failed && (
                  <span className="font-semibold text-[var(--color-risk)]">
                    {s.bouncedLabel}
                  </span>
                )}
              </>
            )}

            {item.category === 'Investment' && item.currentValue !== undefined && (
              <span>
                {s.currentValueLabel}{' '}
                <strong className="font-num font-medium text-[var(--color-text)]">
                  {formatINR(item.currentValue)}
                </strong>
              </span>
            )}

            {item.category === 'Liability' && (
              <>
                {item.outstanding !== undefined && (
                  <span>
                    {s.outstandingLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {formatINR(item.outstanding)}
                    </strong>
                  </span>
                )}
                {item.interestRate !== undefined && (
                  <span>
                    {s.interestRateLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {item.interestRate}
                      {s.percentSymbol}
                    </strong>
                  </span>
                )}
                {item.emi !== undefined && (
                  <span>
                    {s.emiLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {formatINR(item.emi)}
                    </strong>
                  </span>
                )}
              </>
            )}

            {item.category === 'Insurance' && (
              <>
                {item.cover !== undefined && (
                  <span>
                    {s.coverLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {formatINR(item.cover)}
                    </strong>
                  </span>
                )}
                {item.premium !== undefined && (
                  <span>
                    {s.premiumLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {formatINR(item.premium)}
                    </strong>
                  </span>
                )}
                {item.expiry && (
                  <span>
                    {s.expiryLabel}{' '}
                    <strong className="font-num font-medium text-[var(--color-text)]">
                      {formatShortDate(item.expiry, language)}
                    </strong>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
