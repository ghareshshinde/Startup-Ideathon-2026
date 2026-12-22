// Saarthi on the phone: Twilio Programmable Voice Media Streams <-> Gemini Live.
// A caller dials the Twilio number, Twilio fetches POST /twilio/voice, the TwiML connects
// the call to wss://<host>/ws/twilio, and this bridge streams the call's audio to Gemini
// Live with the same household tools the app's voice mode uses. Saarthi never moves money.
//
// Off unless TWILIO_VOICE_ENABLED=1. Set TWILIO_AUTH_TOKEN to reject requests that Twilio
// did not sign, and PUBLIC_BASE_URL (https://...) when the server sits behind a proxy.
import crypto from 'node:crypto';
import type { Server as HttpServer, IncomingMessage } from 'node:http';
import express, { type Express } from 'express';
import type { GoogleGenAI, LiveServerMessage } from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';
import { createHouseholdToolExecutor } from '../../src/engine/householdTools.ts';
import {
  INITIAL_FAMILY_ACCOUNTS,
  INITIAL_FAMILY_MEMBERS,
  createInitialHouseholdItems,
  getTodayISO,
} from '../../src/engine/moneyBrain.ts';
import type { HouseholdSnapshot, Language } from '../../src/types/money.ts';
import {
  buildBriefingPrompt,
  buildLiveConnectConfig,
  getLiveVoiceStatus,
  maskToolArgsDeep,
  sanitizeToolResultNoAccountNumbers,
} from '../liveVoiceBridge.ts';
import { LIVE_SESSION_MAX_MS, assertFreeTierModel, tryConsumeAiQuota } from '../quotaGuard.ts';
import { pcm24kBase64ToTwilioPayload, twilioPayloadToPcm16Base64 } from './audio.ts';
import { buildBusyTwiml, buildConnectStreamTwiml, isValidTwilioSignature } from './twiml.ts';

export const TWILIO_VOICE_PATH = '/twilio/voice';
export const TWILIO_STREAM_PATH = '/ws/twilio';

/** What a phone call adds to the app's voice rules. */
export const PHONE_RULES = [
  'PHONE CALL RULES:',
  'You are answering a phone call on the Saarthi hotline for the Sharma family demo household. The caller hears you through a phone line, so speak slowly and plainly.',
  'Open with one short sentence that you are Saarthi, the family CFO, then give the briefing.',
  'Say amounts in words a listener can follow, such as "nine thousand rupees". Never read out a list longer than three items.',
  'If the caller asks you to pay, transfer or change anything, say you only explain and plan, and that they pay from their own bank or UPI app.',
  'If the caller says goodbye or thanks you at the end, say a one-line goodbye.',
].join('\n');

export interface LiveSessionLike {
  sendRealtimeInput(input: { audio: { data: string; mimeType: string } }): void;
  sendClientContent(content: { turns: { role: string; parts: { text: string }[] }[]; turnComplete: boolean }): void;
  sendToolResponse(response: { functionResponses: { id?: string; name: string; response: { result: unknown } }[] }): void;
  close(): void;
}

export interface LiveCallbacks {
  onmessage: (message: LiveServerMessage) => void;
  onerror?: (e: unknown) => void;
  onclose?: (e: unknown) => void;
}

export type ConnectLive = (model: string, config: unknown, callbacks: LiveCallbacks) => Promise<LiveSessionLike>;

export function demoHouseholdSnapshot(todayISO: string = getTodayISO()): HouseholdSnapshot {
  return {
    members: INITIAL_FAMILY_MEMBERS,
    accounts: INITIAL_FAMILY_ACCOUNTS,
    items: createInitialHouseholdItems(todayISO),
    language: 'en',
    todayISO,
  };
}

function publicBaseUrl(req: IncomingMessage): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  const proto = String(req.headers['x-forwarded-proto'] ?? 'https').split(',')[0].trim();
  return `${proto}://${req.headers.host ?? 'localhost'}`;
}

function callerKey(from: string | undefined): string {
  return `twilio:${crypto.createHash('sha256').update(String(from ?? 'unknown')).digest('hex').slice(0, 16)}`;
}

/** One phone call: Twilio's socket on one side, a Gemini Live session on the other. */
export class TwilioCallSession {
  streamSid: string | null = null;
  private live: LiveSessionLike | null = null;
  private carry: number[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private readonly snapshot: HouseholdSnapshot;
  private readonly language: Language;

  constructor(
    private readonly twilioWs: { readyState: number; send(data: string): void; close(): void },
    private readonly connectLive: ConnectLive,
    private readonly pickModel: () => Promise<string | null>,
    options: { snapshot?: HouseholdSnapshot; language?: Language; maxMs?: number } = {},
  ) {
    this.snapshot = options.snapshot ?? demoHouseholdSnapshot();
    this.language = options.language ?? 'en';
    this.maxMs = options.maxMs ?? LIVE_SESSION_MAX_MS;
  }

  private readonly maxMs: number;

  private sendToTwilio(payload: Record<string, unknown>): void {
    if (this.twilioWs.readyState !== 1) return;
    try {
      this.twilioWs.send(JSON.stringify(payload));
    } catch {
      /* the call already ended */
    }
  }

  /** Handle one Media Streams message from Twilio. */
  async handleTwilioMessage(raw: string): Promise<void> {
    let msg: { event?: string; start?: { streamSid?: string; customParameters?: Record<string, string> }; streamSid?: string; media?: { payload?: string; track?: string } };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg.event === 'start') {
      this.streamSid = msg.start?.streamSid ?? msg.streamSid ?? null;
      await this.startLive();
      return;
    }
    if (msg.event === 'media' && msg.media?.payload && this.live) {
      if (msg.media.track && msg.media.track !== 'inbound') return;
      this.live.sendRealtimeInput({
        audio: { data: twilioPayloadToPcm16Base64(msg.media.payload), mimeType: 'audio/pcm;rate=8000' },
      });
      return;
    }
    if (msg.event === 'stop') this.close();
  }

