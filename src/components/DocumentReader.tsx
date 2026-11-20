import { useEffect, useRef, useState } from 'react';
import { PasswordNeededError, extractStatementText } from '../services/statementText';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { STRINGS } from '../config/strings';
import type { Language, PrivacyReceipt } from '../types/money';

const OFFICIAL_SOURCES = [
  { name: 'MF Central', url: 'https://www.mfcentral.com', what: 'All your mutual funds in one statement (CAS)', whatHi: 'सारे म्यूचुअल फंड एक स्टेटमेंट में (CAS)' },
  { name: 'NSDL CAS', url: 'https://nsdlcas.nsdl.com', what: 'Shares and funds held in demat (NSDL)', whatHi: 'डीमैट में शेयर और फंड (NSDL)' },
  { name: 'CDSL', url: 'https://www.cdslindia.com', what: 'Shares and funds held in demat (CDSL)', whatHi: 'डीमैट में शेयर और फंड (CDSL)' },
  { name: 'EPFO passbook', url: 'https://passbook.epfindia.gov.in', what: 'Your EPF balance and contributions', whatHi: 'आपका EPF बैलेंस और योगदान' },
  { name: 'Income Tax AIS', url: 'https://www.incometax.gov.in', what: 'Income, interest and TDS the tax department sees', whatHi: 'आय, ब्याज और TDS जो टैक्स विभाग देखता है' },
  { name: 'DigiLocker', url: 'https://www.digilocker.gov.in', what: 'Insurance, vehicle and property papers', whatHi: 'बीमा, गाड़ी और प्रॉपर्टी के कागज़' },
  { name: 'CIBIL', url: 'https://www.cibil.com', what: 'Free credit report: every loan and card in your name', whatHi: 'मुफ्त क्रेडिट रिपोर्ट: आपके नाम के सारे लोन और कार्ड' },
];

interface DocumentReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  inputText: string;
  onInputChange: (text: string) => void;
  onRead: () => void;
  isReading: boolean;
  errorMessage: string | null;
  privacyReceipt: PrivacyReceipt | null;
  language: Language;
}

