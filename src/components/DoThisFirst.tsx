import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import { STRINGS, formatINR } from '../config/strings';
import type { EvaluatedMoneyItem, Language } from '../types/money';

interface DoThisFirstProps {
  urgentItems: EvaluatedMoneyItem[];
  language: Language;
  onShowOnMap: (id: string) => void;
}

export function DoThisFirst({
  urgentItems,
  language,
  onShowOnMap,
}: DoThisFirstProps) {
  const s = STRINGS[language];
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (urgentItems.length === 0) return null;

  const handleToggleRow = (id: string) => {
    setExpandedId((curr) => {
      if (curr === id) {
        setOpenMessageId((msgId) => (msgId === id ? null : msgId));
        return null;
      }
      return id;
    });
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      // Clipboard write unavailable in restricted context
    }
  };

  return (
    <section
      aria-label={s.doThisFirstTitle}
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden"
    >
      <div className="border-b border-[var(--color-border)] px-[var(--space-card-pad)] py-2.5">
        <h2 className="text-xs font-semibold text-[var(--color-muted)]">
          {s.doThisFirstTitle}
        </h2>
      </div>

      <div className="divide-y divide-[var(--color-border)]">
        {urgentItems.map((ev) => {
          const isExpanded = expandedId === ev.item.id;
          const isMessageOpen = openMessageId === ev.item.id;
          const dotColor =
            ev.status === 'at_risk'
              ? 'bg-[var(--color-risk)]'
              : 'bg-[var(--color-soon)]';
          const displayAmount =
            ev.item.category === 'Insurance' && ev.item.premium !== undefined
              ? ev.item.premium
              : ev.item.amount;
          const formattedAmount = formatINR(displayAmount);

          const riskTag = ev.riskDetail ? s.formatRiskDetail(ev.riskDetail) : '';
          const explanation =
            language === 'hi' ? ev.item.explanationHi : ev.item.explanationEn;
          const whyLine =
            riskTag && explanation
              ? `${riskTag} ${s.metaSeparator} ${explanation}`
              : riskTag || explanation;

          const preparedMessage = s.buildPreparedMessage(
            ev.displayTitle,
            formattedAmount,
            ev.actionLine
          );

          return (
            <div key={ev.item.id} className="transition-colors">
              <button
                type="button"
                onClick={() => handleToggleRow(ev.item.id)}
                aria-expanded={isExpanded}
                className="flex min-h-[var(--space-touch-min)] w-full items-center justify-between gap-3 px-[var(--space-card-pad)] py-3 text-left transition-colors hover:bg-[var(--color-elevated)] cursor-pointer"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-2 w-2 rounded-[var(--radius-full)] shrink-0 ${dotColor}`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {ev.displayTitle}
                      </span>
                    </div>

                    <span className="font-num text-sm font-semibold text-[var(--color-text)] whitespace-nowrap shrink-0 sm:ml-2">
                      {formattedAmount}
                    </span>
                  </div>

                  <span className="pl-[18px] text-xs font-medium text-[var(--color-accent)] sm:pl-0 sm:text-right">
                    {ev.actionLine}
                  </span>
                </div>

                {isExpanded ? (
                  <ChevronUp
                    className="h-4 w-4 shrink-0 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {isExpanded && (
                <div className="border-t border-[var(--color-border)] bg-[var(--color-elevated)] px-[var(--space-card-pad)] py-3 pl-[calc(var(--space-card-pad)+18px)]">
                  <p className="text-xs text-[var(--color-text)] leading-relaxed">
                    <span className="font-medium text-[var(--color-muted)]">
                      {s.whyAtRiskLabel}:{' '}
                    </span>
                    <span>{whyLine}</span>
                  </p>

                  <p className="mt-1.5 text-xs text-[var(--color-text)] leading-relaxed">
                    <span className="font-medium text-[var(--color-muted)]">
                      {s.suggestedMoveLabel}:{' '}
                    </span>
                    <span className="font-semibold text-[var(--color-accent)]">
                      {ev.actionLine}
                    </span>
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMessageId((curr) =>
                          curr === ev.item.id ? null : ev.item.id
                        )
                      }
                      className="min-h-[32px] font-medium text-[var(--color-link)] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {s.prepareMessageAction}
                    </button>

                    <button
                      type="button"
                      onClick={() => onShowOnMap(ev.item.id)}
                      className="min-h-[32px] font-medium text-[var(--color-link)] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {s.seeItOnMapAction}
                    </button>
                  </div>

                  {isMessageOpen && (
                    <div className="mt-2.5 flex items-start justify-between gap-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
                      <p className="text-xs leading-relaxed text-[var(--color-text)]">
                        {preparedMessage}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyMessage(ev.item.id, preparedMessage)
                        }
                        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-2.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap cursor-pointer"
                      >
                        {copiedId === ev.item.id ? (
                          <>
                            <Check
                              className="h-3.5 w-3.5 text-[var(--color-safe)]"
                              aria-hidden="true"
                            />
                            <span>{s.copiedMessageLabel}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{s.copyMessageButton}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
