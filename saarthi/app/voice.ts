/* Talk to Saarthi: a floating voice button on every family page.
 * Speech goes straight to Gemini Live using a short-lived token minted by the server
 * (POST /api/live-token); the API key never reaches the browser. Household questions are
 * answered through server-side tools (POST /api/live-tool) over this family's data only.
 * Transcripts are masked before they are shown. */
import {
  connectEphemeralLiveSession,
  fetchLiveServerStatus,
  finalizeTranscript,
  type EphemeralLiveHandle,
} from '../../src/services/liveVoiceClient';
import {
  GaplessPcmPlayer,
  computeRmsLevel,
  createSafeAudioContext,
  downsampleTo16k,
  float32ToPcm16Base64,
} from '../../src/services/liveAudio';
import type { HouseholdSnapshot, Language } from '../../src/types/money';
import { snapshot } from './family-data.js';

const css = `
.sv-fab{position:fixed;right:22px;bottom:22px;z-index:60;display:flex;align-items:center;gap:10px;height:56px;padding:0 20px 0 8px;border:0;border-radius:999px;cursor:pointer;
  font:600 15px/1 var(--font,var(--display,system-ui));color:#0b1020;background:linear-gradient(135deg,#f6cf8a,#f2b65c 55%,#d99a3e);
  box-shadow:0 10px 30px rgba(242,182,92,.28),inset 0 1px 0 rgba(255,255,255,.5);transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s}
.sv-fab:hover{transform:translateY(-2px);box-shadow:0 14px 40px rgba(242,182,92,.38),inset 0 1px 0 rgba(255,255,255,.5)}
.sv-fab:active{transform:scale(.97)}
.sv-fab:focus-visible{outline:2px solid #A9B6F0;outline-offset:3px}
.sv-dot{position:relative;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#0b1020;color:#f2b65c}
.sv-dot::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid rgba(11,16,32,.35);transform:scale(var(--lvl,1));transition:transform .08s linear}
.sv-dot svg{width:20px;height:20px}
.sv-panel{position:fixed;right:22px;bottom:90px;z-index:60;width:min(380px,calc(100vw - 32px));max-height:min(60vh,520px);display:flex;flex-direction:column;
  border-radius:22px;background:rgba(12,16,30,.86);backdrop-filter:blur(18px) saturate(140%);-webkit-backdrop-filter:blur(18px) saturate(140%);
  box-shadow:inset 0 0 0 1px rgba(169,182,240,.18),0 30px 80px rgba(0,0,0,.5);color:#E9EDFB;overflow:hidden;
  transform-origin:100% 100%;animation:sv-in .32s cubic-bezier(.2,.8,.2,1)}
@keyframes sv-in{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
.sv-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px 10px}
.sv-head b{font:600 15px/1.2 var(--font,system-ui)}
.sv-state{font:500 12px/1 var(--mono,ui-monospace,monospace);letter-spacing:.04em;text-transform:uppercase;color:#f2b65c}
.sv-lang{display:flex;gap:4px}
.sv-lang button{min-width:44px;min-height:32px;border:0;border-radius:999px;background:rgba(255,255,255,.06);color:#c9d0ea;font:600 12px var(--font,system-ui);cursor:pointer}
.sv-lang button[aria-pressed=true]{background:#A9B6F0;color:#0b1020}
.sv-log{flex:1;overflow:auto;padding:4px 18px 12px;display:flex;flex-direction:column;gap:10px;font:400 14.5px/1.5 var(--font,system-ui)}
.sv-me,.sv-ai{padding:10px 12px;border-radius:14px;max-width:92%}
.sv-me{align-self:flex-end;background:rgba(169,182,240,.14)}
.sv-ai{align-self:flex-start;background:rgba(242,182,92,.1);box-shadow:inset 0 0 0 1px rgba(242,182,92,.18)}
.sv-tool{align-self:flex-start;font:500 12px/1.3 var(--mono,monospace);color:#9aa3c4}
.sv-hint{color:#9aa3c4;font-size:13.5px}
.sv-hint ul{margin:8px 0 0;padding-left:18px}
.sv-type{display:flex;gap:8px;padding:0 18px 12px}.sv-type input{flex:1;min-width:0;min-height:44px;padding:0 14px;border:0;border-radius:12px;background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(169,182,240,.25);color:#E9EDFB;font:400 16px var(--font,system-ui)}.sv-type input::placeholder{color:#AEB7D4}.sv-type button{min-height:44px;padding:0 16px;border:0;border-radius:12px;background:#f2b65c;color:#0b1020;font:600 14px var(--font,system-ui);cursor:pointer}
.sv-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 18px 16px;border-top:1px solid rgba(169,182,240,.12);font:500 12px/1.3 var(--mono,monospace);color:#9aa3c4}
.sv-foot button{min-height:44px;padding:0 16px;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:#E9EDFB;font:600 14px var(--font,system-ui);cursor:pointer}
@media (prefers-reduced-motion:reduce){.sv-panel{animation:none}.sv-fab,.sv-dot::after{transition:none}}
@media (max-width:1520px){.sv-fab{padding:0 8px}.sv-fab [data-sv-label]{display:none}}
@media (max-width:820px){.sv-fab{right:14px;bottom:calc(78px + env(safe-area-inset-bottom));padding:0 8px}.sv-fab [data-sv-label]{display:none}.sv-panel{right:14px;bottom:calc(144px + env(safe-area-inset-bottom))}}
`;
const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const style = document.createElement('style');
style.textContent = css;
document.head.appendChild(style);