  private async startLive(): Promise<void> {
    const model = await this.pickModel();
    if (!model) {
      this.close();
      return;
    }
    assertFreeTierModel(model);
    const config = buildLiveConnectConfig(this.language, this.snapshot.todayISO) as { systemInstruction?: unknown };
    config.systemInstruction = `${String(config.systemInstruction ?? '')}\n${PHONE_RULES}`;
    this.live = await this.connectLive(model, config, {
      onmessage: (m) => this.handleLiveMessage(m),
      onerror: () => this.close(),
      onclose: () => this.close(),
    });
    this.live.sendClientContent({ turns: [{ role: 'user', parts: [{ text: buildBriefingPrompt(this.language) }] }], turnComplete: true });
    this.timer = setTimeout(() => this.close(), this.maxMs);
  }

  /** Handle one Gemini Live message: audio back to the caller, tools on the household. */
  handleLiveMessage(message: LiveServerMessage): void {
    if (this.closed) return;
    const content = message.serverContent;
    for (const part of content?.modelTurn?.parts ?? []) {
      if (part.inlineData?.data && this.streamSid) {
        const { payload, carry } = pcm24kBase64ToTwilioPayload(part.inlineData.data, this.carry);
        this.carry = carry;
        if (payload) this.sendToTwilio({ event: 'media', streamSid: this.streamSid, media: { payload } });
      }
    }
    if (content?.interrupted && this.streamSid) {
      // The caller spoke over Saarthi: drop audio Twilio has not played yet.
      this.carry = [];
      this.sendToTwilio({ event: 'clear', streamSid: this.streamSid });
    }
    const calls = message.toolCall?.functionCalls;
    if (calls?.length && this.live) {
      const executor = createHouseholdToolExecutor(this.snapshot);
      const functionResponses = calls.map((call) => {
        const name = call.name ?? '';
        const args = maskToolArgsDeep(call.args ?? {}) as Record<string, unknown>;
        return { id: call.id, name, response: { result: sanitizeToolResultNoAccountNumbers(executor.executeTool(name, args)) } };
      });
      this.live.sendToolResponse({ functionResponses });
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    try {
      this.live?.close();
    } catch {
      /* ignore */
    }
    this.live = null;
    try {
      this.twilioWs.close();
    } catch {
      /* ignore */
    }
  }
}

/** Mount the Twilio webhook and the Media Streams socket. Does nothing unless enabled. */
export function attachTwilioVoice(
  app: Express,
  httpServer: HttpServer,
  createGeminiClient: (apiVersion?: string) => GoogleGenAI,
  connectLiveOverride?: ConnectLive,
): boolean {
  if (process.env.TWILIO_VOICE_ENABLED !== '1') return false;
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();

  app.post(TWILIO_VOICE_PATH, express.urlencoded({ extended: false, limit: '20kb' }), (req, res) => {
    const params = Object.fromEntries(Object.entries(req.body ?? {}).map(([k, v]) => [k, String(v)]));
    const base = publicBaseUrl(req);
    if (authToken && !isValidTwilioSignature(authToken, req.header('x-twilio-signature'), `${base}${req.originalUrl}`, params)) {
      res.status(403).send('Forbidden');
      return;
    }
    res.type('text/xml');
    const quota = tryConsumeAiQuota(callerKey(params.From), 'live');
    if (!quota.ok) {
      res.send(buildBusyTwiml('Saarthi has reached its free call limit for today. Please try again tomorrow.'));
      return;
    }
    const wsUrl = `${base.replace(/^http/, 'ws')}${TWILIO_STREAM_PATH}`;
    res.send(buildConnectStreamTwiml(wsUrl, 'en'));
  });

  const connectLive: ConnectLive =
    connectLiveOverride ??
    (async (model, config, callbacks) => {
      const ai = createGeminiClient('v1beta');
      return (await ai.live.connect({ model, config: config as never, callbacks: callbacks as never })) as unknown as LiveSessionLike;
    });
  const pickModel = async () => {
    const status = await getLiveVoiceStatus();
    return status.ok && status.model ? status.model : null;
  };

  const wss = new WebSocketServer({ noServer: true });
  httpServer.on('upgrade', (request, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname !== TWILIO_STREAM_PATH) return;
    wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request));
  });
  wss.on('connection', (ws: WebSocket) => {
    const call = new TwilioCallSession(ws, connectLive, pickModel);
    ws.on('message', (data) => {
      void call.handleTwilioMessage(data.toString()).catch(() => call.close());
    });
    ws.on('close', () => call.close());
    ws.on('error', () => call.close());
  });
  return true;
}
