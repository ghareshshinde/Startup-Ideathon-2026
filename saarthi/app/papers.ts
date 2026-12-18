/* Paper drawer. The phone spots each new paper itself, takes one still, and the server asks Gemini 4
 * to read it twice. The verdict is plain code (src/engine/paperVerdict.ts). Gemini 4 Live guides the
 * hands and speaks the result; if it can't connect, the browser's own voice reads the same words. */
import './dates';
import { PaperDetector, toGray } from '../../src/engine/paperDetector';
import { answer, judgePaper, paperWorth, rupees, samePaper, totals, type Missing, type PaperFields, type Verdict } from '../../src/engine/paperVerdict';
import { SAMPLE_PAPERS } from '../../src/engine/samplePapers';
import { paperUrl } from '../../src/engine/samplePaperArt';
import { connectEphemeralLiveSession, type EphemeralLiveHandle } from '../../src/services/liveVoiceClient';
import { computeRmsLevel, createSafeAudioContext, downsampleTo16k, float32ToPcm16Base64, GaplessPcmPlayer } from '../../src/services/liveAudio';
import type { HouseholdSnapshot } from '../../src/types/money';
import { googleCalendarUrl } from './calendar-link';
import { ITEMS, MEMBERS, TODAY, snapshot, store } from './family-data.js';
import {
  authFetch,
  deletePaperFromFirestore,
  getCurrentUser,
  mountAuthBadge,
  savePaperToFirestore,
} from './firebase-client.ts';
mountAuthBadge();

type Found = { id: number; paper: PaperFields; verdict: Verdict; readBy: 'gemini' | 'sample'; readers?: string[] };
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const stage = $('[data-stage]'), video = $<HTMLVideoElement>('[data-video]'), still = $<HTMLImageElement>('[data-still]');
const stateEl = $('[data-state]'), capEl = $('[data-caption]'), startBtn = $<HTMLButtonElement>('[data-start]'), muteBtn = $<HTMLButtonElement>('[data-mute]');
let lang: 'en' | 'hi' = 'en';
let found: Found[] = store.get('papers', []);
let nextId = found.reduce((a, f) => Math.max(a, f.id), 0) + 1;
let busy = false, muted = false;

const COPY = {
  en: { off: 'Camera is off', wait: 'Hold a paper in front of the camera', still: 'Hold it still', settling: 'Hold it there', same: 'Got this one. Show the next paper', reading: 'Reading paper with Gemini 4', blocked: 'Camera is blocked. Allow it in the browser, or use a photo.', none: 'No camera found. Use a photo instead.' },
  hi: { off: 'कैमरा बंद है', wait: 'कागज़ कैमरे के सामने रखिए', still: 'थोड़ा स्थिर रखिए', settling: 'बस ऐसे ही', same: 'यह पढ़ लिया। अगला कागज़ दिखाइए', reading: 'Gemini 4 कागज़ पढ़ रहा है', blocked: 'कैमरा बंद है। ब्राउज़र में अनुमति दीजिए, या फ़ोटो चुनिए।', none: 'कैमरा नहीं मिला। फ़ोटो चुनिए।' },
};
const setState = (t: string) => { if (stateEl.textContent !== t) stateEl.textContent = t; };
const tagOf: Record<Verdict['bucket'], [string, string]> = { in: ['tag-ok', 'Coming in'], out: ['tag', 'Going out'], held: ['tag-info', 'Safe'], check: ['tag-warn', 'Check this'], ask: ['tag-warn', "Couldn't read it all"] };
const FIELD: Record<string, string> = { amount: 'Amount', maturityAmount: 'Maturity amount', keyDate: 'Date', lastEntryDate: 'Last entry', units: 'Shares', nominee: 'Nominee' };

const KNOWN = ITEMS.map((i: { name: string; provider: string; amount: number }) => ({ name: i.name, provider: i.provider, amount: i.amount }));
/** The relative who deals with letters and forms: the person using the app. */
const HELPER: string | undefined = MEMBERS.find((m: { relationKey: string }) => m.relationKey === 'you')?.name;
const ASK: Record<Missing, [string, string]> = { amount: ['Amount in rupees', 'रकम, रुपयों में'], maturityAmount: ['Maturity amount in rupees', 'मैच्योरिटी की रकम, रुपयों में'], units: ['Number of shares', 'शेयरों की संख्या'], keyDate: ['Maturity date', 'मैच्योरिटी की तारीख'], lastEntryDate: ['Date of the last entry', 'आख़िरी एंट्री की तारीख'] };
const fixForm = (id: number, m: Missing) => {
  const date = m === 'keyDate' || m === 'lastEntryDate';
  return `<form class="pp-fix" data-fix="${id}" novalidate><label for="fix-${id}">${ASK[m][lang === 'hi' ? 1 : 0]}</label><input class="input" id="fix-${id}" name="v" ${date ? 'type="date"' : 'inputmode="numeric" autocomplete="off"'} aria-describedby="fix-e-${id}"><button class="b b-line" type="submit">${lang === 'hi' ? 'सेव करें' : 'Save'}</button><p class="pp-fix-e" id="fix-e-${id}" role="alert"></p></form>`;
};

