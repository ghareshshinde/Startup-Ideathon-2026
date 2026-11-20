import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Bot,
  CalendarClock,
  Code2,
  Lock,
  Mail,
  ScanText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  Landmark,
  CreditCard,
} from 'lucide-react';
import {
  STRINGS,
  formatINR,
  formatShortDate,
  formatWeekdayShort,
  getAccountLabel,
} from '../config/strings';
import { diffDaysISO } from '../engine/moneyBrain';
import { BrainNetwork } from './BrainNetwork';
import { SaarthiBrand } from './SaarthiBrand';
import type {
  CashflowSummary,
  EvaluatedMoneyItem,
  FamilyAccount,
  FamilyMember,
  GmailSyncProgress,
  GmailSyncStatus,
  Language,
} from '../types/money';

interface LandingPageProps {
  summary: CashflowSummary;
  urgentItems: EvaluatedMoneyItem[];
  evaluatedItems?: EvaluatedMoneyItem[];
  totalItemCount: number;
  members: FamilyMember[];
  accounts: FamilyAccount[];
  language: Language;
  todayISO: string;
  onOpenApp: () => void;
  onHowItWorks: () => void;
  // Gmail props are kept for API compatibility; Gmail lives in Inbox, not on the landing page.
  gmailStatus: GmailSyncStatus;
  gmailEmail: string | null;
  gmailProgress: GmailSyncProgress;
  gmailResumeInSeconds: number;
  gmailHasResumeQueue: boolean;
  voiceOpen: boolean;
  gmailError: string | null;
  onConnectGmail: () => void;
  onReadGmail: () => void;
  onResumeGmail: () => void;
  onDisconnectGmail: () => void;
}

const STEP_ICONS = [ScanText, CalendarClock, Send] as const;
const TRUST_ICONS = [ShieldCheck, Code2, Lock] as const;
const STORY_ICONS = [Landmark, CreditCard] as const;
const STACK_ICONS = [Sparkles, Bot, Search, AudioLines, Mail, Wand2] as const;
const STACK_TINTS = [
  'var(--color-google-blue)',
  'var(--color-google-green)',
  'var(--color-google-yellow)',
  'var(--color-google-red)',
  'var(--color-google-red)',
  'var(--color-google-blue)',
] as const;

const SECTION = 'mx-auto w-full max-w-[1280px] px-5 md:px-12';
const CARD =
  'rounded-[20px] bg-[var(--color-surface)] ring-1 ring-inset ring-[var(--color-border)] transition-shadow duration-300 hover:shadow-[0_0_0_1px_var(--color-border),0_18px_60px_-20px_var(--color-voice-glow-saffron)]';