const fab = document.createElement('button');
fab.type = 'button';
fab.className = 'sv-fab';
fab.setAttribute('aria-expanded', 'false');
fab.setAttribute('aria-label', 'Talk to Saarthi');
fab.innerHTML = `<span class="sv-dot">${MIC}</span><span data-sv-label>Talk to Saarthi</span>`;
document.body.appendChild(fab);

let panel: HTMLElement | null = null;
let log: HTMLElement | null = null;
let stateEl: HTMLElement | null = null;
let language: Language = 'en';
let handle: EphemeralLiveHandle | null = null;
let player: GaplessPcmPlayer | null = null;
let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let proc: ScriptProcessorNode | null = null;
let live = false;
let meLine: HTMLElement | null = null;
let aiLine: HTMLElement | null = null;
let meText = '';
let aiText = '';
const snap = (): HouseholdSnapshot => snapshot(language) as unknown as HouseholdSnapshot;

const setState = (t: string) => { if (stateEl) stateEl.textContent = t; };
const add = (cls: string, html: string) => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  log?.appendChild(d);
  log?.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
  return d;
};

function openPanel() {
  if (panel) return;
  panel = document.createElement('section');
  panel.className = 'sv-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Saarthi voice');
  panel.innerHTML = `
    <div class="sv-head"><div><b>Saarthi voice</b><div class="sv-state" data-sv-state aria-live="polite">Starting</div></div>
      <div class="sv-lang" role="group" aria-label="Language"><button type="button" data-l="en" aria-pressed="true">EN</button><button type="button" data-l="hi" aria-pressed="false">हिं</button></div></div>
    <div class="sv-log" data-sv-log aria-live="polite">
      <div class="sv-hint">Ask about your finances or your family's money, in English or Hindi. Try:
        <ul><li>Show me what we owe</li><li>What needs me this week?</li><li>What did we find in the cupboard?</li><li>मम्मी का अगला पेमेंट कब है?</li></ul></div>
    </div>
    <form class="sv-type" data-sv-type><input name="t" autocomplete="off" maxlength="300" aria-label="Type to Saarthi" placeholder="Too noisy? Type here"><button type="submit">Send</button></form>
    <div class="sv-foot"><span>Gemini Live · masked before AI</span><button type="button" data-sv-end>End</button></div>`;
  document.body.appendChild(panel);
  log = panel.querySelector('[data-sv-log]');
  stateEl = panel.querySelector('[data-sv-state]');
  panel.querySelector('[data-sv-type]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const i = (e.target as HTMLFormElement).elements.namedItem('t') as HTMLInputElement, t = i.value.trim();
    if (!t || !handle) return;
    closeTurn(); add('sv-me', esc(t)); handle.sendText(t); i.value = '';
  });
  panel.querySelector('[data-sv-end]')?.addEventListener('click', () => stop());
  panel.querySelectorAll<HTMLButtonElement>('[data-l]').forEach((b) =>
    b.addEventListener('click', () => {
      language = b.dataset.l === 'hi' ? 'hi' : 'en';
      panel?.querySelectorAll('[data-l]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      handle?.sendLanguageHint(language);
    }),
  );
}