/* ---------- list ---------- */
function paint() {
  const t = totals(found.map((f) => f.verdict));
  for (const k of ['check', 'in', 'out', 'held'] as const) $(`[data-t="${k}"]`).textContent = rupees(t[k]);
  $('[data-unpriced]').textContent = t.unpriced ? `Plus ${t.unpriced} paper${t.unpriced > 1 ? 's' : ''} whose value today isn't printed on it` : '';
  $('[data-empty]').hidden = found.length > 0;
  $('[data-save-row]').hidden = !found.length;
  $('[data-list]').innerHTML = [...found].reverse().map(({ id, paper, verdict: v, readBy, readers }) => {
    const quotes = Object.entries(paper.quotes).map(([k, q]) => `<p>${esc(FIELD[k] ?? k)}: “${esc(q)}”</p>`).join('');
    const tag = v.duplicateOf ? ['tag-info', 'Counted once'] : tagOf[v.bucket];
    const showCal = Boolean(paper.keyDate) || v.bucket === 'check' || v.bucket === 'out';
    const calHref = showCal
      ? googleCalendarUrl({
          title: `${v.title}${v.amount === null ? '' : ` (${rupees(v.amount)})`}`,
          dateISO: paper.keyDate || TODAY,
          details: `${v.say} Next step: ${v.next}`,
        })
      : '';
    const calChip = calHref
      ? `<a class="tag tag-info" href="${esc(calHref)}" target="_blank" rel="noopener noreferrer">Add Reminder to Google Calendar</a>`
      : '';
    return `<li><span class="pp-t">${esc(v.title)}</span><span class="mono">${v.amount === null ? '' : esc(rupees(v.amount))}</span>
      <p class="pp-say" lang="${lang}">${esc(lang === 'hi' ? v.sayHi : v.say)}</p>
      ${v.missing ? fixForm(id, v.missing) : v.next === 'Nothing to do.' ? '' : `<p class="pp-next" lang="${lang}"><b>${lang === 'hi' ? 'अगला कदम:' : 'Next:'}</b> ${esc(lang === 'hi' ? v.nextHi ?? v.next : v.next)}</p>`}
      <div class="pp-meta"><span class="tag ${tag[0]}">${esc(tag[1])}</span>${readBy === 'sample' ? '<span class="tag">Saved reading, Gemini not reached</span>' : ''}${readBy === 'gemini' && !paper.unsure.length ? `<span class="tag tag-ok">${readers?.[0] ? `${esc(readers[0])} extraction` : 'Gemini 4 extraction'}</span>` : ''}<span class="tag">Deterministic rules verdict</span>${paper.typed?.length ? '<span class="tag">Typed in by you</span>' : ''}${calChip}${quotes ? `<details><summary>What the paper says</summary>${quotes}</details>` : ''}<button class="pp-x" type="button" data-x="${id}" aria-label="Remove ${esc(v.title)}">Remove</button></div></li>`;
  }).join('');
}
$('[data-list]').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-x]');
  if (!b) return;
  const removedId = Number(b.dataset.x);
  found = found.filter((f) => f.id !== removedId);
  const user = getCurrentUser();
  if (user) void deletePaperFromFirestore(user.uid, removedId).catch(() => {});
  $('[data-save-msg]').textContent = '';
  detector.forget(); paint();
});
$('[data-list]').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement, f = found.find((x) => x.id === Number(form.dataset.fix));
  if (!f?.verdict.missing) return;
  const input = form.elements.namedItem('v') as HTMLInputElement, fixed = answer(f.paper, f.verdict.missing, input.value);
  if (!fixed) {
    form.querySelector('.pp-fix-e')!.textContent = lang === 'hi' ? 'यह ठीक नहीं लग रहा। कागज़ पर जैसा लिखा है, वैसा भरिए।' : "That doesn't look right. Enter it as it is printed on the paper.";
    input.setAttribute('aria-invalid', 'true'); input.focus(); return;
  }
  f.paper = fixed; f.verdict = judgePaper(fixed, TODAY, found.filter((x) => x !== f).map((x) => x.paper), KNOWN, HELPER);
  const user = getCurrentUser();
  if (user) {
    void savePaperToFirestore(user.uid, f.id, {
      paper: f.paper,
      verdict: f.verdict,
      worth: paperWorth(f.paper, f.verdict),
      readBy: f.readBy,
    }).catch(() => {});
  }
  $('[data-save-msg]').textContent = ''; paint(); speak(f.verdict);
});
$('[data-save]').addEventListener('click', async () => {
  store.set('papers', found);
  const user = getCurrentUser();
  if (user) {
    await Promise.all(
      found.map((f) =>
        savePaperToFirestore(user.uid, f.id, {
          paper: f.paper,
          verdict: f.verdict,
          worth: paperWorth(f.paper, f.verdict),
          readBy: f.readBy,
        }).catch(() => {})
      )
    );
  }
  player.interrupt(); window.speechSynthesis?.cancel();
  location.href = 'brain.html'; // the new papers fly into the family money map
});
$('[data-clear]').addEventListener('click', () => {
  const user = getCurrentUser();
  if (user) {
    for (const f of found) void deletePaperFromFirestore(user.uid, f.id).catch(() => {});
  }
  found = []; store.set('papers', found); store.set('mapSeen', []); capEl.textContent = ''; detector.forget();
  document.querySelectorAll('[data-sample]').forEach((b) => b.removeAttribute('data-done'));
  paint();
});

