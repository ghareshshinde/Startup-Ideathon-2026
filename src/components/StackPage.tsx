import { useEffect, useState } from 'react';
import { getUsage, subscribeUsage, type ServiceKey } from '../services/usage';
import type { Language } from '../types/money';

interface Service {
  key: ServiceKey | null;
  name: string;
  en: string;
  hi: string;
}

const SERVICES: Service[] = [
  { key: 'gemini', name: 'Gemini API', en: 'Reads bills, statements and money mail into fields. IDs masked first.', hi: 'बिल, स्टेटमेंट और ईमेल पढ़ता है। नंबर पहले छुपाए जाते हैं।' },
  { key: 'adk', name: 'Agent Development Kit', en: 'The Ask Saarthi agent. It can only call five read-only household tools.', hi: 'सारथी से पूछें एजेंट। सिर्फ़ पाँच पढ़ने वाले टूल।' },
  { key: 'search', name: 'Google Search grounding', en: 'Answers rule questions (fees, deadlines) with sources.', hi: 'नियमों के सवाल स्रोत के साथ।' },
  { key: 'live', name: 'Gemini Live API', en: 'Talk to Saarthi in English or Hindi. Short-lived scoped tokens.', hi: 'अंग्रेज़ी या हिंदी में बात करें।' },
  { key: 'gmail', name: 'Gmail API', en: 'Read-only money mail from the last 6 months.', hi: 'पिछले 6 महीने के पैसे वाले ईमेल, सिर्फ़ पढ़ना।' },
  { key: 'calendar', name: 'Google Calendar API', en: 'Dues on a separate Saarthi calendar. Cannot see your other calendars.', hi: 'अलग Saarthi कैलेंडर पर देय।' },
  { key: 'sheets', name: 'Google Sheets API', en: 'Exports the 30-day plan. Opens only files Saarthi creates.', hi: '30 दिन का प्लान शीट में।' },
  { key: 'firebase', name: 'Firebase Authentication', en: 'Sign in with Google for Gmail, Calendar and Sheets.', hi: 'Google से साइन इन।' },
  { key: null, name: 'Google AI Studio', en: 'Where Saarthi was built and is hosted (Cloud Run).', hi: 'जहाँ सारथी बना और चलता है।' },
];

const FLOW_EN = ['Gmail or upload', 'Mask IDs on device', 'Gemini reads', 'Code checks every account', 'Agent answers', 'You act'];
const FLOW_HI = ['Gmail या अपलोड', 'डिवाइस पर नंबर छुपाना', 'Gemini पढ़ता है', 'कोड हर खाता जाँचता है', 'एजेंट जवाब देता है', 'आप कदम उठाते हैं'];

function ago(ts: number | null, hi: boolean): string {
  if (!ts) return hi ? 'अभी इस्तेमाल नहीं' : 'not used yet';
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return hi ? `${s} सेकंड पहले` : `${s}s ago`;
  return hi ? `${Math.round(s / 60)} मिनट पहले` : `${Math.round(s / 60)}m ago`;
}

export function StackPage({ language }: { language: Language }) {
  const hi = language === 'hi';
  const [, setTick] = useState(0);
  useEffect(() => {
    const unsub = subscribeUsage(() => setTick((t) => t + 1));
    const id = window.setInterval(() => setTick((t) => t + 1), 5000);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);
  const rules = getUsage('rules');

  return (
    <div className="flex flex-col gap-[var(--space-section-gap)]">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text)]">
          {hi ? 'अंदर क्या है' : 'Under the hood'}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {hi
            ? 'हर Google सेवा जो सारथी में सच में जुड़ी है, और इस सत्र में कितनी बार चली।'
            : 'Every Google service actually wired into Saarthi, and how often it ran in this session.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)] text-xs">
        {(hi ? FLOW_HI : FLOW_EN).map((step, i, arr) => (
          <span key={step} className="inline-flex items-center gap-2">
            <span className="rounded-[var(--radius-full)] bg-[var(--color-elevated)] px-3 py-1.5 font-semibold text-[var(--color-text)]">
              {step}
            </span>
            {i < arr.length - 1 && <span className="text-[var(--color-muted)]">→</span>}
          </span>
        ))}
      </div>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SERVICES.map((svc) => {
          const u = svc.key ? getUsage(svc.key) : null;
          return (
            <div key={svc.name} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]">
              <p className="text-sm font-semibold text-[var(--color-text)]">{svc.name}</p>
              <p className="mt-1.5 text-xs text-[var(--color-muted)]">{hi ? svc.hi : svc.en}</p>
              {u && (
                <p className="font-num mt-3 text-xs">
                  <span className="font-semibold text-[var(--color-accent)]">
                    {u.calls} {hi ? 'कॉल' : u.calls === 1 ? 'call' : 'calls'}
                  </span>
                  <span className="text-[var(--color-muted)]"> · {ago(u.last, hi)}</span>
                </p>
              )}
            </div>
          );
        })}
      </section>

      <p className="text-xs text-[var(--color-muted)]">
        {hi
          ? `बिना AI, सिर्फ़ कोड से पढ़े गए: ${rules.calls}। हर ₹ आंकड़ा कोड से गिना जाता है, AI से नहीं।`
          : `Read by code with no AI: ${rules.calls}. Every rupee figure is computed by code, never by AI.`}
      </p>
    </div>
  );
}
