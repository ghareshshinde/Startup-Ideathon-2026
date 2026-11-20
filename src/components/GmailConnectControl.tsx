import { Loader2, Mail, Play, Unlink } from 'lucide-react';
import { STRINGS } from '../config/strings';
import type {
  GmailSyncProgress,
  GmailSyncStatus,
  Language,
} from '../types/money';

interface GmailConnectControlProps {
  variant: 'hero' | 'inbox';
  status: GmailSyncStatus;
  email: string | null;
  progress: GmailSyncProgress;
  hasScanned?: boolean;
  retryAfterSeconds?: number;
  resumeInSeconds?: number;
  hasResumeQueue?: boolean;
  voiceOpen?: boolean;
  error: string | null;
  language: Language;
  onConnect: () => void;
  onReadGmail: () => void;
  onResumeGmail: () => void;
  onDisconnect: () => void;
}

function GoogleMark() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="var(--color-google-blue)"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="var(--color-google-green)"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.3v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="var(--color-google-yellow)"
        d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.61H1.3a12 12 0 0 0 0 10.78l3.99-3.09Z"
      />
      <path
        fill="var(--color-google-red)"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.61l3.99 3.09c.94-2.83 3.59-4.94 6.71-4.94Z"
      />
    </svg>
  );
}

export function GmailConnectControl({
  variant,
  status,
  email,
  progress,
  hasScanned: hasScannedProp,
  retryAfterSeconds: retryAfterProp,
  resumeInSeconds,
  error,
  language,
  onConnect,
  onReadGmail,
  onResumeGmail,
  onDisconnect,
}: GmailConnectControlProps) {
  const s = STRINGS[language];
  const retryAfterSeconds = retryAfterProp ?? resumeInSeconds ?? 0;
  const hasScanned = hasScannedProp ?? progress.scanned > 0;
  const isBusy = status === 'connecting' || status === 'syncing';
  const isPausedQuota = status === 'paused_quota';
  const isPausedVoice = status === 'paused_voice';
  const isPaused = isPausedQuota || isPausedVoice;
  const isConnected = status === 'connected';
  const isLinked = isConnected || isBusy || isPaused;

  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.scanned / progress.total) * 100))
      : 0;

  const summaryLine =
    progress.total > 0
      ? s.gmailProgressDone(
          progress.total,
          progress.moneyEmails,
          progress.itemsFound,
          progress.skipped
        )
      : hasScanned
      ? s.gmailProgressNone
      : s.gmailReadyToReadHint;

  const progressText =
    status === 'connecting'
      ? s.connectingGmailButton
      : status === 'syncing'
      ? progress.total === 0
        ? s.gmailSearchingLabel
        : s.gmailProgressReading(
            progress.total,
            progress.moneyEmails,
            progress.itemsFound,
            progress.skipped
          )
      : isPausedQuota
      ? s.gmailPausedQuota(retryAfterSeconds)
      : isPausedVoice
      ? s.gmailPausedVoice
      : summaryLine;

  const canResume = isPaused && (!isPausedQuota || retryAfterSeconds <= 0);

  if (variant === 'hero') {
    if (status === 'disconnected' || status === 'error') {
      return (
        <div className="inline-flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={onConnect}
            className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GoogleMark />
            <span>{s.connectGmailButton}</span>
          </button>
          {status === 'error' && error && (
            <p className="text-xs text-[var(--color-risk)]">{error}</p>
          )}
        </div>
      );
    }

    if (isBusy) {
      return (
        <div className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs text-[var(--color-text)]">
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-[var(--color-accent)] shrink-0"
            aria-hidden="true"
          />
          <span className="font-num">{progressText}</span>
        </div>
      );
    }

    if (isPaused) {
      return (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-num text-[var(--color-soon)]">
            <GoogleMark />
            <span>{progressText}</span>
          </span>
          <button
            type="button"
            disabled={!canResume}
            onClick={onResumeGmail}
            className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{s.resumeGmailButton}</span>
          </button>
          <button
            type="button"
            onClick={onDisconnect}
            className="min-h-[36px] font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {s.disconnectGmailLink}
          </button>
        </div>
      );
    }

    return (
      <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[var(--color-muted)]">
        <button
          type="button"
          onClick={onReadGmail}
          className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GoogleMark />
          <span>{s.readMyGmailButton}</span>
        </button>

        {hasScanned && (
          <span className="font-num text-[var(--color-text)]">
            {summaryLine}
          </span>
        )}

        <button
          type="button"
          onClick={onDisconnect}
          className="min-h-[36px] font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {s.disconnectGmailLink}
        </button>
      </div>
    );
  }

  // Full Inbox card variant
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <GoogleMark />
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {s.gmailSectionTitle}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            {isLinked && email
              ? s.gmailConnectedAs(email)
              : s.gmailSectionSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(status === 'disconnected' || status === 'error') && (
            <button
              type="button"
              onClick={onConnect}
              className="inline-flex min-h-[var(--space-touch-min)] items-center gap-2 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GoogleMark />
              <span>{s.connectGmailButton}</span>
            </button>
          )}

          {isConnected && (
            <>
              <button
                type="button"
                onClick={onReadGmail}
                className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.readMyGmailButton}</span>
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 px-2 text-xs font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.disconnectGmailLink}</span>
              </button>
            </>
          )}

          {isPaused && (
            <>
              <button
                type="button"
                disabled={!canResume}
                onClick={onResumeGmail}
                className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.resumeGmailButton}</span>
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 px-2 text-xs font-medium text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.disconnectGmailLink}</span>
              </button>
            </>
          )}

          {isBusy && (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex min-h-[var(--space-touch-min)] items-center gap-1.5 px-2 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{s.disconnectGmailLink}</span>
            </button>
          )}
        </div>
      </div>

      {isLinked && (
        <div className="mt-3 border-t border-[var(--color-border)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-2 font-num ${
                isPaused
                  ? 'font-semibold text-[var(--color-soon)]'
                  : 'text-[var(--color-text)]'
              }`}
            >
              {isBusy && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[var(--color-accent)] shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{progressText}</span>
            </span>

            {(status === 'syncing' || isPaused) && progress.total > 0 && (
              <span className="font-num text-[var(--color-muted)]">
                {progress.scanned}/{progress.total}
              </span>
            )}
          </div>

          {isPaused && progress.total > 0 && (
            <p className="mt-1.5 font-num text-xs text-[var(--color-muted)]">
              {summaryLine}
            </p>
          )}

          {!isPaused && progress.skipped > 0 && (
            <p className="mt-1 font-num text-[11px] text-[var(--color-muted)]">
              {s.gmailSkippedNotMoney(progress.skipped)}
            </p>
          )}

          {status === 'syncing' && progress.total > 0 && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--color-elevated)]">
              <div
                className="h-full bg-[var(--color-accent)] transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {status === 'error' && error && (
        <p className="mt-2.5 text-xs text-[var(--color-risk)]">{error}</p>
      )}
    </section>
  );
}
