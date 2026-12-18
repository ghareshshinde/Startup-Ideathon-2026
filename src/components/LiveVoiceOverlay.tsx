import { recordUsage } from '../services/usage';
import { getIdToken } from '../../saarthi/app/firebase-client.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Radio,
  X,
  ArrowRight,
  Square,
  RotateCcw,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { STRINGS } from '../config/strings';
import { maskSensitiveData } from '../engine/masker';
import {
  GaplessPcmPlayer,
  computeRmsLevel,
  createSafeAudioContext,
  downsampleTo16k,
  float32ToPcm16Base64,
} from '../services/liveAudio';
import {
  connectEphemeralLiveSession,
  fetchLiveServerStatus,
  finalizeTranscript,
  isPrivacyRefusal,
  logVoiceFailure,
  sanitizeTranscriptFragment,
  type EphemeralLiveHandle,
} from '../services/liveVoiceClient';
import { NeuralVoiceOrb } from './NeuralVoiceOrb';
import type {
  HouseholdSnapshot,
  Language,
  VoiceConnectionStatus,
  VoiceMicStatus,
  VoiceModeState,
  VoicePhase,
  VoiceTransportKind,
} from '../types/money';

interface LiveVoiceOverlayProps {
  mode: VoiceModeState;
  briefingRequestKey: number;
  snapshot: HouseholdSnapshot;
  language: Language;
  onChangeMode: (mode: VoiceModeState) => void;
  onChangeLanguage: (lang: Language) => void;
  onOpenAskTab: () => void;
  onCommitVoiceTurn: (turn: {
    userText: string;
    assistantText: string;
    toolsUsed: string[];
  }) => void;
}

type MicErrorKind = 'denied' | 'frame_blocked' | 'not_found' | 'in_use';
type VoiceActivity = 'idle' | 'listening' | 'thinking' | 'speaking';

interface VoiceThreadTurn {
  id: string;
  userText: string;
  assistantText: string;
  isPrivacyRefusal: boolean;
  interrupted?: boolean;
}

const MAX_VISIBLE_TURNS = 6;
const CONNECT_TIMEOUT_MS = 8000;
const DEVANAGARI_RE = /[\u0900-\u097F]/;

function isVoiceQuotaError(reason: string): boolean {
  return /429|resource_exhausted|quota|rate.?limit|too many requests|limit reached/i.test(
    reason
  );
}

function formatStreamingPreview(raw: string): string {
  return raw.replace(/ {2,}/g, ' ').trimStart();
}

function classifyMicError(err: unknown, elapsedMs: number): MicErrorKind {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name)
      : '';
  const message =
    err instanceof Error
      ? err.message
      : err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message)
      : String(err ?? '');

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    name === 'OverconstrainedError'
  ) {
    return 'not_found';
  }
  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    name === 'AbortError'
  ) {
    return 'in_use';
  }

  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  const docPolicy = document as unknown as {
    permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
    featurePolicy?: { allowsFeature?: (feature: string) => boolean };
  };
  const policyBlocksMic =
    docPolicy.permissionsPolicy?.allowsFeature?.('microphone') === false ||
    docPolicy.featurePolicy?.allowsFeature?.('microphone') === false;

  if (
    policyBlocksMic ||
    /not allowed in this document|permissions?\s*policy|feature\s*policy|disallowed by permissions/i.test(
      message
    ) ||
    (inIframe &&
      (name === 'NotAllowedError' || name === 'SecurityError') &&
      elapsedMs < 250)
  ) {
    return 'frame_blocked';
  }

  return 'denied';
}

function buildFallbackBriefingQuestion(language: Language): string {
  if (language === 'hi') {
    return 'शर्मा परिवार के सबसे ज़रूरी 3 जोखिम और सबसे तेज़ ट्रांसफर उपाय 2 छोटे वाक्यों में बताएं। किसी भी खाते का नंबर न लिखें।';
  }
  return 'Summarize the top 3 Sharma family money risks and the fastest transfer fixes in 2 short sentences. Never include any account numbers.';
}

