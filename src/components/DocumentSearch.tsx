import { useMemo, useState } from 'react';
import { FileSearch } from 'lucide-react';
import type { Language } from '../types/money';

export interface SearchableDoc {
  id: string;
  name: string;
  text: string; // masked text only
}

interface Hit {
  doc: SearchableDoc;
  passage: string;
  score: number;
}

const STOP = new Set(['the', 'a', 'an', 'is', 'my', 'of', 'to', 'in', 'on', 'for', 'what', 'when', 'how', 'much', 'and', 'do', 'i', 'me', 'is', 'are', 'was', 'which']);

function terms(q: string): string[] {
  return (q.toLowerCase().match(/[a-z0-9ऀ-ॿ]+/g) ?? []).filter((t) => t.length > 1 && !STOP.has(t));
}

/** Splits a document into sentence-sized passages and scores them by matched terms. */
function search(docs: SearchableDoc[], q: string): Hit[] {
  const ts = terms(q);
  if (ts.length === 0) return [];
  const hits: Hit[] = [];
  for (const doc of docs) {
    const passages = doc.text.split(/(?<=[.!?।])\s+/).filter((p) => p.trim().length > 12);
    for (const p of passages) {
      const low = p.toLowerCase();
      let score = 0;
      for (const t of ts) if (low.includes(t)) score += t.length > 3 ? 2 : 1;
      if (score > 0) hits.push({ doc, passage: p.trim(), score });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function DocumentSearch({ docs, language }: { docs: SearchableDoc[]; language: Language }) {
  const hi = language === 'hi';
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const hits = useMemo(() => search(docs, asked), [docs, asked]);

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-card-pad)]">
      <div className="flex items-center gap-2">
        <FileSearch className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-[var(--color-text)]">
          {hi ? 'अपने दस्तावेज़ों से पूछें' : 'Ask your documents'}
        </h2>
        <span className="font-num ml-auto text-xs text-[var(--color-muted)]">
          {docs.length} {hi ? 'दस्तावेज़' : docs.length === 1 ? 'document' : 'documents'}
        </span>
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(q);
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={hi ? 'जैसे: LIC प्रीमियम कब देय है?' : 'e.g. when is the health cover renewal?'}
          className="flex-1 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 py-2 text-sm text-[var(--color-text)]"
        />
        <button
          type="submit"
          className="rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-sm font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer"
        >
          {hi ? 'खोजें' : 'Search'}
        </button>
      </form>
      {asked && (
        <div className="mt-3 space-y-2">
          {hits.length === 0 ? (
            <p className="text-xs text-[var(--color-muted)]">
              {hi ? 'आपके दस्तावेज़ों में यह नहीं मिला।' : 'Nothing about that in your documents yet.'}
            </p>
          ) : (
            hits.map((h, i) => (
              <div key={i} className="rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
                <p className="text-[11px] font-semibold text-[var(--color-muted)]">{h.doc.name}</p>
                <p className="mt-1 text-sm text-[var(--color-text)]">“{h.passage}”</p>
              </div>
            ))
          )}
        </div>
      )}
      <p className="mt-3 text-[11px] text-[var(--color-muted)]">
        {hi
          ? 'आपके डिवाइस पर, सिर्फ़ छुपाए गए टेक्स्ट में खोज। अंश जैसे हैं वैसे दिखाए जाते हैं; रकम कोड से गिनी जाती है।'
          : 'Searched on your device, in masked text only. Passages are quoted as they are; amounts are always worked out by code.'}
      </p>
    </section>
  );
}
