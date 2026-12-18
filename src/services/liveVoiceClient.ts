import { GoogleGenAI, type LiveServerMessage } from '@google/genai';
import { maskSensitiveData } from '../engine/masker';
import { authFetch } from '../../saarthi/app/firebase-client.ts';
import type { HouseholdSnapshot, Language } from '../types/money';

export interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

export interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
  message?: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface LiveServerStatus {
  model: string | null;
  ok: boolean;
  reason: string | null;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

export function getBrowserSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Sanitizes a streaming transcription fragment without trimming or stripping
 * leading/trailing spaces so word boundaries stay intact across fragments.
 */
export function sanitizeTranscriptFragment(text: string): string {
  if (!text) return '';
  const piiSafe = maskSensitiveData(text).maskedText;
  return piiSafe
    .replace(/(?:••|xx|x{2,4}|\*{2,4})\s*\d{4}\b/gi, '')
    .replace(
      /\b(?:ending\s+(?:in\s+)?|account\s+(?:number\s+)?|a\/c\s*(?:no\.?\s*)?)\d{4,}\b/gi,
      ''
    );
}

/**
 * Collapses double spaces only when joining/finalizing a completed transcript turn.
 */
export function finalizeTranscript(raw: string): string {
  return raw.replace(/ {2,}/g, ' ').trim();
}

/**
 * Strips any account numbers, masked last-4 digits, or PII before speaking/displaying
 * a complete (non-streaming) sentence.
 */
export function stripAccountNumbersForSpeech(text: string): string {
  return sanitizeTranscriptFragment(text).replace(/\s{2,}/g, ' ').trim();
}

/**
 * Detects when Saarthi declines a request because the asked data belongs to
 * someone outside the Sharma family, so the UI can show the lock chip.
 */
export function isPrivacyRefusal(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;
  return (
    /\bonly\b.{0,36}\b(?:sharma|your)\s+family\b/i.test(normalized) ||
    /\b(?:don'?t|do\s+not|cannot|can'?t|no)\s+(?:have\s+)?access\s+to\b/i.test(
      normalized
    ) ||
    /\boutside\s+(?:the\s+)?(?:sharma|your)\s+family\b/i.test(normalized) ||
    /\b(?:neighbour|neighbor|other\s+(?:family|families|household|households|people'?s))\b.{0,50}\b(?:cannot|can'?t|don'?t|not|only|private|access|help)\b/i.test(
      normalized
    ) ||
    /\b(?:cannot|can'?t|don'?t|unable\s+to)\b.{0,40}\b(?:neighbour|neighbor|other\s+(?:family|household)|private)\b/i.test(
      normalized
    ) ||
    /केवल\s+(?:शर्मा|आपके)\s+परिवार/.test(normalized) ||
    /सिर्फ\s+(?:शर्मा|आपके)\s+परिवार/.test(normalized) ||
    /(?:अन्य|दूसरे|बाहरी)\s+(?:परिवार|लोगों|पड़ोसी)/.test(normalized) ||
    /पड़ोसी.{0,45}(?:डेटा|जानकारी|खात|नहीं|केवल)/.test(normalized) ||
    /(?:डेटा|जानकारी).{0,32}(?:उपलब्ध\s+नहीं|पहुंच\s+नहीं|एक्सेस\s+नहीं|नहीं\s+है)/.test(
      normalized
    )
  );
}

/**
 * Logs the real reason for any voice failure in one clean line.
 * Never logs tokens, audio buffers, or transcript text.
 */
export function logVoiceFailure(stage: string, err: unknown): void {
  let raw = '';
  if (err instanceof Error) {
    raw =
      err.name && err.message && !err.message.includes(err.name)
        ? `${err.name}: ${err.message}`
        : err.message || err.name;
  } else if (typeof err === 'string') {
    raw = err;
  } else if (err && typeof err === 'object') {
    const obj = err as {
      name?: unknown;
      code?: unknown;
      reason?: unknown;
      message?: unknown;
    };
    const parts = [
      typeof obj.name === 'string' ? obj.name : '',
      typeof obj.code === 'number' || typeof obj.code === 'string'
        ? `code=${obj.code}`
        : '',
      typeof obj.reason === 'string' ? obj.reason : '',
      typeof obj.message === 'string' ? obj.message : '',
    ].filter(Boolean);
    raw = parts.join(' ');
  }

  const sanitized = (raw || 'unknown error')
    .replace(/auth_tokens\/[^\s&"']+/gi, '[redacted-token]')
    .replace(/(?:access_token|token|key)=[^\s&"']+/gi, '[redacted]')
    .replace(/[A-Za-z0-9+/=_-]{36,}/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  // Single-line diagnostic warning (no tokens, no audio, no transcripts)
  console.warn(`[Saarthi Voice] ${stage} failed: ${sanitized}`);
}

/**
 * Queries GET /api/live-status before attempting any Gemini Live connection.
 * Never throws; always resolves to a safe LiveServerStatus object.
 */
export async function fetchLiveServerStatus(): Promise<LiveServerStatus> {
  try {
    const res = await fetch('/api/live-status', { method: 'GET' });
    const data = (await res.json().catch(() => ({}))) as Partial<LiveServerStatus>;
    if (!res.ok) {
      return {
        model: null,
        ok: false,
        reason:
          typeof data.reason === 'string' && data.reason
            ? data.reason
            : `Live status HTTP ${res.status}`,
      };
    }
    return {
      model: typeof data.model === 'string' && data.model ? data.model : null,
      ok: Boolean(data.ok && typeof data.model === 'string' && data.model),
      reason:
        typeof data.reason === 'string' && data.reason ? data.reason : null,
    };
  } catch (err) {
    return {
      model: null,
      ok: false,
      reason: err instanceof Error ? err.message : 'Could not reach /api/live-status',
    };
  }
}

export interface EphemeralLiveCallbacks {
  onInputTranscript: (maskedChunk: string) => void;
  onOutputTranscript: (safeChunk: string) => void;
  onAudioChunk: (base64Pcm24k: string) => void;
  onInterrupted: () => void;
  onTurnComplete: () => void;
  onToolStart: (toolNames: string[]) => void;
  onToolsDone: (toolNames: string[]) => void;
  onDisconnected: (reason: string) => void;
}

export interface EphemeralLiveHandle {
  model: string;
  sendAudio16kBase64: (base64: string) => void;
  /** One JPEG camera frame, at most one a second. */
  sendVideoFrame: (base64Jpeg: string) => void;
  /** A finished turn of text for the model to act on. */
  sendText: (text: string) => void;
  sendBriefing: (language: Language) => void;
  sendLanguageHint: (language: Language) => void;
  close: () => void;
}

export type EphemeralLiveOutcome =
  | { ok: true; handle: EphemeralLiveHandle }
  | { ok: false; reason: string };

interface LiveTokenResponse {
  ephemeralToken?: string;
  toolToken?: string;
  model?: string;
  briefingPrompt?: string;
  error?: string;
}

function buildClientBriefingPrompt(language: Language): string {
  if (language === 'hi') {
    return 'कृपया अभी get_overview और list_items(filter="at_risk") टूल्स चलाएं और शर्मा परिवार के सबसे ज़रूरी 3 जोखिम सरल और शांत हिंदी में 2-3 छोटे वाक्यों में बताएं। किसी भी खाते का नंबर बिल्कुल न बोलें।';
  }
  return 'Please call get_overview and list_items with filter "at_risk" right now, then speak a calm, clear briefing of the top 3 Sharma family risks and the fastest transfer fixes in 2 to 3 short sentences. Never speak any account numbers or digits.';
}

/**
 * Connects the browser straight to Gemini Live API using a short-lived,
 * single-use ephemeral token minted by POST /api/live-token.
 * Tool calls stay on the server via POST /api/live-tool with the scoped toolToken.
 * Every promise rejection is caught internally so this function NEVER throws "Uncaught (in promise)".
 */
export async function connectEphemeralLiveSession(params: {
  snapshot: HouseholdSnapshot;
  language: Language;
  mode: 'chat' | 'briefing' | 'papers';
  getLatestSnapshot: () => HouseholdSnapshot;
  getLatestLanguage: () => Language;
  callbacks: EphemeralLiveCallbacks;
}): Promise<EphemeralLiveOutcome> {
  // 1. Mint short-lived ephemeral token + scoped tool token from server
  let tokenData: LiveTokenResponse;
  try {
    const tokenRes = await authFetch('/api/live-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snapshot: params.snapshot,
        language: params.language,
        mode: params.mode,
      }),
      ensureAuth: true,
    });

    tokenData = (await tokenRes.json().catch(() => ({}))) as LiveTokenResponse;
    if (
      !tokenRes.ok ||
      !tokenData.ephemeralToken ||
      !tokenData.toolToken ||
      !tokenData.model
    ) {
      return {
        ok: false,
        reason: tokenData.error || `Token endpoint HTTP ${tokenRes.status}`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Token request failed',
    };
  }

  const ephemeralToken = tokenData.ephemeralToken;
  const toolToken = tokenData.toolToken;
  const model = tokenData.model;
  const briefingPrompt =
    tokenData.briefingPrompt || buildClientBriefingPrompt(params.language);

  // 2. Connect directly from the browser using ONLY the ephemeral token (v1alpha)
  // and ONLY { model, callbacks } (config is locked in liveConnectConstraints).
  const ai = new GoogleGenAI({
    apiKey: ephemeralToken,
    apiVersion: 'v1alpha',
    httpOptions: { apiVersion: 'v1alpha' },
  });

  type LiveSessionType = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;
  let session: LiveSessionType | null = null;
  let isClosedIntentionally = false;
  let setupSettled = false;
  let setupReady = false;
  let resolveSetup: (outcome: { ok: true } | { ok: false; reason: string }) => void =
    () => {};

  // Non-rejecting setup promise eliminates any possibility of "Uncaught (in promise)"
  const setupPromise = new Promise<{ ok: true } | { ok: false; reason: string }>(
    (resolve) => {
      resolveSetup = resolve;
    }
  );

  const settleSetup = (outcome: { ok: true } | { ok: false; reason: string }) => {
    if (setupSettled) return;
    setupSettled = true;
    setupReady = outcome.ok;
    window.clearTimeout(timeoutId);
    resolveSetup(outcome);
  };

  const timeoutId = window.setTimeout(() => {
    settleSetup({ ok: false, reason: 'Gemini Live setup timed out' });
  }, 3500);

  const runServerTools = async (
    calls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }>
  ) => {
    try {
      const toolNames = calls
        .map((c) => c.name)
        .filter((n): n is string => Boolean(n));

      params.callbacks.onToolStart(toolNames);

      const functionResponses = await Promise.all(
        calls.map(async (call) => {
          const name = call.name ?? '';
          if (name === 'show_on_map') {
            // Handled on the screen itself: the map page moves and says so by cancelling the event.
            const shown = !window.dispatchEvent(new CustomEvent('saarthi:show', { detail: call.args?.view, cancelable: true }));
            return { id: call.id, name, response: { result: shown ? 'Shown on the screen.' : 'The map is not open on this page.' } };
          }
          try {
            const res = await authFetch('/api/live-tool', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                toolToken,
                name,
                args: call.args ?? {},
                snapshot: params.getLatestSnapshot(),
                language: params.getLatestLanguage(),
              }),
            });
            const payload = (await res.json().catch(() => ({}))) as {
              result?: unknown;
              error?: string;
            };
            if (!res.ok) {
              return {
                id: call.id,
                name,
                response: { error: payload.error || `Tool HTTP ${res.status}` },
              };
            }
            return {
              id: call.id,
              name,
              response: { result: payload.result },
            };
          } catch (toolErr) {
            logVoiceFailure(`Live tool ${name}`, toolErr);
            return {
              id: call.id,
              name,
              response: { error: 'Tool execution failed' },
            };
          }
        })
      );

      if (session && !isClosedIntentionally) {
        try {
          session.sendToolResponse({ functionResponses });
        } catch (sendErr) {
          logVoiceFailure('sendToolResponse', sendErr);
        }
      }

      params.callbacks.onToolsDone(toolNames);
    } catch (err) {
      logVoiceFailure('runServerTools', err);
    }
  };

  const safeCloseSession = () => {
    isClosedIntentionally = true;
    window.clearTimeout(timeoutId);
    if (session) {
      try {
        session.close();
      } catch {
        // ignore
      }
      session = null;
    }
  };

  try {
    session = await ai.live.connect({
      model,
      callbacks: {
        onopen: () => {
          // Wait for setupComplete before marking Live session ready
        },
        onmessage: (message: LiveServerMessage) => {
          if (isClosedIntentionally) return;

          if (message.setupComplete && !setupSettled) {
            settleSetup({ ok: true });
          }

          const content = message.serverContent;

          if (content?.inputTranscription?.text) {
            const maskedChunk = maskSensitiveData(
              content.inputTranscription.text
            ).maskedText;
            if (maskedChunk.length > 0) {
              params.callbacks.onInputTranscript(maskedChunk);
            }
          }

          if (content?.outputTranscription?.text) {
            const safeOut = sanitizeTranscriptFragment(
              content.outputTranscription.text
            );
            if (safeOut.length > 0) {
              params.callbacks.onOutputTranscript(safeOut);
            }
          }

          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              params.callbacks.onAudioChunk(part.inlineData.data);
            }
          }

          if (content?.interrupted) {
            params.callbacks.onInterrupted();
          }

          if (content?.turnComplete) {
            params.callbacks.onTurnComplete();
          }

          const calls = message.toolCall?.functionCalls;
          if (calls && calls.length > 0) {
            void runServerTools(
              calls as Array<{
                id?: string;
                name?: string;
                args?: Record<string, unknown>;
              }>
            );
          }
        },
        onerror: (errEvent) => {
          const reason =
            errEvent instanceof Error
              ? errEvent.message
              : (errEvent as { message?: string })?.message ||
                'Live WebSocket error';
          if (!setupSettled) {
            settleSetup({ ok: false, reason });
          } else if (!isClosedIntentionally) {
            params.callbacks.onDisconnected(reason);
          }
        },
        onclose: (closeEvent) => {
          const ev = closeEvent as
            | { code?: number; reason?: string }
            | undefined;
          const reason = ev?.reason
            ? `code=${ev.code ?? ''} ${ev.reason}`.trim()
            : `WebSocket closed (code=${ev?.code ?? 'unknown'})`;
          if (!setupSettled) {
            settleSetup({ ok: false, reason });
          } else if (!isClosedIntentionally) {
            params.callbacks.onDisconnected(reason);
          }
        },
      },
    });
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : 'live.connect failed';
    settleSetup({ ok: false, reason });
    safeCloseSession();
    return { ok: false, reason };
  }

  const setupOutcome = await setupPromise;
  if (!setupOutcome.ok) {
    safeCloseSession();
    return { ok: false, reason: setupOutcome.reason };
  }

  // Trigger briefing prompt immediately if opened in listen-only briefing mode
  if (params.mode === 'briefing' && session && !isClosedIntentionally) {
    try {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: briefingPrompt }] }],
        turnComplete: true,
      });
    } catch (err) {
      logVoiceFailure('Live briefing prompt', err);
    }
  }

  return {
    ok: true,
    handle: {
      model,
      sendAudio16kBase64: (base64: string) => {
        if (!session || isClosedIntentionally || !setupReady) return;
        try {
          session.sendRealtimeInput({
            audio: { data: base64, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // ignore transient send errors during teardown
        }
      },
      sendVideoFrame: (base64Jpeg: string) => {
        if (!session || isClosedIntentionally || !setupReady) return;
        try {
          session.sendRealtimeInput({ video: { data: base64Jpeg, mimeType: 'image/jpeg' } });
        } catch {
          // a dropped frame is fine, the next one follows in a second
        }
      },
      sendText: (text: string) => {
        if (!session || isClosedIntentionally || !setupReady) return;
        try {
          session.sendRealtimeInput({ text });
        } catch (err) {
          logVoiceFailure('Live text', err);
        }
      },
      sendBriefing: (lang: Language) => {
        if (!session || isClosedIntentionally || !setupReady) return;
        try {
          session.sendClientContent({
            turns: [
              { role: 'user', parts: [{ text: buildClientBriefingPrompt(lang) }] },
            ],
            turnComplete: true,
          });
        } catch (err) {
          logVoiceFailure('Live briefing prompt', err);
        }
      },
      sendLanguageHint: (lang: Language) => {
        if (!session || isClosedIntentionally || !setupReady) return;
        const switchNote =
          lang === 'hi'
            ? 'Default language when unclear is now Hindi (Devanagari), but always reply in the exact language the user speaks (English if they speak English, Hindi if they speak Hindi). Keep answers to 2 short sentences max and never speak account numbers.'
            : 'Default language when unclear is now English, but always reply in the exact language the user speaks (English if they speak English, Hindi if they speak Hindi). Keep answers to 2 short sentences max and never speak account numbers.';
        try {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: switchNote }] }],
            turnComplete: false,
          });
        } catch {
          // ignore transient errors
        }
      },
      close: safeCloseSession,
    },
  };
}

export function cancelBrowserSynthesis(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakWithBrowserSynthesis(params: {
  text: string;
  language: Language;
  onStart?: () => void;
  onEnd?: () => void;
}): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  const safeText = stripAccountNumbersForSpeech(params.text);
  if (!safeText) {
    params.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(safeText);
    const targetLang = params.language === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.lang = targetLang;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(params.language === 'hi' ? 'hi' : 'en')
      );
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => params.onStart?.();
    utterance.onend = () => params.onEnd?.();
    utterance.onerror = () => params.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    logVoiceFailure('Browser speech synthesis', err);
    params.onEnd?.();
    return false;
  }
}
