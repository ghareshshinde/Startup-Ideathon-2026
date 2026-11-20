import { Home, Inbox, MessageCircle, Users } from 'lucide-react';
import { STRINGS } from '../config/strings';
import type { AppTab, Language } from '../types/money';

interface NavShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  unreadCount: number;
  language: Language;
}

const TAB_ORDER: AppTab[] = ['home', 'family', 'inbox', 'ask'];

function TabIcon({ tab, isActive }: { tab: AppTab; isActive: boolean }) {
  const cls = `h-5 w-5 shrink-0 ${
    isActive ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
  }`;
  switch (tab) {
    case 'home':
      return <Home className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'family':
      return <Users className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'inbox':
      return <Inbox className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'ask':
      return <MessageCircle className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function DesktopNavRail({
  activeTab,
  onSelectTab,
  unreadCount,
  language,
}: NavShellProps) {
  const s = STRINGS[language];

  return (
    <aside
      aria-label={s.householdName}
      className="hidden md:flex md:w-48 md:shrink-0 md:flex-col md:gap-1 md:sticky md:top-20"
    >
      {TAB_ORDER.map((tab) => {
        const isActive = activeTab === tab;
        return (
          <button
            key={tab}
            type="button"
            onClick={() => onSelectTab(tab)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex min-h-[var(--space-touch-min)] w-full items-center justify-between gap-3 rounded-[var(--radius-btn)] border px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isActive
                ? 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-accent)]'
                : 'border-transparent bg-transparent text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
            }`}
          >
            <span className="flex items-center gap-3">
              <TabIcon tab={tab} isActive={isActive} />
              <span>{s.tabs[tab]}</span>
            </span>

            {tab === 'inbox' && unreadCount > 0 && (
              <span className="font-num text-xs font-semibold text-[var(--color-accent)]">
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </aside>
  );
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  unreadCount,
  language,
}: NavShellProps) {
  const s = STRINGS[language];

  return (
    <nav
      aria-label={s.householdName}
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-overlay-header)] backdrop-blur-md md:hidden"
    >
      <div className="grid h-15 grid-cols-4 items-center">
        {TAB_ORDER.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onSelectTab(tab)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)]'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <TabIcon tab={tab} isActive={isActive} />
                {tab === 'inbox' && unreadCount > 0 && (
                  <span className="font-num absolute -top-1.5 -right-3 text-[10px] font-semibold text-[var(--color-accent)]">
                    {unreadCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                {s.tabs[tab]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