export function DocumentReaderModal({
  isOpen,
  onClose,
  inputText,
  onInputChange,
  onRead,
  isReading,
  errorMessage,
  privacyReceipt,
  language,
}: DocumentReaderModalProps) {
  const s = STRINGS[language];
  const [receiptExpanded, setReceiptExpanded] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [fileNote, setFileNote] = useState<string | null>(null);
  const hi = language === 'hi';

  const loadFile = async (file: File, password?: string) => {
    setFileNote(hi ? 'आपके डिवाइस पर पढ़ रहे हैं…' : 'Reading the file on your device…');
    try {
      const text = await extractStatementText(file, password);
      onInputChange(text);
      setPendingFile(null);
      setPdfPassword('');
      setFileNote(
        hi
          ? `${file.name} से टेक्स्ट निकाला। पढ़ने से पहले नंबर मास्क होंगे।`
          : `Text taken from ${file.name}. Numbers are masked before reading.`
      );
    } catch (err) {
      if (err instanceof PasswordNeededError) {
        setPendingFile(file);
        setFileNote(
          err.wrong
            ? hi ? 'पासवर्ड गलत है।' : 'That password did not work.'
            : hi ? 'यह स्टेटमेंट पासवर्ड से सुरक्षित है।' : 'This statement is password protected.'
        );
      } else {
        setFileNote(hi ? 'यह फ़ाइल नहीं पढ़ी जा सकी।' : 'Could not read this file.');
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const breakdownEntries = privacyReceipt
    ? ([
        ['pan', privacyReceipt.breakdown.pan],
        ['card', privacyReceipt.breakdown.card],
        ['aadhaar', privacyReceipt.breakdown.aadhaar],
        ['phone', privacyReceipt.breakdown.phone],
        ['email', privacyReceipt.breakdown.email],
        ['longNumber', privacyReceipt.breakdown.longNumber],
      ] as const).filter(([, count]) => count > 0)
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={s.addDocumentButton}
      className="fixed inset-0 z-40 flex items-end justify-center md:items-center md:p-4"
    >
      <div
        className="fixed inset-0 bg-[var(--color-backdrop-scrim)] backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[88vh] w-full flex-col rounded-t-[var(--radius-sheet)] border-t border-[var(--color-border)] bg-[var(--color-surface)] md:max-w-lg md:rounded-[var(--radius-card)] md:border">
        {/* Header */}
        <div className="flex flex-col border-b border-[var(--color-border)] px-[var(--space-card-pad)] pt-2.5 pb-3 md:pt-3">
          <div
            className="mx-auto mb-2.5 h-1 w-10 rounded-[var(--radius-full)] bg-[var(--color-border)] md:hidden"
            aria-hidden="true"
          />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              {s.addDocumentButton}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={s.closeSheetAria}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-btn)] text-[var(--color-muted)] hover:text-[var(--color-text)] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-[var(--space-card-pad)] space-y-3.5 pb-6">
          <p className="text-xs text-[var(--color-muted)]">{s.readerSubtitle}</p>

          <div className="rounded-[var(--radius-input)] border border-dashed border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.csv,application/pdf,text/plain,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={isReading}
              className="w-full rounded-[var(--radius-btn)] px-3 py-2 text-sm font-semibold text-[var(--color-link)] hover:underline cursor-pointer"
            >
              {hi ? 'स्टेटमेंट अपलोड करें (PDF, पासवर्ड वाला भी)' : 'Upload a statement (PDF, password-protected too)'}
            </button>
            {pendingFile && (
              <div className="mt-2 flex gap-2">
                <input
                  type="password"
                  value={pdfPassword}
                  onChange={(e) => setPdfPassword(e.target.value)}
                  placeholder={hi ? 'PDF पासवर्ड' : 'PDF password'}
                  autoComplete="off"
                  className="flex-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
                <button
                  type="button"
                  onClick={() => void loadFile(pendingFile, pdfPassword)}
                  className="rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-sm font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer"
                >
                  {hi ? 'खोलें' : 'Unlock'}
                </button>
              </div>
            )}
            {fileNote && <p className="mt-2 text-xs text-[var(--color-muted)]">{fileNote}</p>}
            <p className="mt-1 text-[11px] text-[var(--color-muted)]">
              {hi
                ? 'फ़ाइल और पासवर्ड आपके डिवाइस से बाहर नहीं जाते।'
                : 'The file and its password never leave your device.'}
            </p>
          </div>

          <details className="rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-[var(--color-text)]">
              {hi ? 'आधिकारिक स्टेटमेंट कहाँ से लें' : 'Get your official statements'}
            </summary>
            <p className="mt-1 text-[11px] text-[var(--color-muted)]">
              {hi
                ? 'आप खुद डाउनलोड करें, फिर यहाँ अपलोड करें। सारथी किसी साइट पर आपके लिए लॉगिन नहीं करता।'
                : 'Download it yourself, then upload it here. Saarthi never logs in to any site for you.'}
            </p>
            <ul className="mt-2 space-y-2">
              {OFFICIAL_SOURCES.map((src) => (
                <li key={src.name} className="flex items-start justify-between gap-3 border-t border-[var(--color-border)] pt-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--color-text)]">{src.name}</p>
                    <p className="text-[11px] text-[var(--color-muted)]">{hi ? src.whatHi : src.what}</p>
                  </div>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-xs font-semibold text-[var(--color-link)] hover:underline"
                  >
                    {hi ? 'साइट खोलें' : 'Open site'}
                  </a>
                </li>
              ))}
            </ul>
          </details>

          <textarea
            rows={5}
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={s.pastePlaceholder}
            aria-label={s.pasteAria}
            disabled={isReading}
            className="w-full resize-y rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3 text-sm leading-relaxed text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:outline-none disabled:opacity-60"
          />

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRead}
              disabled={isReading}
              className="flex min-h-[var(--space-touch-min)] flex-1 items-center justify-center gap-2 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--color-btn-primary-ink)] transition-opacity hover:opacity-90 active:scale-[0.99] whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {isReading && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{isReading ? s.readingButton : s.readButton}</span>
            </button>

            {inputText.trim().length > 0 && !isReading && (
              <button
                type="button"
                onClick={() => onInputChange('')}
                className="min-h-[var(--space-touch-min)] rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-4 py-2 text-sm font-medium text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {s.clearInputButton}
              </button>
            )}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-[var(--radius-input)] border border-[var(--color-risk)] bg-[var(--color-risk-tint)] px-3 py-2.5 text-xs text-[var(--color-text)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[var(--color-risk)]"
                  aria-hidden="true"
                />
                <span className="leading-snug">{errorMessage}</span>
              </div>
              {inputText.trim().length > 0 && !isReading && (
                <button
                  type="button"
                  onClick={onRead}
                  className="min-h-[32px] font-semibold text-[var(--color-link)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {s.retryButton}
                </button>
              )}
            </div>
          )}

          {privacyReceipt && (
            <div className="border-t border-[var(--color-border)] pt-3">
              <button
                type="button"
                onClick={() => setReceiptExpanded((prev) => !prev)}
                aria-expanded={receiptExpanded}
                className="flex min-h-[var(--space-touch-min)] w-full items-center justify-between gap-2 text-left text-xs transition-colors hover:text-[var(--color-text)] cursor-pointer"
              >
                <span className="flex items-center gap-2 font-medium text-[var(--color-safe)]">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {privacyReceipt.totalMasked > 0
                      ? s.privacyMaskedSummary(privacyReceipt.totalMasked)
                      : s.privacyNoPii}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--color-link)] whitespace-nowrap shrink-0">
                  <span>
                    {receiptExpanded ? s.privacyHideMasked : s.privacyShowMasked}
                  </span>
                  {receiptExpanded ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              {receiptExpanded && (
                <div className="mt-2 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
                  {breakdownEntries.length > 0 && (
                    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-muted)]">
                      {breakdownEntries.map(([key, count], idx) => (
                        <span key={key} className="inline-flex items-center gap-1.5">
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
                  <pre className="font-num max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--color-text)]">
                    {privacyReceipt.maskedText}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
