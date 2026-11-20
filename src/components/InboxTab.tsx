import { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Shield,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { STRINGS } from '../config/strings';
import { GmailConnectControl } from './GmailConnectControl';
import type { ForgeTest, LearnedRule } from '../engine/ruleForge';
import { formatINR } from '../config/strings';
import type {
  FamilyMember,
  GmailSyncProgress,
  GmailSyncStatus,
  InboxMessage,
  InboxSenderKind,
  Language,
  ReadHistoryEntry,
} from '../types/money';

interface InboxTabProps {
  unreadMessages: InboxMessage[];
  readHistory: ReadHistoryEntry[];
  language: Language;
  todayISO: string;
  onSelectUnreadMessage: (msg: InboxMessage, rawText: string) => void;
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
  members: FamilyMember[];
  familyMessages: InboxMessage[];
  familyRead: Record<string, { name: string; amount: number; date: string; added: boolean; byRule: boolean }>;
  onReadAllFamily: () => void;
  learnedRules: LearnedRule[];
  forgeDraft: { historyId: string; rule: LearnedRule; tests: ForgeTest[] } | null;
  onTeachRule: (historyId: string, maskedText: string) => void;
  onApproveRule: () => void;
  onCancelRule: () => void;
  onDeleteRule: (id: string) => void;
}

function SenderIcon({ kind }: { kind: InboxSenderKind }) {
  switch (kind) {
    case 'insurance':
      return <Shield className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />;
    case 'card':
      return <CreditCard className="h-4 w-4 text-[var(--color-soon)]" aria-hidden="true" />;
    case 'fund':
      return <TrendingUp className="h-4 w-4 text-[var(--color-safe)]" aria-hidden="true" />;
    case 'bank':
      return <Building2 className="h-4 w-4 text-[var(--color-link)]" aria-hidden="true" />;
  }
}

export function InboxTab({
  unreadMessages,
  readHistory,
  language,
  todayISO,
  onSelectUnreadMessage,
  gmailStatus,
  gmailEmail,
  gmailProgress,
  gmailResumeInSeconds,
  gmailHasResumeQueue,
  voiceOpen,
  gmailError,
  onConnectGmail,
  onReadGmail,
  onResumeGmail,
  onDisconnectGmail,
  members,
  familyMessages,
  familyRead,
  onReadAllFamily,
  learnedRules,
  forgeDraft,
  onTeachRule,
  onApproveRule,
  onCancelRule,
  onDeleteRule,
}: InboxTabProps) {
  const hi = language === 'hi';
  const shortDate = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  const unreadFamily = familyMessages.filter((m) => !familyRead[m.id]).length;
  const s = STRINGS[language];
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-[var(--space-section-gap)]">
      {/* Gmail read-only integration card */}
      <GmailConnectControl
        variant="inbox"
        status={gmailStatus}
        email={gmailEmail}
        progress={gmailProgress}
        resumeInSeconds={gmailResumeInSeconds}
        hasResumeQueue={gmailHasResumeQueue}
        voiceOpen={voiceOpen}
        error={gmailError}
        language={language}
        onConnect={onConnectGmail}
        onReadGmail={onReadGmail}
        onResumeGmail={onResumeGmail}
        onDisconnect={onDisconnectGmail}
      />

      {/* Unread money messages */}
      <section>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h1 className="text-base font-semibold tracking-tight text-[var(--color-text)]">
            {s.unreadMessagesHeading}
          </h1>
          <span className="font-num text-xs font-semibold text-[var(--color-accent)]">
            {s.unreadCountTag(unreadMessages.length)}
          </span>
        </div>

        {unreadMessages.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {s.noUnreadTitle}
            </p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              {s.noUnreadBody}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            {unreadMessages.map((msg) => (
              <button
                key={msg.id}
                type="button"
                onClick={() => onSelectUnreadMessage(msg, msg.buildText(todayISO))}
                className="flex min-h-[60px] w-full items-start gap-3 px-[var(--space-card-pad)] py-3 text-left transition-colors hover:bg-[var(--color-elevated)] cursor-pointer"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)]">
                  <SenderIcon kind={msg.senderKind} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                      {language === 'hi' ? msg.senderHi : msg.senderEn}
                    </span>
                    <span className="font-num text-xs text-[var(--color-muted)] whitespace-nowrap shrink-0">
                      {language === 'hi' ? msg.timeHi : msg.timeEn}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--color-muted)]">
                    {language === 'hi' ? msg.previewHi : msg.previewEn}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>


      {/* Messages from your family, grouped by person */}
      <section>
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold tracking-tight text-[var(--color-text)]">
            {hi ? 'आपके परिवार के संदेश' : 'Messages from your family'}
          </h2>
          <button
            type="button"
            onClick={onReadAllFamily}
            disabled={unreadFamily === 0}
            className="rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            {unreadFamily === 0
              ? hi ? 'सब पढ़ लिए' : 'All read'
              : hi ? `सब पढ़ें (${unreadFamily}), बिना AI` : `Read all ${unreadFamily}, no AI`}
          </button>
        </div>
        <div className="space-y-3">
          {members
            .map((mem) => ({ mem, msgs: familyMessages.filter((m) => m.memberId === mem.id) }))
            .filter((g) => g.msgs.length > 0)
            .map(({ mem, msgs }) => (
              <div key={mem.id} className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                <p className="border-b border-[var(--color-border)] px-[var(--space-card-pad)] py-2 text-xs font-semibold text-[var(--color-muted)]">
                  {hi ? mem.shortLabelHi : mem.name}
                </p>
                <div className="divide-y divide-[var(--color-border)]">
                  {msgs.map((msg) => {
                    const done = familyRead[msg.id];
                    return (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => onSelectUnreadMessage(msg, msg.buildText(todayISO))}
                        className="flex w-full items-start gap-3 px-[var(--space-card-pad)] py-3 text-left transition-colors hover:bg-[var(--color-elevated)] cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)]">
                          <SenderIcon kind={msg.senderKind} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-sm ${done ? 'font-medium text-[var(--color-muted)]' : 'font-semibold text-[var(--color-text)]'}`}>
                              {hi ? msg.senderHi : msg.senderEn}
                            </span>
                            <span className="font-num shrink-0 whitespace-nowrap text-xs text-[var(--color-muted)]">
                              {hi ? msg.timeHi : msg.timeEn}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[var(--color-muted)]">
                            {hi ? msg.previewHi : msg.previewEn}
                          </span>
                          {done && (
                            <span className="mt-1 block text-xs text-[var(--color-safe)]">
                              {formatINR(done.amount)} · {shortDate(done.date)} ·{' '}
                              {done.added
                                ? hi ? 'जोड़ा गया' : 'added'
                                : hi ? 'पहले से है' : 'already tracked'}
                              {done.byRule ? (hi ? ' · सीखे नियम से' : ' · by learned rule') : ''}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
        <p className="mt-2 text-[11px] text-[var(--color-muted)]">
          {hi
            ? 'एक संदेश टैप करें तो Gemini पढ़ता है (पहले नंबर छुपाए जाते हैं)। "सब पढ़ें" सिर्फ़ कोड से पढ़ता है।'
            : 'Tap one to read it with Gemini (IDs masked first). "Read all" reads them with code only.'}
        </p>
      </section>

      {/* Rule Forge: formats Saarthi has learned */}
      <section>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-[var(--color-muted)]">
            {hi ? 'सारथी ने सीखे फ़ॉर्मेट' : 'Formats Saarthi has learned'}
          </h2>
          <span className="font-num text-xs text-[var(--color-muted)]">{learnedRules.length}</span>
        </div>
        {learnedRules.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-muted)]">
            {hi
              ? 'पढ़े गए संदेश में "सारथी को यह फ़ॉर्मेट सिखाएँ" दबाएँ। अगली बार वैसा संदेश बिना AI पढ़ा जाएगा।'
              : 'Open a read message below and tap "Teach Saarthi this format". Next time a message like it is read with code, no AI.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            {learnedRules.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-[var(--space-card-pad)] py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--color-text)]">{r.name}</p>
                  <p className="truncate text-[11px] text-[var(--color-muted)]">
                    {r.keywords.join(' + ')} · {hi ? `${r.hits} बार` : `${r.hits} hits`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRule(r.id)}
                  className="shrink-0 text-xs font-semibold text-[var(--color-risk)] hover:underline cursor-pointer"
                >
                  {hi ? 'हटाएँ' : 'Delete'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Read history with per-message privacy receipts */}
      <section>
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-[var(--color-muted)]">
            {s.readHistoryHeading}
          </h2>
          <span className="font-num text-xs text-[var(--color-muted)]">
            {readHistory.length}
          </span>
        </div>

        {readHistory.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-xs text-[var(--color-muted)]">
            {s.readHistoryEmpty}
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            {readHistory.map((entry) => {
              const isOpen = expandedHistoryId === entry.id;
              const breakdownEntries = ([
                ['pan', entry.privacyReceipt.breakdown.pan],
                ['card', entry.privacyReceipt.breakdown.card],
                ['aadhaar', entry.privacyReceipt.breakdown.aadhaar],
                ['phone', entry.privacyReceipt.breakdown.phone],
                ['email', entry.privacyReceipt.breakdown.email],
                ['longNumber', entry.privacyReceipt.breakdown.longNumber],
              ] as const).filter(([, count]) => count > 0);

              return (
                <div key={entry.id} className="px-[var(--space-card-pad)] py-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)]">
                      <SenderIcon kind={entry.senderKind} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                          {language === 'hi' ? entry.senderHi : entry.senderEn}
                        </span>
                        <span className="font-num text-xs text-[var(--color-muted)] whitespace-nowrap shrink-0">
                          {language === 'hi' ? entry.timeHi : entry.timeEn}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">
                        {language === 'hi' ? entry.previewHi : entry.previewEn}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--color-muted)]">
                          {s.readHistoryItems(entry.itemCount)}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHistoryId(isOpen ? null : entry.id)
                          }
                          aria-expanded={isOpen}
                          className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-[var(--color-safe)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="font-num">
                            {s.privacyMaskedCompact(entry.privacyReceipt.totalMasked)}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-3.5 w-3.5 text-[var(--color-link)]" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-[var(--color-link)]" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="mt-2.5 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
                          {breakdownEntries.length > 0 && (
                            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-muted)]">
                              {breakdownEntries.map(([key, count], idx) => (
                                <span
                                  key={key}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  {idx > 0 && (
                                    <span aria-hidden="true">{s.metaSeparator}</span>
                                  )}
                                  <span>{s.privacyFields[key]}</span>
                                  <span className="font-num font-semibold text-[var(--color-accent)]">
                                    {count}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="mb-1 text-xs font-medium text-[var(--color-muted)]">
                            {s.privacySentHeader}
                          </p>
                          <pre className="font-num max-h-36 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--color-text)]">
                            {entry.privacyReceipt.maskedText}
                          </pre>
                          {forgeDraft?.historyId === entry.id ? (
                            <div className="mt-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
                              <p className="text-xs font-semibold text-[var(--color-text)]">
                                {hi ? 'नया नियम' : 'New rule'}: {forgeDraft.rule.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                                {hi ? 'शब्द' : 'Matches'}: {forgeDraft.rule.keywords.join(' + ')}
                              </p>
                              <ul className="mt-2 space-y-1">
                                {forgeDraft.tests.map((t, i) => (
                                  <li key={i} className="flex items-center gap-2 text-[11px]">
                                    <span className={t.pass ? 'text-[var(--color-safe)]' : 'text-[var(--color-risk)]'}>
                                      {t.pass ? '✓' : '✗'}
                                    </span>
                                    <span className="text-[var(--color-muted)]">
                                      {i === 0 ? (hi ? 'मूल संदेश' : 'Original') : `${hi ? 'टेस्ट' : 'Test'} ${i}`}:{' '}
                                      {formatINR(t.expectedAmount)} · {shortDate(t.expectedDate)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              <div className="mt-2.5 flex gap-2">
                                <button
                                  type="button"
                                  onClick={onApproveRule}
                                  disabled={!forgeDraft.tests.every((t) => t.pass)}
                                  className="rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--color-btn-primary-ink)] disabled:opacity-40 cursor-pointer"
                                >
                                  {hi ? 'मंज़ूर करें' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={onCancelRule}
                                  className="px-2 text-xs font-semibold text-[var(--color-muted)] hover:underline cursor-pointer"
                                >
                                  {hi ? 'रद्द करें' : 'Cancel'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onTeachRule(entry.id, entry.privacyReceipt.maskedText)}
                              className="mt-2.5 text-xs font-semibold text-[var(--color-link)] hover:underline cursor-pointer"
                            >
                              {hi ? 'सारथी को यह फ़ॉर्मेट सिखाएँ' : 'Teach Saarthi this format'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
