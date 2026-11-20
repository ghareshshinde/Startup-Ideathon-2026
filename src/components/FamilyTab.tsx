import { ArrowUpRight } from 'lucide-react';
import { STRINGS, formatINR, getAccountLabel } from '../config/strings';
import { memberInvolvesItem } from '../engine/moneyBrain';
import { FamilyMap } from './FamilyMap';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  Language,
} from '../types/money';

interface FamilyTabProps {
  members: FamilyMember[];
  accounts: FamilyAccount[];
  evaluatedItems: EvaluatedMoneyItem[];
  summary: CashflowSummary;
  language: Language;
  todayISO: string;
  focusedItemId: string | null;
  onClearFocusedItem: () => void;
  onUpdateAccountBalance: (accountId: string, newBalance: number) => void;
  onSelectMemberFilter: (memberId: string) => void;
}

export function FamilyTab({
  members,
  accounts,
  evaluatedItems,
  summary,
  language,
  todayISO,
  focusedItemId,
  onClearFocusedItem,
  onUpdateAccountBalance,
  onSelectMemberFilter,
}: FamilyTabProps) {
  const s = STRINGS[language];

  return (
    <div className="flex flex-col gap-[var(--space-section-gap)]">
      {/* Live D3 v7 Family Money Map at the top of Family tab */}
      <FamilyMap
        members={members}
        accounts={accounts}
        evaluatedItems={evaluatedItems}
        summary={summary}
        language={language}
        todayISO={todayISO}
        focusedItemId={focusedItemId}
        onClearFocusedItem={onClearFocusedItem}
      />

      {/* One card per member */}
      <section className="grid grid-cols-1 gap-[var(--space-card-gap)] lg:grid-cols-2">
        {members.map((member) => {
          const memberAccounts = accounts.filter((a) => a.holderId === member.id);
          const memberItems = evaluatedItems.filter((ev) =>
            memberInvolvesItem(member.id, ev.item, accounts)
          );

          return (
            <article
              key={member.id}
              className="flex flex-col rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]"
            >
              {/* Member header (tappable to filter Home to this member) */}
              <button
                type="button"
                onClick={() => onSelectMemberFilter(member.id)}
                aria-label={s.viewMemberOnHome(member.name)}
                className="flex min-h-[var(--space-touch-min)] w-full items-center justify-between gap-3 text-left transition-opacity hover:opacity-90 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-full)] border border-[var(--color-border)] bg-[var(--color-elevated)] text-sm font-semibold text-[var(--color-accent)]">
                    {member.initials}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-[var(--color-text)]">
                      {member.name}
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      {s.relations[member.relationKey]}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-link)] whitespace-nowrap shrink-0">
                  <span>{s.tabs.home}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>

              {/* Member's bank accounts with inline editable balance */}
              <div className="mt-3.5 border-t border-[var(--color-border)] pt-3">
                <p className="mb-2 text-xs font-medium text-[var(--color-muted)]">
                  {s.memberAccountsHeading}
                </p>

                {memberAccounts.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    {s.memberNoAccounts}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {memberAccounts.map((acc) => {
                      const accLabel = getAccountLabel(acc, members, language);
                      const accSummary = summary.accountSummaries[acc.id];
                      const isShort = Boolean(
                        accSummary && accSummary.shortfallAmount > 0
                      );

                      return (
                        <div
                          key={acc.id}
                          className="flex items-center justify-between gap-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[var(--color-text)]">
                              {accLabel}{' '}
                              <span className="font-num font-normal text-[var(--color-muted)]">
                                {s.maskedPrefix}
                                {acc.last4}
                              </span>
                            </p>
                            {isShort && accSummary && (
                              <p className="font-num mt-0.5 text-[11px] font-medium text-[var(--color-risk)]">
                                {formatINR(accSummary.lowestBalance30d)}
                              </p>
                            )}
                          </div>

                          <label className="flex min-h-[36px] items-center rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 shrink-0">
                            <span className="font-num text-xs text-[var(--color-muted)] select-none">
                              {s.currencySymbol}
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={s.editAccountBalanceAria(accLabel)}
                              value={String(acc.balance)}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/[^\d]/g, '');
                                const parsed = digits === '' ? 0 : Number(digits);
                                onUpdateAccountBalance(
                                  acc.id,
                                  Number.isFinite(parsed) ? parsed : 0
                                );
                              }}
                              className="font-num w-20 bg-transparent pl-1 text-right text-xs font-semibold text-[var(--color-text)] focus:outline-none"
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Items this member owns or pays */}
              <div className="mt-3.5 border-t border-[var(--color-border)] pt-3">
                <p className="mb-2 text-xs font-medium text-[var(--color-muted)]">
                  {s.memberItemsHeading}
                </p>

                {memberItems.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    {s.memberNoItems}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {memberItems.map((ev) => {
                      const amt =
                        ev.item.category === 'Insurance' &&
                        ev.item.premium !== undefined
                          ? ev.item.premium
                          : ev.item.amount;
                      const dotClass =
                        ev.status === 'at_risk'
                          ? 'bg-[var(--color-risk)]'
                          : ev.status === 'due_soon'
                          ? 'bg-[var(--color-soon)]'
                          : ev.item.category === 'Income'
                          ? 'bg-[var(--color-safe)]'
                          : 'bg-[var(--color-muted)]';

                      return (
                        <li
                          key={ev.item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 rounded-[var(--radius-full)] shrink-0 ${dotClass}`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-[var(--color-text)]">
                              {ev.displayTitle}
                            </span>
                          </span>
                          <span className="font-num font-medium text-[var(--color-muted)] whitespace-nowrap shrink-0">
                            {formatINR(amt)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