/* ---------- voice ---------- */
let live: EphemeralLiveHandle | null = null;
const player = new GaplessPcmPlayer(() => {});
function speak(v: Verdict) {
  const words = lang === 'hi' ? v.sayHi : v.say;
  capEl.textContent = words; capEl.lang = lang;
  if (muted) return;
  if (live) { live.sendText(`RESULT ${words}`); return; }
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(words.replace(/₹([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} ${lang === 'hi' ? 'रुपये' : 'rupees'}`));
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; u.rate = 1.02;
  speechSynthesis.speak(u);
}
muteBtn.addEventListener('click', () => {
  muted = !muted;
  muteBtn.setAttribute('aria-pressed', String(muted));
  muteBtn.textContent = muted ? 'Voice off' : 'Voice on';
  if (muted) { player.interrupt(); window.speechSynthesis?.cancel(); }
});
document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => b.addEventListener('click', () => {
  lang = b.dataset.lang === 'hi' ? 'hi' : 'en';
  document.querySelectorAll('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  live?.sendLanguageHint(lang);
  if (stage.dataset.mode === 'idle') setState(COPY[lang].off);
  paint();
}));

/* ---------- reading ---------- */
async function read(image: string, sampleId?: string): Promise<boolean> {
  busy = true; stage.dataset.busy = ''; setState(COPY[lang].reading);
  try {
    const r = await authFetch('/api/papers/read', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, sampleId, today: TODAY, seen: found.map((f) => f.paper), known: KNOWN, helper: HELPER }),
      ensureAuth: true,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'That photo could not be read. Try again.');
    if (d.verdict.duplicateOf !== 'drawer') {
      const entry: Found = { id: nextId++, paper: d.paper, verdict: d.verdict, readBy: d.readBy, readers: d.readers };
      found.push(entry);
      const user = getCurrentUser();
      if (user) {
        void savePaperToFirestore(user.uid, entry.id, {
          paper: entry.paper,
          verdict: entry.verdict,
          worth: paperWorth(entry.paper, entry.verdict),
          readBy: entry.readBy,
        }).catch(() => {});
      }
      $('[data-save-msg]').textContent = '';
      paint();
    }
    const last = found[found.length - 1];
    const sameAgain = d.verdict.duplicateOf === 'drawer' && !sampleId && last && samePaper(last.paper, d.paper);
    if (!sameAgain) speak(d.verdict); // the same paper, just held differently, needs no comment
    setState(COPY[lang].same);
    return true;
  } catch (e) {
    setState(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'No connection. Check the internet and try again.');
    setTimeout(() => detector.forget(), 3000); // try the same paper again by itself
    return false;
  } finally { busy = false; delete stage.dataset.busy; }
}
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file is not a photo I can open.')); i.src = src; });
function toJpeg(src: CanvasImageSource, w: number, h: number, max: number, q: number): string {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
async function showStill(src: string, sampleId?: string) {
  if (busy) return false;
  $('[data-idle]').hidden = true; still.hidden = true; still.src = src; void still.offsetWidth; still.hidden = false;
  try { const i = await loadImg(src); return await read(toJpeg(i, i.naturalWidth, i.naturalHeight, 1400, 0.84), sampleId); }
  catch (e) { setState(e instanceof Error ? e.message : 'That file could not be opened.'); return false; }
}

$('[data-thumbs]').innerHTML = SAMPLE_PAPERS.map((s) => `<li><button type="button" data-sample="${s.id}"><img alt="" src="${paperUrl(s.id)}">${esc(s.label)}</button></li>`).join('');
const showSample = async (id: string) => { if (await showStill(paperUrl(id), id)) $(`[data-sample="${id}"]`).setAttribute('data-done', ''); };
document.querySelectorAll<HTMLButtonElement>('[data-sample]').forEach((b) => b.addEventListener('click', () => void showSample(b.dataset.sample!)));
const allBtn = $<HTMLButtonElement>('[data-all]');
allBtn.addEventListener('click', async () => {
  allBtn.disabled = true;
  for (const s of SAMPLE_PAPERS) { await showSample(s.id); await new Promise((r) => setTimeout(r, 1600)); }
  allBtn.disabled = false;
});
$<HTMLInputElement>('[data-file]').addEventListener('change', async (e) => {
  const inp = e.target as HTMLInputElement, f = inp.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f); await showStill(url); inp.value = '';
});

/* ---------- camera ---------- */
const detector = new PaperDetector();
let stream: MediaStream | null = null, timer = 0, frameTimer = 0;
let ctx: AudioContext | null = null, proc: ScriptProcessorNode | null = null;
const small = document.createElement('canvas'); small.width = 48; small.height = 36;
const sg = small.getContext('2d', { willReadFrequently: true })!;

function tick() {
  if (busy || !video.videoWidth) return;
  sg.drawImage(video, 0, 0, 48, 36);
  const s = detector.push(toGray(sg.getImageData(0, 0, 48, 36).data));
  if (s === 'snap') { still.hidden = true; void read(toJpeg(video, video.videoWidth, video.videoHeight, 1400, 0.84)); return; }
  setState(COPY[lang][({ moving: 'still', empty: 'wait', same: 'same', settling: 'settling' } as const)[s]]);
}
async function startLive() {
  const out = await connectEphemeralLiveSession({
    snapshot: snap(), language: lang, mode: 'papers', getLatestSnapshot: snap, getLatestLanguage: () => lang,
    callbacks: {
      onInputTranscript: () => {}, onOutputTranscript: () => {}, onTurnComplete: () => {}, onToolStart: () => {}, onToolsDone: () => {},
      onAudioChunk: (b) => { if (!muted) player.enqueueBase64Chunk(b); },
      onInterrupted: () => player.interrupt(),
      onDisconnected: () => { live = null; },
    },
  });
  if (!out.ok || !stream) { if (out.ok) out.handle.close(); return; }
  live = out.handle;
  frameTimer = window.setInterval(() => { if (live && video.videoWidth) live.sendVideoFrame(toJpeg(video, video.videoWidth, video.videoHeight, 768, 0.6).split(',')[1]); }, 2500);
  if (!stream.getAudioTracks().length) return;
  ctx = createSafeAudioContext(16000); void ctx.resume().catch(() => {});
  const rate = ctx.sampleRate, mute = ctx.createGain(); mute.gain.value = 0;
  proc = ctx.createScriptProcessor(4096, 1, 1);
  ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  proc.onaudioprocess = (e) => { const ch = e.inputBuffer.getChannelData(0); if (computeRmsLevel(ch) >= 0) live?.sendAudio16kBase64(float32ToPcm16Base64(downsampleTo16k(ch, rate))); };
}
const snap = (): HouseholdSnapshot => ({ ...snapshot(lang), papers: found.map(({ verdict: v }) => ({ title: v.title, amount: v.amount === null ? null : rupees(v.amount), state: v.duplicateOf ? 'counted once' : tagOf[v.bucket][1], say: v.say, next: v.next })) }) as unknown as HouseholdSnapshot;

async function start() {
  startBtn.disabled = true; player.prime();
  const want = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };
  try {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: want, audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { stream = await navigator.mediaDevices.getUserMedia({ video: want }); }
  } catch (e) {
    setState(e instanceof DOMException && e.name === 'NotFoundError' ? COPY[lang].none : COPY[lang].blocked);
    startBtn.disabled = false; return;
  }
  video.srcObject = new MediaStream(stream.getVideoTracks()); await video.play().catch(() => {});
  $('[data-idle]').hidden = true; still.hidden = true; stage.dataset.mode = 'live';
  startBtn.disabled = false; startBtn.textContent = 'Stop camera';
  timer = window.setInterval(tick, 250);
  void startLive();
}
function stopCamera() {
  clearInterval(timer); clearInterval(frameTimer);
  try { live?.close(); } catch { /* already closed */ }
  live = null; if (proc) proc.onaudioprocess = null; proc = null; void ctx?.close().catch(() => {}); ctx = null;
  stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null;
  player.interrupt(); window.speechSynthesis?.cancel(); detector.forget();
  stage.dataset.mode = 'idle'; startBtn.textContent = 'Start camera'; setState(COPY[lang].off); $('[data-idle]').hidden = !still.hidden;
}
startBtn.addEventListener('click', () => (stream ? stopCamera() : void start()));
window.addEventListener('pagehide', () => { if (stream) stopCamera(); });
paint();