export function LandingPage({
  summary,
  urgentItems,
  evaluatedItems,
  totalItemCount,
  members,
  accounts,
  language,
  todayISO,
  onOpenApp,
  onHowItWorks,
}: LandingPageProps) {
  const s = STRINGS[language];
  const L = s.landing;
  const topRow = urgentItems[0] ?? null;

  const hasUrgent = urgentItems.length > 0;
  const hasAtRisk = urgentItems.some((ev) => ev.status === 'at_risk');
  let verdict = s.homeEmptyTitle;
  let verdictColor = 'text-[var(--color-text)]';
  if (totalItemCount > 0) {
    if (hasUrgent) {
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
      verdictColor = hasAtRisk ? 'text-[var(--color-risk)]' : 'text-[var(--color-soon)]';
    } else if (summary.allAccountsNonNegative30d) {
      verdict = s.heroAllCovered;
      verdictColor = 'text-[var(--color-safe)]';
    }
  }

  const tightestAccount = summary.tightestAccountId
    ? accounts.find((a) => a.id === summary.tightestAccountId)
    : undefined;
  const tightestLine = tightestAccount
    ? s.tightestAccountLine(
        getAccountLabel(tightestAccount, members, language),
        tightestAccount.last4,
        formatINR(summary.tightestAccountBalance30d),
        formatShortDate(summary.tightestAccountDate30d, language)
      )
    : null;

  const mapItems = evaluatedItems ?? urgentItems;

  const primaryBtn =
    'group inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] font-semibold text-[var(--color-btn-primary-ink)] transition-transform duration-200 hover:scale-[1.02] active:scale-[0.99] cursor-pointer';

  return (
    <div className="landing-root relative overflow-hidden">
      {/* Ambient glow behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-[-10%] h-[720px] w-[720px] rounded-full opacity-[0.16] blur-[120px]"
        style={{ background: 'radial-gradient(circle, var(--color-voice-glow-saffron), transparent 65%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[380px] left-[-15%] h-[560px] w-[560px] rounded-full opacity-[0.10] blur-[120px]"
        style={{ background: 'radial-gradient(circle, var(--color-voice-glow-green), transparent 65%)' }}
      />

      {/* 1. Hero */}
      <section className={`${SECTION} relative grid lg:min-h-[min(calc(100vh-64px),880px)] grid-cols-1 items-center gap-10 py-12 lg:grid-cols-12 lg:gap-8 lg:py-16`}>
        <div className="landing-rise flex flex-col items-start lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-tint)] px-3.5 py-1.5 text-[14px] font-semibold tracking-wide text-[var(--color-voice-glow-saffron)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-voice-glow-saffron)]" />
            {L.eyebrow}
          </span>

          <h1 className="mt-6 text-[clamp(44px,5.6vw,84px)] font-semibold leading-[1.02] tracking-[-0.035em] text-[var(--color-text)] text-balance">
            {L.heroHeadline}
          </h1>

          <p className="mt-6 max-w-[34ch] text-[20px] leading-[1.5] text-[var(--color-muted)] md:text-[22px]">
            {L.heroSubline}
          </p>

          <button type="button" onClick={onOpenApp} className={`${primaryBtn} mt-9 h-[58px] px-8 text-[17px]`}>
            <span>{L.openSaarthiCta}</span>
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onHowItWorks}
            className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] cursor-pointer"
          >
            {L.seeHowLink}
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="landing-rise relative lg:col-span-6" style={{ animationDelay: '120ms' }}>
          <div className="relative">
            <BrainNetwork
              members={members}
              accounts={accounts}
              evaluatedItems={mapItems}
              language={language}
            />
            <span className="pointer-events-none absolute left-2 top-0 inline-flex items-center gap-2 rounded-full bg-[var(--color-neural-glass-bg)] px-3 py-1.5 text-[14px] font-medium text-[var(--color-text)] ring-1 ring-inset ring-[var(--color-neural-glass-border)] backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-safe)] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--color-safe)]" />
              </span>
              {L.mapCaption} · {members.length + accounts.length + mapItems.length}
            </span>
          </div>

          {/* Floating live verdict card from the real engine */}
          {totalItemCount > 0 && (
            <button
              type="button"
              onClick={onOpenApp}
              className="relative z-10 mx-auto -mt-4 block w-full max-w-[440px] rounded-[20px] bg-[var(--color-neural-glass-bg)] p-5 text-left ring-1 ring-inset ring-[var(--color-neural-glass-border)] backdrop-blur-xl transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              <p className={`text-[19px] font-semibold leading-snug tracking-tight ${verdictColor}`}>{verdict}</p>
              {tightestLine && (
                <p className="font-num mt-1.5 text-[14px] text-[var(--color-muted)]">{tightestLine}</p>
              )}
              {topRow && (
                <p className="mt-3 text-[15px] font-medium leading-snug text-[var(--color-text)]">
                  {topRow.actionLine}
                </p>
              )}
              <span className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--color-link)]">
                {L.previewOpenHint}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Two real stories */}
      <section id="stories" className={`${SECTION} scroll-mt-20 py-24 md:py-32`}>
        <h2 className="landing-h2 max-w-[22ch]">{L.storiesTitle}</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            { t: L.storyOneTitle, b: L.storyOneBody },
            { t: L.storyTwoTitle, b: L.storyTwoBody },
          ].map((st, i) => {
            const Icon = STORY_ICONS[i];
            return (
              <article key={st.t} className={`${CARD} p-8 md:p-10`}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-risk-tint)] text-[var(--color-risk)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-6 text-[26px] font-semibold leading-[1.2] tracking-tight text-[var(--color-text)] md:text-[28px]">
                  {st.t}
                </p>
                <p className="mt-3 text-[18px] text-[var(--color-muted)]">{st.b}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. What a miss costs */}
      <section id="cost" className={`${SECTION} scroll-mt-20 py-24 md:py-32`}>
        <h2 className="landing-h2 max-w-[20ch]">{L.costTitle}</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className={`${CARD} p-3 lg:col-span-7`}>
            {L.costRows.map((row, i) => (
              <div
                key={row.label}
                className={`flex items-center justify-between gap-6 px-5 py-6 md:px-7 ${
                  i > 0 ? 'border-t border-[var(--color-border)]' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[19px] font-semibold text-[var(--color-text)]">{row.label}</p>
                  <p className="mt-1 text-[15px] text-[var(--color-muted)]">{row.detail}</p>
                </div>
                <p className="font-num shrink-0 text-[24px] font-semibold text-[var(--color-risk)]">{row.amount}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className={`${CARD} flex flex-1 flex-col justify-center p-8 md:p-10`}>
              <p className="font-num text-[clamp(64px,7vw,96px)] font-semibold leading-none tracking-tight text-[var(--color-risk)]">
                {L.costTotal}
              </p>
              <p className="mt-3 text-[18px] text-[var(--color-muted)]">{L.costTotalLabel}</p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-[20px] bg-[var(--color-safe-tint)] p-7 ring-1 ring-inset ring-[var(--color-safe)]/40">
              <p className="text-[17px] font-medium text-[var(--color-text)]">{L.costSaarthiLabel}</p>
              <p className="font-num text-[40px] font-semibold leading-none text-[var(--color-safe)]">{L.costSaarthiPrice}</p>
            </div>
          </div>
        </div>
        <p className="mt-6 text-[14px] text-[var(--color-muted)]">{L.costFootnote}</p>
      </section>

      {/* 4. How it works */}
      <section id="how-it-works" className={`${SECTION} scroll-mt-20 py-24 md:py-32`}>
        <h2 className="landing-h2">{L.howItWorksHeading}</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {L.steps.map((step, idx) => {
            const Icon = STEP_ICONS[idx];
            return (
              <div key={step.title} className={`${CARD} relative overflow-hidden p-8 md:min-h-[280px] md:p-10`}>
                <span className="font-num pointer-events-none absolute -right-2 -top-6 text-[132px] font-semibold leading-none text-[var(--color-text)] opacity-[0.05]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-accent-tint)] text-[var(--color-voice-glow-saffron)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-8 text-[28px] font-semibold tracking-tight text-[var(--color-text)]">{step.title}</h3>
                <p className="mt-3 text-[18px] leading-relaxed text-[var(--color-muted)]">{step.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Built on Google AI (only services wired in this app) */}
      <section id="google" className={`${SECTION} scroll-mt-20 py-24 md:py-32`}>
        <h2 className="landing-h2">{L.stackTitle}</h2>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {L.stackItems.map((item, idx) => {
            const Icon = STACK_ICONS[idx] ?? Sparkles;
            const tint = STACK_TINTS[idx] ?? 'var(--color-google-blue)';
            return (
              <div key={item.name} className={`${CARD} flex items-center gap-5 p-6`}>
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                  style={{ background: `color-mix(in srgb, ${tint} 16%, transparent)`, color: tint }}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[19px] font-semibold text-[var(--color-text)]">{item.name}</p>
                  <p className="mt-0.5 text-[15px] text-[var(--color-muted)]">{item.role}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Trust */}
      <section id="trust" className={`${SECTION} scroll-mt-20 py-24 md:py-32`}>
        <h2 className="landing-h2">{L.trustTitle}</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {L.trustItems.map((label, idx) => {
            const Icon = TRUST_ICONS[idx];
            return (
              <div key={label} className={`${CARD} p-8`}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-safe-tint)] text-[var(--color-safe)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-6 text-[21px] font-semibold leading-snug text-[var(--color-text)]">{label}</p>
                <p className="mt-2 text-[17px] leading-relaxed text-[var(--color-muted)]">{L.trustBodies[idx]}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Close */}
      <section className={`${SECTION} py-28 text-center md:py-36`}>
        <h2 className="mx-auto max-w-[18ch] text-[clamp(36px,4.4vw,56px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[var(--color-text)]">
          {L.closeTitle}
        </h2>
        <button type="button" onClick={onOpenApp} className={`${primaryBtn} mt-10 h-[58px] px-9 text-[17px]`}>
          <span>{L.openSaarthiCta}</span>
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </section>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className={`${SECTION} grid grid-cols-2 gap-10 py-14 md:grid-cols-4`}>
          <div className="col-span-2 md:col-span-1">
            <SaarthiBrand language={language} size="sm" />
            <p className="mt-4 max-w-[28ch] text-[15px] leading-relaxed text-[var(--color-muted)]">
              {language === 'hi'
                ? 'भारतीय परिवारों के लिए AI मनी ब्रेन। सारथी तैयार करता है, फ़ैसला आपका।'
                : 'The AI money brain for Indian families. Saarthi prepares; you decide.'}
            </p>
          </div>
          {[
            {
              title: language === 'hi' ? 'प्रोडक्ट' : 'Product',
              items: language === 'hi' ? ['होम', 'परिवार का नक्शा', 'इनबॉक्स', 'सारथी से पूछें'] : ['Home', 'Family map', 'Inbox', 'Ask Saarthi'],
            },
            {
              title: language === 'hi' ? 'भरोसा' : 'Trust',
              items:
                language === 'hi'
                  ? ['AI से पहले मास्किंग', 'डिवाइस पर PII वॉल्ट', 'कोड से गिने आंकड़े', 'पैसा कभी नहीं हिलता']
                  : ['Masked before AI', 'On-device PII vault', 'Numbers decided by code', 'Never moves money'],
            },
            {
              title: language === 'hi' ? 'बना है' : 'Built with',
              items: ['Gemini', 'Agent Development Kit', 'Gemini Live API', 'Google AI Studio'],
            },
          ].map((col) => (
            <div key={col.title}>
              <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--color-muted)]">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.items.map((it) => (
                  <li key={it}>
                    <button
                      type="button"
                      onClick={col.title === 'Product' || col.title === 'प्रोडक्ट' ? onOpenApp : undefined}
                      className="text-left text-[15px] text-[var(--color-text)] opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
                    >
                      {it}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className={`${SECTION} flex flex-col items-start justify-between gap-2 border-t border-[var(--color-border)] py-6 text-[14px] text-[var(--color-muted)] sm:flex-row sm:items-center`}>
          <span>© 2026 Saarthi · {language === 'hi' ? 'भारत में बना' : 'Made in India'}</span>
          <span>{L.footerAttribution}</span>
        </div>
      </footer>
    </div>
  );
}
