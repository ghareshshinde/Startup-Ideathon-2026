import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import { STRINGS, formatINR } from '../config/strings';
import { costIfMissed } from '../engine/missCost';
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
    <section aria-label={s.doThisFirstTitle} className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--color-text)] md:text-[28px]">
          {s.doThisFirstTitle}
        </h2>
        <span className="font-num text-[14px] text-[var(--color-muted)]">{urgentItems.length}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {urgentItems.map((ev, idx) => {
          const isExpanded = expandedId === ev.item.id;
          const isMessageOpen = openMessageId === ev.item.id;
          const isRisk = ev.status === 'at_risk';
          const tone = isRisk ? 'var(--color-risk)' : 'var(--color-soon)';
          const toneTint = isRisk ? 'var(--color-risk-tint)' : 'var(--color-soon-tint)';
          const displayAmount =
            ev.item.category === 'Insurance' && ev.item.premium !== undefined
              ? ev.item.premium
              : ev.item.amount;
          const formattedAmount = formatINR(displayAmount);
          const riskTag = ev.riskDetail ? s.formatRiskDetail(ev.riskDetail) : '';
          const explanation = language === 'hi' ? ev.item.explanationHi : ev.item.explanationEn;
          const preparedMessage = s.buildPreparedMessage(ev.displayTitle, formattedAmount, ev.actionLine);

          return (
            <article
              key={ev.item.id}
              className="relative flex flex-col overflow-hidden rounded-[22px] bg-[var(--color-surface)] p-6 ring-1 ring-inset ring-[var(--color-border)]"
            >
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ background: tone }} />
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold"
                    style={{ background: toneTint, color: tone }}
                  >
                    <span className="font-num">{String(idx + 1).padStart(2, '0')}</span>
                    {riskTag && <span>{riskTag}</span>}
                  </span>
                  <h3 className="mt-3 text-[19px] font-semibold leading-snug text-[var(--color-text)]">
                    {ev.displayTitle}
                  </h3>
                  {(() => {
                    const c = costIfMissed(ev);
                    if (!c) return null;
                    const text = c.coverAtRisk
                      ? language === 'hi'
                        ? `${formatINR(c.coverAtRisk)} का कवर खतरे में`
                        : `${formatINR(c.coverAtRisk)} cover at risk`
                      : c.total > 0
                      ? language === 'hi'
                        ? `${formatINR(c.total)} का शुल्क बचाएं`
                        : `Avoid ${formatINR(c.total)} in charges`
                      : null;
                    return text ? (
                      <p className="mt-1.5 text-[14px] font-semibold" style={{ color: tone }}>
                        {text}
                      </p>
                    ) : null;
                  })()}
                </div>
                <p className="font-num shrink-0 text-[26px] font-semibold leading-none text-[var(--color-text)]">
                  {formattedAmount}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[var(--color-elevated)] px-4 py-3.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{ background: toneTint, color: tone }}
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="text-[16px] font-semibold leading-snug text-[var(--color-text)]">{ev.actionLine}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px]">
                {explanation && (
                  <button
                    type="button"
                    onClick={() => handleToggleRow(ev.item.id)}
                    aria-expanded={isExpanded}
                    className="ml-auto inline-flex min-h-[36px] items-center gap-1 text-[var(--color-muted)] hover:text-[var(--color-text)] cursor-pointer"
                  >
                    {s.whyAtRiskLabel}
                    {isExpanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                  </button>
                )}
              </div>

              {isExpanded && explanation && (
                <p className="mt-2 text-[15px] leading-relaxed text-[var(--color-muted)]">{explanation}</p>
              )}

              {isMessageOpen && (
                <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl bg-[var(--color-canvas)] p-4 ring-1 ring-inset ring-[var(--color-border)]">
                  <p className="text-[15px] leading-relaxed text-[var(--color-text)]">{preparedMessage}</p>
                  <button
                    type="button"
                    onClick={() => void handleCopyMessage(ev.item.id, preparedMessage)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-elevated)] px-3.5 text-[14px] font-medium text-[var(--color-text)] cursor-pointer"
                  >
                    {copiedId === ev.item.id ? (
                      <>
                        <Check className="h-4 w-4 text-[var(--color-safe)]" aria-hidden="true" />
                        <span>{s.copiedMessageLabel}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>{s.copyMessageButton}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
