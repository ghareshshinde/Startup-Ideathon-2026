import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Mic,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { STRINGS } from '../config/strings';
import { DocumentSearch, type SearchableDoc } from './DocumentSearch';
import type { AskMessage, Language } from '../types/money';

interface AskTabProps {
  messages: AskMessage[];
  isAsking: boolean;
  error: string | null;
  language: Language;
  onSendQuestion: (question: string) => void;
  onClearChat: () => void;
  documents?: SearchableDoc[];
}

export function AskTab({
  messages,
  isAsking,
  error,
  language,
  onSendQuestion,
  onClearChat,
  documents = [],
}: AskTabProps) {
  const s = STRINGS[language];
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isAsking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || isAsking) return;
    setDraft('');
    onSendQuestion(clean);
  };

  return (
    <div className="flex flex-col gap-[var(--space-section-gap)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[var(--color-text)]">
            {s.askTitle}
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            {s.askSubtitle}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{s.askClearChat}</span>
          </button>
        )}
      </div>

      {/* 3 suggestion chips (always accessible, prominent on empty state) */}
      <div className="flex flex-wrap gap-2">
        {s.askSuggestions.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isAsking}
            onClick={() => onSendQuestion(prompt)}
            className="min-h-[var(--space-touch-min)] rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-left text-xs font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation thread */}
      <section className="flex min-h-[260px] flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]">
        {messages.length === 0 && !isAsking ? (
          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <p className="text-sm text-[var(--color-muted)]">
              {s.askEmptyHint}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-[var(--radius-card)] border px-3.5 py-2.5 text-sm leading-relaxed ${
                      isUser
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-tint)] text-[var(--color-text)]'
                        : 'border-[var(--color-border)] bg-[var(--color-elevated)] text-[var(--color-text)]'
                    }`}
                  >
                    {msg.source === 'voice' && (
                      <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[var(--color-muted)]">
                        <Mic className="h-3 w-3" aria-hidden="true" />
                        <span>{s.askVoiceOriginTag}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>

                  {/* Agent & tool trace row directly under assistant answers */}
                  {!isUser && (msg.agentName || msg.usedGoogleSearch) && (
                    <div className="mt-1.5 flex max-w-[92%] flex-wrap items-center gap-x-2 gap-y-1 px-0.5 text-[11px] text-[var(--color-muted)]">
                      {msg.agentName && (
                        <span className="font-num">
                          {s.askTraceAgent(msg.agentName)}
                        </span>
                      )}

                      {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                        <>
                          <span aria-hidden="true">{s.metaSeparator}</span>
                          <span className="font-num">
                            {s.askTraceTools(msg.toolsUsed)}
                          </span>
                        </>
                      )}

                      {msg.usedGoogleSearch && (
                        <>
                          <span aria-hidden="true">{s.metaSeparator}</span>
                          <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] bg-[var(--color-accent-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-accent)]">
                            <Search className="h-3 w-3" aria-hidden="true" />
                            <span>{s.askGoogleSearchChip}</span>
                          </span>
                        </>
                      )}

                      {msg.sources &&
                        msg.sources.length > 0 &&
                        msg.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--color-link)] hover:underline"
                          >
                            <span className="max-w-[200px] truncate">
                              {src.title}
                            </span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isAsking && (
              <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[var(--color-accent)]"
                  aria-hidden="true"
                />
                <span>{s.askThinking}</span>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}

        {error && (
          <p className="mt-2 text-xs text-[var(--color-risk)]">{error}</p>
        )}
      </section>

      {/* Input composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={s.askPlaceholder}
          disabled={isAsking}
          className="min-h-[var(--space-touch-min)] min-w-0 flex-1 bg-transparent px-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isAsking || !draft.trim()}
          aria-label={s.askSendAria}
          className="inline-flex h-[var(--space-touch-min)] min-w-[var(--space-touch-min)] items-center justify-center rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-sm font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
      <DocumentSearch docs={documents} language={language} />
    </div>
  );
}
