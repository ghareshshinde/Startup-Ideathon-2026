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
import type {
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
}: InboxTabProps) {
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
