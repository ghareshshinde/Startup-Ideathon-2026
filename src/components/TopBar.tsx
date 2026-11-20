import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Moon, Sun, Users } from 'lucide-react';
import { applyTheme, savedTheme, type ThemeMode } from '../config/theme';
import { STRINGS } from '../config/strings';
import { SaarthiBrand } from './SaarthiBrand';
import type { AppTab, FamilyMember, Language } from '../types/money';

function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(() => savedTheme());
  const next = mode === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        setMode(next);
      }}
      aria-label={next === 'light' ? 'Switch to light theme' : 'Switch to dark theme'}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] cursor-pointer"
    >
      {mode === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

interface TopBarProps {
  mode: 'landing' | 'app';
  activeTab: AppTab;
  unreadCount: number;
  language: Language;
  members: FamilyMember[];
  memberFilterId: string | null;
  onChangeLanguage: (lang: Language) => void;
  onGoLanding: () => void;
  onSelectTab: (tab: AppTab) => void;
  onSelectMemberFilter: (memberId: string | null) => void;
  onOpenFamily: () => void;
  onHowItWorks?: () => void;
}

const APP_TABS: AppTab[] = ['home', 'family', 'inbox', 'ask'];

export function TopBar({
  mode,
  activeTab,
  unreadCount,
  language,
  members,
  memberFilterId,
  onChangeLanguage,
  onGoLanding,
  onSelectTab,
  onSelectMemberFilter,
  onOpenFamily,
  onHowItWorks,
}: TopBarProps) {
  const s = STRINGS[language];
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isSwitcherOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setIsSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSwitcherOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSwitcherOpen]);

  const activeMember = memberFilterId
    ? members.find((m) => m.id === memberFilterId) ?? null
    : null;

  return (
    <header className="sticky top-0 z-30 h-16 w-full border-b border-[var(--color-border)] bg-[var(--color-overlay-header)] backdrop-blur-md">
      <div className="mx-auto flex h-full w-full max-w-[1120px] items-center justify-between gap-3 px-[var(--space-page-x)]">
        {/* Left: Clickable Saarthi mark + wordmark returning to #/ */}
        <button
          type="button"
          onClick={onGoLanding}
          aria-label={s.logoHomeAria}
          className="inline-flex min-h-[40px] items-center rounded-[var(--radius-btn)] py-1 transition-opacity hover:opacity-90 cursor-pointer shrink-0"
        >
          <SaarthiBrand language={language} size="md" />
        </button>

        {/* Center (app mode, >= 768px): Horizontal tabs with 2px saffron active underline */}
        {mode === 'app' && (
          <nav
            aria-label={s.householdName}
            className="hidden md:flex h-full items-stretch gap-1"
          >
            {APP_TABS.map((tab) => {
              const onPage =
                typeof window !== 'undefined' &&
                (window.location.hash === '#/sources' || window.location.hash === '#/stack');
              const isActive = activeTab === tab && !onPage;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onSelectTab(tab)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative inline-flex h-full items-center gap-2 border-b-2 px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[var(--color-logo-grad-0)] text-[var(--color-text)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <span>{s.tabs[tab]}</span>
                  {tab === 'inbox' && unreadCount > 0 && (
                    <span className="font-num inline-flex h-5 min-w-[20px] items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-accent)] px-1.5 text-[11px] font-semibold text-[var(--color-btn-primary-ink)]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
            {[
              ['#/sources', language === 'hi' ? 'स्रोत' : 'Sources'],
              ['#/stack', language === 'hi' ? 'अंदर क्या है' : 'Under the hood'],
            ].map(([href, label]) => {
              const isActive = typeof window !== 'undefined' && window.location.hash === href;
              return (
                <a
                  key={href}
                  href={href}
                  className={`relative inline-flex h-full items-center border-b-2 px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-[var(--color-logo-grad-0)] text-[var(--color-text)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {label}
                </a>
              );
            })}
          </nav>
        )}

        {mode === 'landing' && (
          <nav aria-label="Sections" className="hidden items-center gap-1 lg:flex">
            {(language === 'hi'
              ? [
                  ['how-it-works', 'कैसे काम करता है'],
                  ['cost', 'नुकसान'],
                  ['trust', 'सुरक्षा'],
                  ['google', 'Google AI'],
                ]
              : [
                  ['how-it-works', 'How it works'],
                  ['cost', 'What a miss costs'],
                  ['trust', 'Security'],
                  ['google', 'Built on Google'],
                ]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="rounded-full px-3.5 py-2 text-[15px] font-medium text-[var(--color-muted)] transition-colors hover:bg-[var(--color-elevated)] hover:text-[var(--color-text)] cursor-pointer"
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        {/* Right: Streamlined landing controls OR app family switcher dropdown + EN/HI */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
          {mode === 'landing' ? (
            <>
              {onHowItWorks && (
                <button
                  type="button"
                  onClick={onHowItWorks}
                  className="hidden sm:inline-flex lg:hidden min-h-[38px] items-center px-2.5 text-sm font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] whitespace-nowrap cursor-pointer"
                >
                  {s.landing.howItWorksCta}
                </button>
              )}

              <ThemeToggle />
              <div
                role="group"
                aria-label={s.langToggleAria}
                className="inline-flex items-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`min-h-[34px] min-w-[38px] rounded-[var(--radius-btn)] px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === 'en'
                      ? 'bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {s.langEn}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('hi')}
                  aria-pressed={language === 'hi'}
                  className={`min-h-[34px] min-w-[44px] rounded-[var(--radius-btn)] px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === 'hi'
                      ? 'bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {s.langHi}
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelectTab('home')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--color-btn-primary-bg)] px-5 text-[15px] font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{s.landing.openSaarthiCta}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              {/* Sharma family switcher dropdown */}
              <div ref={switcherRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsSwitcherOpen((open) => !open)}
                  aria-label={s.householdButtonAria}
                  aria-expanded={isSwitcherOpen}
                  aria-haspopup="menu"
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-[var(--radius-btn)] border px-2.5 py-1 transition-colors cursor-pointer ${
                    isSwitcherOpen || activeMember
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-tint)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-accent)]'
                  }`}
                >
                  <span className="hidden sm:inline text-xs font-medium text-[var(--color-text)] whitespace-nowrap">
                    {activeMember ? activeMember.name : s.householdName}
                  </span>

                  <span
                    className="flex items-center -space-x-1.5 shrink-0"
                    aria-hidden="true"
                  >
                    {(activeMember ? [activeMember] : members).map((m) => (
                      <span
                        key={m.id}
                        className="flex h-5 w-5 items-center justify-center rounded-[var(--radius-full)] border border-[var(--color-canvas)] bg-[var(--color-elevated)] text-[9px] font-semibold text-[var(--color-accent)]"
                      >
                        {m.initials}
                      </span>
                    ))}
                  </span>

                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[var(--color-muted)] transition-transform shrink-0 ${
                      isSwitcherOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isSwitcherOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-xl z-40"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-muted)]">
                      {s.switcherMembersHeading}
                    </p>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectMemberFilter(null);
                        setIsSwitcherOpen(false);
                      }}
                      className={`flex w-full min-h-[38px] items-center justify-between gap-2 rounded-[var(--radius-btn)] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        memberFilterId === null
                          ? 'bg-[var(--color-accent-tint)] text-[var(--color-text)]'
                          : 'text-[var(--color-text)] hover:bg-[var(--color-elevated)]'
                      }`}
                    >
                      <span className="truncate">{s.switcherAllFamily}</span>
                      {memberFilterId === null && (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <div className="my-1 border-t border-[var(--color-border)]" />

                    {members.map((member) => {
                      const selected = memberFilterId === member.id;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSelectMemberFilter(member.id);
                            setIsSwitcherOpen(false);
                          }}
                          className={`flex w-full min-h-[38px] items-center justify-between gap-2 rounded-[var(--radius-btn)] px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[var(--color-accent-tint)] text-[var(--color-text)] font-semibold'
                              : 'text-[var(--color-text)] hover:bg-[var(--color-elevated)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="flex h-5 w-5 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-elevated)] text-[9px] font-semibold text-[var(--color-accent)] shrink-0">
                              {member.initials}
                            </span>
                            <span className="truncate">{member.name}</span>
                            <span className="text-[11px] text-[var(--color-muted)] truncate">
                              {s.relations[member.relationKey]}
                            </span>
                          </span>
                          {selected && (
                            <Check
                              className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}

                    <div className="my-1 border-t border-[var(--color-border)]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onOpenFamily();
                        setIsSwitcherOpen(false);
                      }}
                      className="flex w-full min-h-[38px] items-center gap-2 rounded-[var(--radius-btn)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-link)] transition-colors hover:bg-[var(--color-elevated)] cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{s.switcherManageFamily}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Language switcher EN / हिंदी */}
              <ThemeToggle />
              <div
                role="group"
                aria-label={s.langToggleAria}
                className="inline-flex items-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`min-h-[34px] min-w-[38px] rounded-[var(--radius-btn)] px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === 'en'
                      ? 'bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {s.langEn}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('hi')}
                  aria-pressed={language === 'hi'}
                  className={`min-h-[34px] min-w-[44px] rounded-[var(--radius-btn)] px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === 'hi'
                      ? 'bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-ink)]'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {s.langHi}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