function closeTurn() {
  const me = finalizeTranscript(meText);
  const ai = finalizeTranscript(aiText);
  if (meLine && me) meLine.textContent = me;
  if (aiLine && ai) aiLine.textContent = ai;
  meLine = aiLine = null;
  meText = aiText = '';
}

async function start() {
  openPanel();
  fab.setAttribute('aria-expanded', 'true');
  fab.innerHTML = `<span class="sv-dot">${STOP}</span><span data-sv-label>Stop</span>`;
  fab.setAttribute('aria-label', 'Stop talking to Saarthi');
  live = true;
  player = player ?? new GaplessPcmPlayer((speaking) => { if (live && handle) setState(speaking ? 'Speaking' : stream ? 'Listening' : 'Type to ask'); });
  player.prime();
  setState('Connecting to Gemini Live');

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    stream = null;
    add('sv-hint', 'The microphone is off for this page. You can still type, and Saarthi will answer out loud.');
  }

  const status = await fetchLiveServerStatus().catch(() => null);
  if (!status?.ok) {
    setState('Voice unavailable');
    add('sv-hint', 'Gemini Live is not reachable on this server right now. Typed questions still work on the Ask page.');
    return stop(false);
  }

  const outcome = await connectEphemeralLiveSession({
    snapshot: snap(),
    language,
    mode: 'chat',
    getLatestSnapshot: snap,
    getLatestLanguage: () => language,
    callbacks: {
      onInputTranscript: (chunk) => {
        if (aiText) closeTurn();
        meText += chunk;
        meLine = meLine ?? add('sv-me', '');
        meLine.textContent = meText;
      },
      onOutputTranscript: (chunk) => {
        aiText += chunk;
        aiLine = aiLine ?? add('sv-ai', '');
        aiLine.textContent = aiText;
      },
      onAudioChunk: (b64) => player?.enqueueBase64Chunk(b64),
      onInterrupted: () => { player?.interrupt(); closeTurn(); },
      onTurnComplete: closeTurn,
      onToolStart: (names) => add('sv-tool', `Checking ${esc(names.join(', ').replace(/_/g, ' '))}`),
      onToolsDone: () => {},
      onDisconnected: (reason) => { if (live) { setState('Disconnected'); if (reason) add('sv-hint', esc(reason)); stop(false); } },
    },
  });
  if (!outcome.ok) {
    setState('Could not connect');
    add('sv-hint', esc(outcome.reason || 'Gemini Live did not connect. Try again.'));
    return stop(false);
  }
  handle = outcome.handle;
  setState(stream ? 'Listening' : 'Type to ask');
  if (!stream) return;

  ctx = createSafeAudioContext(16000);
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream);
  proc = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  const rate = ctx.sampleRate;
  const dot = fab.querySelector<HTMLElement>('.sv-dot');
  proc.onaudioprocess = (e) => {
    const ch = e.inputBuffer.getChannelData(0);
    dot?.style.setProperty('--lvl', String(1 + Math.min(0.35, computeRmsLevel(ch) * 3)));
    if (handle) handle.sendAudio16kBase64(float32ToPcm16Base64(downsampleTo16k(ch, rate)));
  };
}

function stop(closePanel = true) {
  live = false;
  try { handle?.close(); } catch {}
  handle = null;
  if (proc) proc.onaudioprocess = null;
  try { proc?.disconnect(); } catch {}
  proc = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  void ctx?.close().catch(() => {});
  ctx = null;
  player?.interrupt();
  closeTurn();
  fab.setAttribute('aria-expanded', 'false');
  fab.setAttribute('aria-label', 'Talk to Saarthi');
  fab.innerHTML = `<span class="sv-dot">${MIC}</span><span data-sv-label>Talk to Saarthi</span>`;
  if (closePanel) { panel?.remove(); panel = null; log = null; stateEl = null; }
}

fab.addEventListener('click', () => (live ? stop() : void start()));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel) stop(); });
