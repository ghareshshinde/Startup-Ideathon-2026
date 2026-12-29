/* The letter for the bank, insurer, company or person a paper points to. Gemini 4 writes it, plain code
 * checks every figure against the paper, and a person reads, prints or sends it. Nothing goes out by itself. */
import { TODAY } from './family-data.js';
import { authFetch } from './firebase-client.ts';

const css = `.lt{width:min(720px,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:auto;padding:0;border:0;border-radius:24px;background:#0D131F;color:#EDF1F7;box-shadow:inset 0 0 0 1px rgba(237,241,247,.2),0 60px 120px -40px #000;overflow:auto}
.lt::backdrop{background:rgba(2,4,8,.78)}.lt-in{padding:28px}.lt-h{display:flex;justify-content:space-between;gap:16px;align-items:start}.lt-h h2{font-size:24px;font-weight:600;letter-spacing:-.02em;line-height:1.2}.lt-x{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:#131B2A;color:inherit;font-size:22px;cursor:pointer}
.lt-s{margin-top:8px;color:#BAC4D3;font-size:15px;min-height:1.5em}.lt-p{margin:20px 0;padding:28px;border-radius:14px;background:#FBF6EA;color:#1E1A12;white-space:pre-wrap;font:400 16px/1.6 var(--font);min-height:220px;outline-offset:3px}
.lt-a{display:flex;flex-wrap:wrap;gap:10px}.lt-l{display:flex;gap:6px;margin-top:16px}.lt-l button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:#131B2A;color:#DDE4EE;font:500 14px var(--font);cursor:pointer}.lt-l [aria-pressed=true]{background:#EDF1F7;color:#04060B}
@media print{body>*:not(.lt){display:none!important}.lt{position:static;box-shadow:none;background:#fff;width:auto;max-height:none}.lt-h,.lt-s,.lt-a,.lt-l{display:none}.lt-p{padding:0;background:#fff}}`;

export async function openLetter(p) {
  if (!document.getElementById('lt-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'lt-css', textContent: css }));
  const d = document.createElement('dialog'); d.className = 'lt'; d.setAttribute('aria-labelledby', 'lt-t');
  d.innerHTML = `<div class="lt-in"><div class="lt-h"><h2 id="lt-t">The letter, ready to sign</h2><button class="lt-x" type="button" aria-label="Close">×</button></div><p class="lt-s" role="status">Saarthi is writing it from the paper</p><div class="lt-l" role="group" aria-label="Language"><button type="button" data-l="en" aria-pressed="true">English</button><button type="button" data-l="hi" aria-pressed="false">हिन्दी</button></div><div class="lt-p" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Letter, you can edit it"></div><div class="lt-a"><button class="b b-main" type="button" data-print>Print</button><button class="b b-line" type="button" data-copy>Copy</button><button class="b b-line" type="button" data-wa>Send to family on WhatsApp</button></div></div>`;
  document.body.append(d); d.showModal(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.lt-x')) d.close(); });
  const $ = (s) => d.querySelector(s), body = $('.lt-p'), say = $('.lt-s'); let text = { en: '', hi: '' }, lang = 'en';
  d.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { text[lang] = body.innerText; lang = b.dataset.l; body.lang = lang; body.textContent = text[lang]; d.querySelectorAll('[data-l]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
  $('[data-print]').addEventListener('click', () => print());
  $('[data-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(body.innerText); say.textContent = 'Copied.'; } catch { say.textContent = 'Select the text and copy it.'; } });
  $('[data-wa]').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(body.innerText), '_blank', 'noopener'));
  try {
    const r = await authFetch('/api/family/letter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ today: TODAY, paper: p.paper }), ensureAuth: true }), j = await r.json();
    if (!r.ok) throw new Error(j.error || 'The letter could not be written. Try again.');
    text = { en: j.en, hi: j.hi }; body.textContent = text[lang];
    say.textContent = j.by ? `Written by ${j.by}. Every figure matches the paper. Read it, change anything, then sign.` : 'The AI was busy, so this is the standard letter with the figures from the paper.';
  } catch (e) { say.textContent = e.message; }
}
