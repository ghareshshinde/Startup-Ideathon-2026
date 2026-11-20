import { STRINGS, UNIFIED_FILTERS } from '../config/strings';
import type { FilterKey, Language } from '../types/money';

interface FilterBarProps {
  activeFilter: FilterKey;
  counts: Record<FilterKey, number>;
  onSelectFilter: (filter: FilterKey) => void;
  language: Language;
}

export function FilterBar({
  activeFilter,
  counts,
  onSelectFilter,
  language,
}: FilterBarProps) {
  const s = STRINGS[language];
  const visibleFilters = UNIFIED_FILTERS.filter((key) => counts[key] > 0);

  if (visibleFilters.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label={s.itemsHeading}
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
    >
      {visibleFilters.map((key) => {
        const isActive = activeFilter === key;
        const count = counts[key];
        const isRiskTab = key === 'at_risk' && count > 0;

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectFilter(key)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-btn)] border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-tint)] text-[var(--color-text)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span>{s.filters[key]}</span>
            <span
              className={`font-num text-xs ${
                isRiskTab
                  ? 'text-[var(--color-risk)] font-semibold'
                  : isActive
                  ? 'text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)]'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
