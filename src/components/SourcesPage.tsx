import { useState } from 'react';
import { OFFICIAL_SOURCES } from '../config/officialSources';
import type { GmailSyncStatus, Language } from '../types/money';

interface SourcesPageProps {
  language: Language;
  gmailStatus: GmailSyncStatus;
  gmailEmail: string | null;
  onConnectGmail: () => void;
  onOpenUpload: () => void;
  onOpenInbox: () => void;
  onPickFromDrive?: () => void;
  driveStatus?: string | null;
}

type Status = 'connected' | 'ready' | 'soon';

function Badge({ status, hi }: { status: Status; hi: boolean }) {
  const map: Record<Status, [string, string, string]> = {
    connected: ['Connected', 'जुड़ा है', 'text-[var(--color-safe)] border-[var(--color-safe)]'],
    ready: ['Ready', 'तैयार', 'text-[var(--color-link)] border-[var(--color-link)]'],
    soon: ['Coming soon', 'जल्द आ रहा है', 'text-[var(--color-muted)] border-[var(--color-border)]'],
  };
  const [en, h, cls] = map[status];
  return (
    <span className={`shrink-0 rounded-[var(--radius-full)] border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {hi ? h : en}
    </span>
  );
}

export function SourcesPage({
  language,
  gmailStatus,
  gmailEmail,
  onConnectGmail,
  onOpenUpload,
  onOpenInbox,
  onPickFromDrive,
  driveStatus,
}: SourcesPageProps) {
  const hi = language === 'hi';
  const [notifyAA, setNotifyAA] = useState(false);
  const gmailOn = gmailStatus !== 'disconnected' && gmailStatus !== 'error' && Boolean(gmailEmail);

  const card = 'rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]';
  const btn = 'rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer';

  return (
    <div className="flex flex-col gap-[var(--space-section-gap)]">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text)]">
          {hi ? 'स्रोत' : 'Sources'}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {hi
            ? 'सारथी कहाँ से पढ़ता है। हर स्रोत पहले नंबर छुपाता है। सारथी किसी साइट पर आपके लिए लॉगिन नहीं करता और पासवर्ड नहीं रखता।'
            : 'Where Saarthi reads from. Every source masks IDs first. Saarthi never logs in to a site for you and never keeps a password.'}
        </p>
      </div>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">Gmail</p>
            <Badge status={gmailOn ? 'connected' : 'ready'} hi={hi} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            {gmailOn
              ? `${hi ? 'सिर्फ़ पढ़ने की अनुमति' : 'Read-only'} · ${gmailEmail}`
              : hi
              ? 'पिछले 6 महीने के पैसे वाले ईमेल, सिर्फ़ पढ़ने की अनुमति।'
              : 'Money mail from the last 6 months, read-only.'}
          </p>
          <button type="button" onClick={gmailOn ? onOpenInbox : onConnectGmail} className={`mt-3 ${btn}`}>
            {gmailOn ? (hi ? 'इनबॉक्स खोलें' : 'Open Inbox') : hi ? 'Gmail जोड़ें' : 'Connect Gmail'}
          </button>
        </div>

        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">{hi ? 'अपलोड' : 'Upload'}</p>
            <Badge status="ready" hi={hi} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            {hi
              ? 'PDF स्टेटमेंट, पासवर्ड वाले भी। फ़ाइल और पासवर्ड आपके डिवाइस पर ही खुलते हैं।'
              : 'PDF statements, password-protected too. The file and its password are opened on your device only.'}
          </p>
          <button type="button" onClick={onOpenUpload} className={`mt-3 ${btn}`}>
            {hi ? 'स्टेटमेंट अपलोड करें' : 'Upload a statement'}
          </button>
        </div>

        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">Google Drive</p>
            <Badge status={onPickFromDrive ? 'ready' : 'soon'} hi={hi} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            {hi
              ? 'सिर्फ़ वही फ़ाइलें जो आप चुनें (drive.file अनुमति)।'
              : 'Only the files you pick (drive.file permission).'}
          </p>
          {onPickFromDrive && (
            <button type="button" onClick={onPickFromDrive} className={`mt-3 ${btn}`}>
              {hi ? 'Drive से चुनें' : 'Pick from Drive'}
            </button>
          )}
          {driveStatus && <p className="mt-2 text-xs text-[var(--color-muted)]">{driveStatus}</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-2.5 text-base font-semibold text-[var(--color-text)]">
          {hi ? 'आधिकारिक स्टेटमेंट खुद डाउनलोड करें' : 'Download official statements yourself'}
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {OFFICIAL_SOURCES.map((src) => (
            <div key={src.name} className={`${card} flex items-start justify-between gap-3`}>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--color-text)]">{src.name}</p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">{hi ? src.whatHi : src.what}</p>
                <p className="mt-1 text-[11px] text-[var(--color-muted)]">
                  {hi
                    ? '1. साइट खोलें  2. अपने लॉगिन से स्टेटमेंट डाउनलोड करें  3. यहाँ अपलोड करें'
                    : '1. Open the site  2. Download the statement with your own login  3. Upload it here'}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--color-link)] hover:underline">
                  {hi ? 'साइट खोलें' : 'Open site'}
                </a>
                <button type="button" onClick={onOpenUpload} className="text-xs font-semibold text-[var(--color-text)] hover:underline cursor-pointer">
                  {hi ? 'अपलोड' : 'Upload'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">Account Aggregator</p>
            <Badge status="soon" hi={hi} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            {hi
              ? 'आपकी सहमति से बैंक और निवेश डेटा, RBI-लाइसेंस वाले Account Aggregator के ज़रिए। लाइसेंस वाला पार्टनर चाहिए।'
              : 'Bank and investment data with your consent, through an RBI-licensed Account Aggregator. Needs a licensed partner.'}
          </p>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--color-text)]">
            <input type="checkbox" checked={notifyAA} onChange={(e) => setNotifyAA(e.target.checked)} />
            {hi ? 'शुरू होने पर बताएँ' : 'Notify me when it is live'}
          </label>
        </div>
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--color-text)]">SMS</p>
            <Badge status="soon" hi={hi} />
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted)]">
            {hi
              ? 'बैंक SMS फ़ोन पर ही पढ़े जाएँगे, Android ऐप में।'
              : 'Bank SMS read on the phone itself, in the Android app.'}
          </p>
        </div>
      </section>
    </div>
  );
}