export function LiveVoiceOverlay({
  mode,
  briefingRequestKey,
  snapshot,
  language,
  onChangeMode,
  onChangeLanguage,
  onOpenAskTab,
  onCommitVoiceTurn,
}: LiveVoiceOverlayProps) {
  const s = STRINGS[language];

  // Separate axes: microphone, Gemini Live / fallback connection, transport kind, turn activity, explicit user mute
  const [micStatus, setMicStatus] = useState<VoiceMicStatus>('idle');
  const [liveStatus, setLiveStatus] =
    useState<VoiceConnectionStatus>('disconnected');
  const [transport, setTransport] = useState<VoiceTransportKind>('none');
  const [liveModelName, setLiveModelName] = useState<string | null>(null);
  const [activity, setActivity] = useState<VoiceActivity>('idle');
  const [isMuted, setIsMuted] = useState(false);

  const [turns, setTurns] = useState<VoiceThreadTurn[]>([]);
  const [streamingUserText, setStreamingUserText] = useState('');
  const [streamingAssistantText, setStreamingAssistantText] = useState('');
  const [minimizedAudioLevel, setMinimizedAudioLevel] = useState(0);
  const [isBriefingRun, setIsBriefingRun] = useState(false);
  const [connectTimedOut, setConnectTimedOut] = useState(false);
  const [voiceQuotaLimited, setVoiceQuotaLimited] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Refs for callback safety inside Live / WebSocket / ScriptProcessor / RAF loops
  const ephemeralHandleRef = useRef<EphemeralLiveHandle | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const playerRef = useRef<GaplessPcmPlayer | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const zeroGainRef = useRef<GainNode | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const sessionSeqRef = useRef(0);
  const isMutedRef = useRef(false);
  const micStatusRef = useRef<VoiceMicStatus>('idle');
  const liveStatusRef = useRef<VoiceConnectionStatus>('disconnected');
  const transportRef = useRef<VoiceTransportKind>('none');
  const activityRef = useRef<VoiceActivity>('idle');
  const snapshotRef = useRef<HouseholdSnapshot>(snapshot);
  const languageRef = useRef<Language>(language);
  const micLevelRef = useRef(0);
  const audioLevelRef = useRef(0);
  const inputTranscriptRef = useRef('');
  const outputTranscriptRef = useRef('');
  const loggedScriptMismatchRef = useRef(false);
  const turnToolsRef = useRef<string[]>([]);
  const isBriefingRef = useRef(false);
  const lastBriefingKeyRef = useRef(briefingRequestKey);

  useEffect(() => {
    snapshotRef.current = snapshot;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'state', snapshot, language: languageRef.current })
      );
    }
  }, [snapshot]);

  useEffect(() => {
    languageRef.current = language;
    if (ephemeralHandleRef.current) {
      ephemeralHandleRef.current.sendLanguageHint(language);
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'language', language }));
    }
  }, [language]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    micStatusRef.current = micStatus;
  }, [micStatus]);

  useEffect(() => {
    liveStatusRef.current = liveStatus;
  }, [liveStatus]);

  useEffect(() => {
    transportRef.current = transport;
  }, [transport]);

  useEffect(() => {
    activityRef.current = activity;
  }, [activity]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const stopAudioCapture = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (zeroGainRef.current) {
      try {
        zeroGainRef.current.disconnect();
      } catch {
        // ignore
      }
      zeroGainRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    micLevelRef.current = 0;
  }, []);

  const closeTransports = useCallback(() => {
    if (ephemeralHandleRef.current) {
      const prev = ephemeralHandleRef.current;
      ephemeralHandleRef.current = null;
      prev.close();
    }
    if (wsRef.current) {
      const prev = wsRef.current;
      wsRef.current = null;
      prev.onopen = null;
      prev.onmessage = null;
      prev.onerror = null;
      prev.onclose = null;
      try {
        prev.close();
      } catch {
        // ignore
      }
    }
  }, []);

  const teardownSession = useCallback(() => {
    sessionSeqRef.current += 1;
    stopAudioCapture();
    closeTransports();
    if (playerRef.current) {
      playerRef.current.dispose();
      playerRef.current = null;
    }
    inputTranscriptRef.current = '';
    outputTranscriptRef.current = '';
    loggedScriptMismatchRef.current = false;
    turnToolsRef.current = [];
    isBriefingRef.current = false;
    audioLevelRef.current = 0;
    setIsBriefingRun(false);
    setConnectTimedOut(false);
    setVoiceQuotaLimited(false);
    setTurns([]);
    setStreamingUserText('');
    setStreamingAssistantText('');
    setMinimizedAudioLevel(0);
    setIsMuted(false);
    setMicStatus('idle');
    setLiveStatus('disconnected');
    setTransport('none');
    setLiveModelName(null);
    setActivity('idle');
  }, [closeTransports, stopAudioCapture]);

  const appendCompletedTurn = useCallback(
    (userText: string, assistantText: string, interrupted = false) => {
      const cleanUser = finalizeTranscript(userText);
      const cleanAssistant = finalizeTranscript(assistantText);
      if (!cleanUser && !cleanAssistant) return;
      setTurns((prev) => [
        ...prev.slice(-(MAX_VISIBLE_TURNS - 1)),
        {
          id: `vturn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userText: cleanUser,
          assistantText: cleanAssistant,
          isPrivacyRefusal: isPrivacyRefusal(cleanAssistant),
          interrupted,
        },
      ]);
    },
    []
  );

  const ensurePlayer = useCallback((): GaplessPcmPlayer => {
    if (!playerRef.current) {
      playerRef.current = new GaplessPcmPlayer((speaking) => {
        if (speaking) {
          setActivity('speaking');
        } else if (activityRef.current === 'speaking') {
          const canListen =
            micStatusRef.current === 'ready' &&
            liveStatusRef.current === 'connected';
          setActivity(canListen ? 'listening' : 'idle');
        }
      });
    }
    playerRef.current.prime();
    return playerRef.current;
  }, []);

  // Path 1: Primary server WebSocket bridge (/ws/live) — tried once first, never rejects
  const connectWsBridge = useCallback(
    (
      startMode: 'chat' | 'briefing',
      seq: number,
      expectedModel: string | null
    ): Promise<{ ok: true; model: string | null } | { ok: false; reason: string }> => {
      return new Promise((resolve) => {
        const player = ensurePlayer();
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

        let ws: WebSocket;
        try {
          ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
        } catch (err) {
          resolve({
            ok: false,
            reason:
              err instanceof Error ? err.message : 'WebSocket init failed',
          });
          return;
        }

        let settledReady = false;
        const timeoutId = window.setTimeout(() => {
          if (!settledReady) {
            settledReady = true;
            try {
              ws.close();
            } catch {
              // ignore
            }
            resolve({ ok: false, reason: '/ws/live connect timed out' });
          }
        }, 4000);

        wsRef.current = ws;

        ws.onopen = () => {
          if (sessionSeqRef.current !== seq || wsRef.current !== ws) {
            ws.close();
            return;
          }
          void getIdToken({ ensureAuth: true })
            .then((idToken) => {
              if (!idToken || sessionSeqRef.current !== seq || wsRef.current !== ws) {
                if (!settledReady) {
                  settledReady = true;
                  window.clearTimeout(timeoutId);
                  try { ws.close(); } catch { /* ignore */ }
                  resolve({ ok: false, reason: 'Sign in with Google to use live voice.' });
                }
                return;
              }
              ws.send(
                JSON.stringify({
                  type: 'init',
                  idToken,
                  snapshot: snapshotRef.current,
                  language: languageRef.current,
                  mode: startMode,
                })
              );
            })
            .catch(() => {
              if (!settledReady) {
                settledReady = true;
                window.clearTimeout(timeoutId);
                try { ws.close(); } catch { /* ignore */ }
                resolve({ ok: false, reason: 'Sign in with Google to use live voice.' });
              }
            });
        };

        ws.onmessage = (event) => {
          if (sessionSeqRef.current !== seq || wsRef.current !== ws) return;

          try {
            const msg = JSON.parse(event.data) as {
              type?: string;
              model?: string;
              data?: string;
              text?: string;
              tools?: string[];
              message?: string;
            };

            if (msg.type === 'ready') {
              if (!settledReady) {
                settledReady = true;
                window.clearTimeout(timeoutId);
                const resolvedModel =
                  typeof msg.model === 'string' && msg.model
                    ? msg.model
                    : expectedModel;
                setLiveModelName(resolvedModel);
                setTransport('ws_bridge');
                setLiveStatus('connected');
                recordUsage('live');
                if (startMode === 'briefing') {
                  setActivity('thinking');
                } else {
                  setActivity(
                    micStatusRef.current === 'ready' ? 'listening' : 'idle'
                  );
                }
                resolve({ ok: true, model: resolvedModel });
              }
              return;
            }

            if (msg.type === 'briefing_started') {
              setLiveStatus('connected');
              isBriefingRef.current = true;
              setIsBriefingRun(true);
              setActivity('thinking');
              outputTranscriptRef.current = '';
              setStreamingUserText(
                STRINGS[languageRef.current].playBriefingButton
              );
              setStreamingAssistantText('');
              return;
            }

            if (
              msg.type === 'input_transcript' &&
              typeof msg.text === 'string' &&
              msg.text.length > 0
            ) {
              const safeChunk = maskSensitiveData(msg.text).maskedText;
              if (
                languageRef.current === 'en' &&
                DEVANAGARI_RE.test(safeChunk) &&
                !loggedScriptMismatchRef.current
              ) {
                loggedScriptMismatchRef.current = true;
                console.warn('input transcript script mismatch');
              }
              inputTranscriptRef.current += safeChunk;
              setStreamingUserText(
                formatStreamingPreview(inputTranscriptRef.current)
              );
              if (activityRef.current !== 'speaking') {
                setActivity('listening');
              }
              return;
            }

            if (msg.type === 'tool_start') {
              setActivity('thinking');
              for (const t of msg.tools ?? []) {
                if (!turnToolsRef.current.includes(t)) {
                  turnToolsRef.current.push(t);
                }
              }
              return;
            }

            if (msg.type === 'tools_done') {
              for (const t of msg.tools ?? []) {
                if (!turnToolsRef.current.includes(t)) {
                  turnToolsRef.current.push(t);
                }
              }
              return;
            }

            if (
              msg.type === 'output_transcript' &&
              typeof msg.text === 'string' &&
              msg.text.length > 0
            ) {
              const safeChunk = sanitizeTranscriptFragment(msg.text);
              outputTranscriptRef.current += safeChunk;
              setStreamingAssistantText(
                formatStreamingPreview(outputTranscriptRef.current)
              );
              return;
            }

            if (msg.type === 'audio' && msg.data) {
              setActivity('speaking');
              player.enqueueBase64Chunk(msg.data);
              return;
            }

            if (msg.type === 'interrupted') {
              player.interrupt();
              const partialAssistant = finalizeTranscript(
                outputTranscriptRef.current
              );
              if (partialAssistant) {
                const committedUser =
                  finalizeTranscript(inputTranscriptRef.current) ||
                  (isBriefingRef.current
                    ? STRINGS[languageRef.current].playBriefingButton
                    : '');
                appendCompletedTurn(committedUser, partialAssistant, true);
                onCommitVoiceTurn({
                  userText: committedUser,
                  assistantText: partialAssistant,
                  toolsUsed: [...turnToolsRef.current],
                });
                inputTranscriptRef.current = '';
                outputTranscriptRef.current = '';
                loggedScriptMismatchRef.current = false;
                turnToolsRef.current = [];
                isBriefingRef.current = false;
                setIsBriefingRun(false);
                setStreamingUserText('');
                setStreamingAssistantText('');
              }
              setActivity(
                micStatusRef.current === 'ready' &&
                  liveStatusRef.current === 'connected'
                  ? 'listening'
                  : 'idle'
              );
              return;
            }

            if (msg.type === 'turn_complete') {
              const committedUser =
                finalizeTranscript(inputTranscriptRef.current) ||
                (isBriefingRef.current
                  ? STRINGS[languageRef.current].playBriefingButton
                  : '');
              const committedAssistant = finalizeTranscript(
                outputTranscriptRef.current
              );
              const committedTools = [...turnToolsRef.current];

              if (committedUser || committedAssistant) {
                appendCompletedTurn(committedUser, committedAssistant, false);
              }
              if (committedAssistant) {
                onCommitVoiceTurn({
                  userText: committedUser,
                  assistantText: committedAssistant,
                  toolsUsed: committedTools,
                });
              }

              inputTranscriptRef.current = '';
              outputTranscriptRef.current = '';
              loggedScriptMismatchRef.current = false;
              turnToolsRef.current = [];
              isBriefingRef.current = false;
              setIsBriefingRun(false);
              setStreamingUserText('');
              setStreamingAssistantText('');

              if (activityRef.current !== 'speaking') {
                setActivity(
                  micStatusRef.current === 'ready' &&
                    liveStatusRef.current === 'connected'
                    ? 'listening'
                    : 'idle'
                );
              }
              return;
            }

            if (msg.type === 'error' || msg.type === 'closed') {
              const reason = msg.message || 'Server Live bridge closed';
              if (!settledReady) {
                settledReady = true;
                window.clearTimeout(timeoutId);
                wsRef.current = null;
                try {
                  ws.close();
                } catch {
                  // ignore
                }
                resolve({ ok: false, reason });
              } else {
                logVoiceFailure('Server bridge (/ws/live)', reason);
                if (isVoiceQuotaError(reason)) {
                  setVoiceQuotaLimited(true);
                } else {
                  setConnectTimedOut(true);
                }
                setLiveStatus('unavailable');
                setActivity('idle');
                setIsBriefingRun(false);
                isBriefingRef.current = false;
              }
            }
          } catch {
            // ignore malformed messages
          }
        };

        ws.onerror = () => {
          if (sessionSeqRef.current !== seq) return;
          if (!settledReady) {
            settledReady = true;
            window.clearTimeout(timeoutId);
            if (wsRef.current === ws) wsRef.current = null;
            resolve({
              ok: false,
              reason: '/ws/live WebSocket handshake failed',
            });
          } else {
            logVoiceFailure('Server bridge (/ws/live)', 'Connection dropped');
            setConnectTimedOut(true);
            setLiveStatus('unavailable');
            setActivity('idle');
            setIsBriefingRun(false);
            isBriefingRef.current = false;
          }
        };

        ws.onclose = (ev) => {
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          if (sessionSeqRef.current !== seq) return;
          const reason = ev.reason
            ? `code=${ev.code} ${ev.reason}`
            : `WebSocket closed (code=${ev.code})`;
          if (!settledReady) {
            settledReady = true;
            window.clearTimeout(timeoutId);
            resolve({ ok: false, reason });
          } else {
            logVoiceFailure('Server bridge (/ws/live)', reason);
            if (isVoiceQuotaError(reason)) {
              setVoiceQuotaLimited(true);
            } else {
              setConnectTimedOut(true);
            }
            setLiveStatus('unavailable');
            setActivity('idle');
            setIsBriefingRun(false);
            isBriefingRef.current = false;
          }
        };
      });
    },
    [appendCompletedTurn, ensurePlayer, onCommitVoiceTurn]
  );

  // Connection order (Fix 6f):
  // 0. Check GET /api/live-status first.
  // 1. If ok: try server bridge (/ws/live) ONCE first.
  // 2. If /ws/live fails: try direct ephemeral token ONCE.
  // 3. Only if both fail: show "Gemini voice limit reached, try again in a minute" on quota errors,
  //    or "Could not connect. Try again" otherwise.
  const openVoiceTransportCascade = useCallback(
    async (startMode: 'chat' | 'briefing', seq: number) => {
      closeTransports();
      const player = ensurePlayer();

      setTransport('none');
      setLiveModelName(null);
      setConnectTimedOut(false);
      setVoiceQuotaLimited(false);
      setLiveStatus('connecting');
      isBriefingRef.current = startMode === 'briefing';
      setIsBriefingRun(startMode === 'briefing');
      if (startMode === 'briefing') {
        outputTranscriptRef.current = '';
        setStreamingUserText(STRINGS[languageRef.current].playBriefingButton);
        setStreamingAssistantText('');
      }

      const failConnection = (reason: string) => {
        if (sessionSeqRef.current !== seq) return;
        setLiveModelName(null);
        setTransport('none');
        if (isVoiceQuotaError(reason)) {
          setVoiceQuotaLimited(true);
          setConnectTimedOut(false);
        } else {
          setVoiceQuotaLimited(false);
          setConnectTimedOut(true);
        }
        setLiveStatus('unavailable');
        setActivity('idle');
        setIsBriefingRun(false);
        isBriefingRef.current = false;
      };

      // --- STEP 0: Check server Live readiness (/api/live-status) ---
      const status = await fetchLiveServerStatus();
      if (sessionSeqRef.current !== seq) return;

      if (!status.ok || !status.model) {
        const statusReason = status.reason || 'Gemini Live unavailable on server';
        logVoiceFailure('Gemini Live status', statusReason);
        failConnection(statusReason);
        return;
      }

      // --- PATH 1: Server WebSocket Bridge (/ws/live) — tried ONCE first ---
      const wsOutcome = await connectWsBridge(startMode, seq, status.model);
      if (sessionSeqRef.current !== seq) return;
      if (wsOutcome.ok) {
        return;
      }
      logVoiceFailure('Server bridge (/ws/live)', wsOutcome.reason);

      // --- PATH 2: Direct Gemini Live via Ephemeral Token — tried ONCE second ---
      const ephemeralOutcome = await connectEphemeralLiveSession({
        snapshot: snapshotRef.current,
        language: languageRef.current,
        mode: startMode,
        getLatestSnapshot: () => snapshotRef.current,
        getLatestLanguage: () => languageRef.current,
        callbacks: {
          onInputTranscript: (maskedChunk) => {
            if (sessionSeqRef.current !== seq) return;
            if (
              languageRef.current === 'en' &&
              DEVANAGARI_RE.test(maskedChunk) &&
              !loggedScriptMismatchRef.current
            ) {
              loggedScriptMismatchRef.current = true;
              console.warn('input transcript script mismatch');
            }
            inputTranscriptRef.current += maskedChunk;
            setStreamingUserText(
              formatStreamingPreview(inputTranscriptRef.current)
            );
            if (activityRef.current !== 'speaking') {
              setActivity('listening');
            }
          },
          onOutputTranscript: (safeChunk) => {
            if (sessionSeqRef.current !== seq) return;
            outputTranscriptRef.current += safeChunk;
            setStreamingAssistantText(
              formatStreamingPreview(outputTranscriptRef.current)
            );
          },
          onAudioChunk: (base64Pcm24k) => {
            if (sessionSeqRef.current !== seq) return;
            setActivity('speaking');
            player.enqueueBase64Chunk(base64Pcm24k);
          },
          onInterrupted: () => {
            if (sessionSeqRef.current !== seq) return;
            player.interrupt();
            const partialAssistant = finalizeTranscript(
              outputTranscriptRef.current
            );
            if (partialAssistant) {
              const committedUser =
                finalizeTranscript(inputTranscriptRef.current) ||
                (isBriefingRef.current
                  ? STRINGS[languageRef.current].playBriefingButton
                  : '');
              appendCompletedTurn(committedUser, partialAssistant, true);
              onCommitVoiceTurn({
                userText: committedUser,
                assistantText: partialAssistant,
                toolsUsed: [...turnToolsRef.current],
              });
              inputTranscriptRef.current = '';
              outputTranscriptRef.current = '';
              loggedScriptMismatchRef.current = false;
              turnToolsRef.current = [];
              isBriefingRef.current = false;
              setIsBriefingRun(false);
              setStreamingUserText('');
              setStreamingAssistantText('');
            }
            setActivity(
              micStatusRef.current === 'ready' &&
                liveStatusRef.current === 'connected'
                ? 'listening'
                : 'idle'
            );
          },
          onToolStart: (toolNames) => {
            if (sessionSeqRef.current !== seq) return;
            setActivity('thinking');
            for (const t of toolNames) {
              if (!turnToolsRef.current.includes(t)) {
                turnToolsRef.current.push(t);
              }
            }
          },
          onToolsDone: (toolNames) => {
            if (sessionSeqRef.current !== seq) return;
            for (const t of toolNames) {
              if (!turnToolsRef.current.includes(t)) {
                turnToolsRef.current.push(t);
              }
            }
          },
          onTurnComplete: () => {
            if (sessionSeqRef.current !== seq) return;
            const committedUser =
              finalizeTranscript(inputTranscriptRef.current) ||
              (isBriefingRef.current
                ? STRINGS[languageRef.current].playBriefingButton
                : '');
            const committedAssistant = finalizeTranscript(
              outputTranscriptRef.current
            );
            const committedTools = [...turnToolsRef.current];

            if (committedUser || committedAssistant) {
              appendCompletedTurn(committedUser, committedAssistant, false);
            }
            if (committedAssistant) {
              onCommitVoiceTurn({
                userText: committedUser,
                assistantText: committedAssistant,
                toolsUsed: committedTools,
              });
            }

            inputTranscriptRef.current = '';
            outputTranscriptRef.current = '';
            loggedScriptMismatchRef.current = false;
            turnToolsRef.current = [];
            isBriefingRef.current = false;
            setIsBriefingRun(false);
            setStreamingUserText('');
            setStreamingAssistantText('');

            if (activityRef.current !== 'speaking') {
              setActivity(
                micStatusRef.current === 'ready' &&
                  liveStatusRef.current === 'connected'
                  ? 'listening'
                  : 'idle'
              );
            }
          },
          onDisconnected: (reason) => {
            if (sessionSeqRef.current !== seq) return;
            logVoiceFailure('Direct ephemeral token disconnected', reason);
            ephemeralHandleRef.current = null;
            if (isVoiceQuotaError(reason)) {
              setVoiceQuotaLimited(true);
            } else {
              setConnectTimedOut(true);
            }
            setLiveStatus('unavailable');
            setActivity('idle');
            setIsBriefingRun(false);
            isBriefingRef.current = false;
          },
        },
      });

      if (sessionSeqRef.current !== seq) {
        if (ephemeralOutcome.ok) ephemeralOutcome.handle.close();
        return;
      }

      if (ephemeralOutcome.ok) {
        ephemeralHandleRef.current = ephemeralOutcome.handle;
        setLiveModelName(ephemeralOutcome.handle.model || status.model);
        setTransport('ephemeral');
        setLiveStatus('connected');
        if (startMode === 'briefing') {
          setActivity('thinking');
        } else {
          setActivity(micStatusRef.current === 'ready' ? 'listening' : 'idle');
        }
        return;
      }

      logVoiceFailure('Direct ephemeral token', ephemeralOutcome.reason);

      // Both paths failed: surface quota limit clearly if either path reported quota, else "Could not connect. Try again"
      const combinedReason = `${wsOutcome.reason} | ${ephemeralOutcome.reason}`;
      failConnection(combinedReason);
    },
    [
      appendCompletedTurn,
      closeTransports,
      connectWsBridge,
      ensurePlayer,
      onCommitVoiceTurn,
    ]
  );

  // Called ONLY directly inside a user tap handler (floating voice button or 180px orb)
  const startTalkWithMic = useCallback(async () => {
    const seq = ++sessionSeqRef.current;

    // Prime output player on this same user gesture so responses play smoothly
    ensurePlayer();

    // If mic is already working, only reconnect transport if needed
    if (micStatusRef.current === 'ready' && mediaStreamRef.current) {
      if (liveStatusRef.current === 'connected') {
        setIsMuted(false);
        setActivity('listening');
        return;
      }
      void openVoiceTransportCascade('chat', seq);
      return;
    }

    stopAudioCapture();
    setIsMuted(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      const err = new Error('navigator.mediaDevices.getUserMedia unavailable');
      logVoiceFailure('Microphone', err);
      setMicStatus(classifyMicError(err, 0));
      return;
    }

    setMicStatus('requesting');

    const startedAt = Date.now();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      logVoiceFailure('Microphone', err);
      if (sessionSeqRef.current === seq) {
        setMicStatus(classifyMicError(err, Date.now() - startedAt));
      }
      return;
    }

    // If user closed overlay while permission prompt was open, release tracks immediately
    if (sessionSeqRef.current !== seq) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      return;
    }

    try {
      mediaStreamRef.current = stream;
      const inputCtx = createSafeAudioContext(16000);
      inputCtxRef.current = inputCtx;
      if (inputCtx.state === 'suspended') {
        void inputCtx.resume().catch(() => {});
      }

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      const zeroGain = inputCtx.createGain();
      zeroGain.gain.value = 0;

      processorRef.current = processor;
      zeroGainRef.current = zeroGain;

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(inputCtx.destination);

      const inputSampleRate = inputCtx.sampleRate;

      processor.onaudioprocess = (event) => {
        if (isMutedRef.current) {
          micLevelRef.current = 0;
          return;
        }
        const channel = event.inputBuffer.getChannelData(0);
        micLevelRef.current = computeRmsLevel(channel);

        if (liveStatusRef.current !== 'connected') return;

        if (
          transportRef.current === 'ephemeral' &&
          ephemeralHandleRef.current
        ) {
          const pcm16k = downsampleTo16k(channel, inputSampleRate);
          ephemeralHandleRef.current.sendAudio16kBase64(
            float32ToPcm16Base64(pcm16k)
          );
        } else if (
          transportRef.current === 'ws_bridge' &&
          wsRef.current?.readyState === WebSocket.OPEN
        ) {
          const pcm16k = downsampleTo16k(channel, inputSampleRate);
          wsRef.current.send(
            JSON.stringify({
              type: 'audio',
              data: float32ToPcm16Base64(pcm16k),
            })
          );
        }
      };

      setMicStatus('ready');
    } catch (audioErr) {
      logVoiceFailure('Audio capture', audioErr);
      stopAudioCapture();
      if (sessionSeqRef.current === seq) {
        setMicStatus('in_use');
      }
      return;
    }

    // Mic works — reuse active Live connection if already open (e.g. after briefing), else connect
    if (liveStatusRef.current === 'connected') {
      setActivity('listening');
    } else {
      void openVoiceTransportCascade('chat', seq);
    }
  }, [ensurePlayer, openVoiceTransportCascade, stopAudioCapture]);

  // Listen-only briefing starter: NEVER requests the microphone
  const startBriefingListenOnly = useCallback(() => {
    const seq = ++sessionSeqRef.current;

    if (liveStatusRef.current === 'connected') {
      isBriefingRef.current = true;
      setIsBriefingRun(true);
      setActivity('thinking');
      outputTranscriptRef.current = '';
      setStreamingUserText(STRINGS[languageRef.current].playBriefingButton);
      setStreamingAssistantText('');

      if (transportRef.current === 'ephemeral' && ephemeralHandleRef.current) {
        ephemeralHandleRef.current.sendBriefing(languageRef.current);
        return;
      }
      if (
        transportRef.current === 'ws_bridge' &&
        wsRef.current?.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(
          JSON.stringify({ type: 'briefing', language: languageRef.current })
        );
        return;
      }
    }

    void openVoiceTransportCascade('briefing', seq);
  }, [openVoiceTransportCascade]);

  // Tear down whenever mode becomes 'closed'
  useEffect(() => {
    if (mode === 'closed') {
      teardownSession();
    }
  }, [mode, teardownSession]);

  // Handle "Play my briefing" requests strictly in listen-only mode (no getUserMedia)
  useEffect(() => {
    if (briefingRequestKey === lastBriefingKeyRef.current) return;
    lastBriefingKeyRef.current = briefingRequestKey;
    if (mode === 'closed') return;
    startBriefingListenOnly();
  }, [briefingRequestKey, mode, startBriefingListenOnly]);

  // Cleanup on unmount
  useEffect(() => teardownSession, [teardownSession]);

  // 8-second connection safeguard so "Connecting to Gemini Live" never waits forever
  useEffect(() => {
    if (mode === 'closed' || liveStatus !== 'connecting') return;
    const timer = window.setTimeout(() => {
      if (liveStatusRef.current !== 'connecting') return;
      sessionSeqRef.current += 1;
      closeTransports();
      logVoiceFailure('Gemini Live', 'Connection timed out after 8s');
      setVoiceQuotaLimited(false);
      setConnectTimedOut(true);
      setLiveStatus('unavailable');
      setActivity('idle');
      setIsBriefingRun(false);
      isBriefingRef.current = false;
    }, CONNECT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [closeTransports, liveStatus, mode]);

  // Auto-scroll chat thread to newest turn or streaming chunk
  useEffect(() => {
    if (mode !== 'open') return;
    threadEndRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [mode, turns, streamingUserText, streamingAssistantText, reducedMotion]);

  // Smooth RAF audio level loop feeding NeuralVoiceOrb via ref (zero React re-renders at 60fps)
  useEffect(() => {
    if (mode === 'closed') return;
    let rafId = 0;
    let smoothed = 0;
    let lastPillUpdate = 0;

    const tick = (now: number) => {
      if (!document.hidden) {
        let target = 0;
        if (activityRef.current === 'speaking') {
          target = playerRef.current?.getOutputLevel() ?? 0;
        } else if (
          activityRef.current === 'listening' &&
          micStatusRef.current === 'ready' &&
          !isMutedRef.current
        ) {
          target = micLevelRef.current;
        }

        smoothed = smoothed * 0.72 + target * 0.28;
        audioLevelRef.current = smoothed;

        // Only update React state for the minimized floating pill (throttled ~15fps)
        if (mode === 'minimized' && now - lastPillUpdate > 66) {
          lastPillUpdate = now;
          setMinimizedAudioLevel(smoothed);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  // Direct tap handler on the floating voice button (calls getUserMedia on that tap)
  const handleFabTap = () => {
    onChangeMode('open');
    void startTalkWithMic();
  };

  // Direct tap handler on the 180px orb (calls getUserMedia or reconnects on that tap)
  const handleOrbTap = () => {
    if (micStatus !== 'ready') {
      void startTalkWithMic();
      return;
    }
    if (liveStatus === 'unavailable' || liveStatus === 'disconnected') {
      const seq = ++sessionSeqRef.current;
      void openVoiceTransportCascade('chat', seq);
      return;
    }
    if (isMuted) {
      setIsMuted(false);
    }
  };

  const hasMicError =
    micStatus === 'denied' ||
    micStatus === 'frame_blocked' ||
    micStatus === 'not_found' ||
    micStatus === 'in_use';

  // Derive the single clear display phase under the orb
  // Rule: "Muted" shows ONLY when the user taps Mute!
  const displayPhase: VoicePhase = (() => {
    if (liveStatus === 'connecting') return 'connecting';
    if (liveStatus === 'unavailable') return 'unavailable';
    if (activity === 'speaking') return 'speaking';
    if (activity === 'thinking') return 'thinking';
    if (isMuted && micStatus === 'ready') return 'muted';
    if (liveStatus === 'connected' && micStatus === 'ready') return 'listening';
    return 'idle';
  })();

  const handleCloseToPill = () => {
    if (
      hasMicError ||
      liveStatus === 'unavailable' ||
      liveStatus === 'disconnected'
    ) {
      onChangeMode('closed');
      return;
    }
    onChangeMode('minimized');
  };

  const handleEndSession = () => {
    teardownSession();
    onChangeMode('closed');
  };

  const handleSwitchToAsk = () => {
    onChangeMode('closed');
    onOpenAskTab();
  };

  // 1. Floating 56px tricolor voice launcher (bottom-right, above phone tab bar)
  if (mode === 'closed') {
    return (
      <button
        type="button"
        onClick={handleFabTap}
        aria-label={s.voiceFabAria}
        title={s.voiceStates.idle}
        className="voice-gradient-bg voice-fab-glow fixed right-4 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-[var(--radius-full)] text-[var(--color-canvas)] transition-transform hover:scale-105 active:scale-95 cursor-pointer md:bottom-6 md:right-6"
      >
        <Mic className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
      </button>
    );
  }

  // 2. Minimized floating pill (tapping reopens full-screen voice mode)
  if (mode === 'minimized') {
    return (
      <div className="fixed right-4 bottom-20 z-40 flex items-center gap-1 rounded-[var(--radius-full)] border border-[var(--color-border)] bg-[var(--color-voice-surface-glass)] p-1 pl-2.5 backdrop-blur-md md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={() => onChangeMode('open')}
          aria-label={s.voiceControls.resume}
          className="flex min-h-[44px] items-center gap-2.5 pr-2 text-left cursor-pointer"
        >
          <span
            className="voice-gradient-bg h-6 w-6 shrink-0 rounded-[var(--radius-full)]"
            style={
              reducedMotion
                ? undefined
                : { transform: `scale(${1 + minimizedAudioLevel * 0.22})` }
            }
          />
          <span className="flex flex-col leading-tight">
            <span className="text-xs font-semibold text-[var(--color-text)] whitespace-nowrap">
              {s.voiceMinimizedLabel}
            </span>
            <span className="text-[11px] text-[var(--color-accent)] whitespace-nowrap">
              {s.voiceStates[displayPhase]}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleEndSession}
          aria-label={s.voiceControls.stop}
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-full)] text-[var(--color-muted)] transition-colors hover:bg-[var(--color-elevated)] hover:text-[var(--color-risk)] cursor-pointer"
        >
          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // 3. Full-screen Voice Mode on centralized dark canvas
  const isFallbackTransport = transport === 'browser_fallback';
  const chipLabel = isFallbackTransport
    ? s.voiceFallbackChipLabel
    : s.voiceChipLabel;
  const transportSubline =
    liveStatus === 'connected' && transport !== 'none'
      ? isFallbackTransport
        ? s.voiceTransportLabels.browser_fallback
        : liveModelName
        ? `${liveModelName} ${s.metaSeparator} ${s.voiceTransportLabels[transport]}`
        : s.voiceTransportLabels[transport]
      : null;

  const liveChipIconColor =
    liveStatus === 'connected'
      ? isFallbackTransport
        ? 'text-[var(--color-soon)]'
        : 'text-[var(--color-safe)]'
      : liveStatus === 'connecting'
      ? 'text-[var(--color-soon)]'
      : liveStatus === 'unavailable'
      ? 'text-[var(--color-risk)]'
      : 'text-[var(--color-muted)]';

  const micErrorMessage =
    micStatus === 'frame_blocked'
      ? s.voiceMicErrors.frame_blocked
      : micStatus === 'denied'
      ? s.voiceMicErrors.denied
      : micStatus === 'not_found'
      ? s.voiceMicErrors.not_found
      : micStatus === 'in_use'
      ? s.voiceMicErrors.in_use
      : null;

  const currentAppUrl =
    typeof window !== 'undefined' ? window.location.href : '#/';

  const hasStreamingTurn = Boolean(streamingUserText || streamingAssistantText);
  const visibleTurns = hasStreamingTurn
    ? turns.slice(-(MAX_VISIBLE_TURNS - 1))
    : turns.slice(-MAX_VISIBLE_TURNS);
  const streamingPrivacyRefusal =
    streamingAssistantText.length > 0 &&
    isPrivacyRefusal(streamingAssistantText);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={s.voiceMinimizedLabel}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--color-canvas)] px-4 py-4 text-[var(--color-text)] md:px-6 md:py-5"
    >
      {/* Top row: Honest connection chip + model & Live subline + Minimise */}
      <div className="mx-auto flex w-full max-w-[720px] shrink-0 items-start justify-between gap-3">
        <div className="flex flex-col items-start gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)]">
            <Radio
              className={`h-3.5 w-3.5 ${liveChipIconColor}`}
              aria-hidden="true"
            />
            <span>{chipLabel}</span>
          </span>
          {transportSubline && (
            <span className="pl-1 text-[11px] text-[var(--color-muted)]">
              {transportSubline}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleCloseToPill}
          aria-label={s.voiceControls.close}
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Upper stage: Living neural orb + status word directly underneath */}
      <div className="mx-auto flex w-full max-w-[720px] shrink-0 flex-col items-center justify-center pt-1 pb-3 text-center">
        <NeuralVoiceOrb
          phase={displayPhase}
          audioLevelRef={audioLevelRef}
          reducedMotion={reducedMotion}
          ariaLabel={s.voiceTapOrbAria}
          onTap={handleOrbTap}
        />

        <p
          className={`mt-2 text-base font-semibold tracking-tight ${
            displayPhase === 'muted' || displayPhase === 'unavailable'
              ? 'text-[var(--color-risk)]'
              : 'text-[var(--color-text)]'
          }`}
        >
          {displayPhase === 'unavailable'
            ? voiceQuotaLimited
              ? s.voiceQuotaLimitError
              : connectTimedOut
              ? s.voiceConnectTimeout
              : s.voiceStates[displayPhase]
            : s.voiceStates[displayPhase]}
        </p>
      </div>

      {/* Lower half: Scrollable conversation thread (max 720px, 18px text, last 6 turns) or recovery notice */}
      <div className="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
        {micErrorMessage ? (
          <div className="my-auto mx-auto w-full max-w-md rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
            <p className="text-sm font-semibold text-[var(--color-soon)]">
              {micErrorMessage}
            </p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              {s.voiceMicDeniedBody}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {micStatus === 'frame_blocked' && (
                <a
                  href={currentAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-xs font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer"
                >
                  <span>{s.voiceOpenNewTabButton}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={handleSwitchToAsk}
                className={
                  micStatus === 'frame_blocked'
                    ? 'inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-4 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] cursor-pointer'
                    : 'inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-xs font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer'
                }
              >
                <span>{s.voiceMicDeniedAction}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : liveStatus === 'unavailable' ? (
          <div className="my-auto mx-auto w-full max-w-md rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
            <p className="mb-1 text-sm font-semibold text-[var(--color-text)]">
              {voiceQuotaLimited
                ? s.voiceQuotaLimitError
                : connectTimedOut
                ? s.voiceConnectTimeout
                : s.voiceStates.unavailable}
            </p>
            <p className="text-xs text-[var(--color-muted)]">
              {s.voiceMicDeniedBody}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConnectTimedOut(false);
                  setVoiceQuotaLimited(false);
                  const seq = ++sessionSeqRef.current;
                  void openVoiceTransportCascade(
                    micStatus === 'ready' ? 'chat' : 'briefing',
                    seq
                  );
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-btn)] bg-[var(--color-btn-primary-bg)] px-4 text-xs font-semibold text-[var(--color-btn-primary-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.voiceTryAgainButton}</span>
              </button>
              <button
                type="button"
                onClick={handleSwitchToAsk}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-4 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] cursor-pointer"
              >
                <span>{s.voiceMicDeniedAction}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="voice-thread-scroll flex-1 overflow-y-auto px-1 pt-10 pb-2">
            {visibleTurns.length === 0 && !hasStreamingTurn ? (
              <div className="flex h-full items-center justify-center text-center">
                <p className="text-sm text-[var(--color-muted)]">
                  {isBriefingRun
                    ? s.voiceBriefingHint
                    : micStatus === 'ready' && liveStatus === 'connected'
                    ? s.voiceListeningHint
                    : ''}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 pb-2">
                {visibleTurns.map((turn) => (
                  <div key={turn.id} className="flex flex-col gap-3">
                    {turn.userText && (
                      <div className="flex flex-col items-end">
                        <span className="mb-1 px-1 text-xs font-medium text-[var(--color-muted)]">
                          {s.voiceSpeakerYou}
                        </span>
                        <div className="max-w-[85%] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-4 py-2.5 text-left text-[18px] leading-[1.45] text-[var(--color-text)]">
                          {turn.userText}
                        </div>
                      </div>
                    )}

                    {turn.assistantText && (
                      <div className="flex flex-col items-start">
                        <span className="mb-1 px-1 text-xs font-medium text-[var(--color-accent)]">
                          {s.voiceSpeakerSaarthi}
                        </span>
                        <div className="max-w-[88%] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-left text-[18px] leading-[1.45] text-[var(--color-text)]">
                          <span>{turn.assistantText}</span>
                          {turn.interrupted && (
                            <span className="ml-1.5 text-xs font-normal text-[var(--color-muted)]">
                              {s.voiceInterruptedTag}
                            </span>
                          )}
                        </div>
                        {turn.isPrivacyRefusal && (
                          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-muted)]">
                            <Lock
                              className="h-3.5 w-3.5 text-[var(--color-accent)]"
                              aria-hidden="true"
                            />
                            <span>{s.voicePrivacyChip}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {hasStreamingTurn && (
                  <div className="flex flex-col gap-3">
                    {streamingUserText && (
                      <div className="flex flex-col items-end">
                        <span className="mb-1 px-1 text-xs font-medium text-[var(--color-muted)]">
                          {s.voiceSpeakerYou}
                        </span>
                        <div className="max-w-[85%] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-4 py-2.5 text-left text-[18px] leading-[1.45] text-[var(--color-text)]">
                          {streamingUserText}
                        </div>
                      </div>
                    )}

                    {streamingAssistantText && (
                      <div className="flex flex-col items-start">
                        <span className="mb-1 px-1 text-xs font-medium text-[var(--color-accent)]">
                          {s.voiceSpeakerSaarthi}
                        </span>
                        <div className="max-w-[88%] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-left text-[18px] leading-[1.45] text-[var(--color-text)]">
                          {streamingAssistantText}
                        </div>
                        {streamingPrivacyRefusal && (
                          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-muted)]">
                            <Lock
                              className="h-3.5 w-3.5 text-[var(--color-accent)]"
                              aria-hidden="true"
                            />
                            <span>{s.voicePrivacyChip}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div ref={threadEndRef} aria-hidden="true" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls: Mute (enabled whenever mic works), EN/हि, Minimise — all 48px tall */}
      <div className="mx-auto flex w-full max-w-sm shrink-0 items-center justify-center gap-3 pt-3 pb-1">
        <button
          type="button"
          disabled={micStatus !== 'ready'}
          onClick={() => setIsMuted((m) => !m)}
          className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-btn)] border px-4 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap ${
            isMuted && micStatus === 'ready'
              ? 'border-[var(--color-risk)] bg-[var(--color-risk-tint)] text-[var(--color-risk)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
          }`}
        >
          {isMuted && micStatus === 'ready' ? (
            <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {isMuted && micStatus === 'ready'
              ? s.voiceControls.unmute
              : s.voiceControls.mute}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeLanguage(language === 'en' ? 'hi' : 'en')}
          className="inline-flex min-h-[48px] min-w-[76px] items-center justify-center rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
        >
          {language === 'en'
            ? `${s.voiceLangShortEn} / ${s.voiceLangShortHi}`
            : `${s.voiceLangShortHi} / ${s.voiceLangShortEn}`}
        </button>

        <button
          type="button"
          onClick={handleCloseToPill}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] cursor-pointer whitespace-nowrap"
        >
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{s.voiceControls.close}</span>
        </button>
      </div>
    </div>
  );
}
