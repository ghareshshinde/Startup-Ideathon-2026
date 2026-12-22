import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, test } from 'node:test';
import express from 'express';
import {
  linearToMulaw,
  mulawToLinear,
  pcm24kBase64ToTwilioPayload,
  twilioPayloadToPcm16Base64,
} from '../server/twilio/audio.ts';
import { buildConnectStreamTwiml, computeTwilioSignature, isValidTwilioSignature } from '../server/twilio/twiml.ts';
import { PHONE_RULES, TwilioCallSession, attachTwilioVoice, type LiveCallbacks } from '../server/twilio/mediaStreamBridge.ts';

describe('twilio audio', () => {
  test('mu-law round trip stays within the codec step size', () => {
    for (const s of [0, 100, -100, 1000, -1000, 8000, -8000, 30000, -30000]) {
      const back = mulawToLinear(linearToMulaw(s));
      assert.ok(Math.abs(back - s) <= Math.max(16, Math.abs(s) * 0.07), `${s} -> ${back}`);
    }
  });

  test('a Twilio payload becomes 16-bit PCM with two bytes per sample', () => {
    const payload = Buffer.from([0xff, 0x7f, 0x00, 0x80]).toString('base64');
    assert.equal(Buffer.from(twilioPayloadToPcm16Base64(payload), 'base64').length, 8);
  });

  test('24 kHz output is downsampled by three and keeps leftover samples', () => {
    const pcm = Buffer.alloc(14); // 7 samples
    for (let i = 0; i < 7; i++) pcm.writeInt16LE(1000, i * 2);
    const first = pcm24kBase64ToTwilioPayload(pcm.toString('base64'));
    assert.equal(Buffer.from(first.payload, 'base64').length, 2);
    assert.equal(first.carry.length, 1);
    const second = pcm24kBase64ToTwilioPayload(Buffer.alloc(4).toString('base64'), first.carry);
    assert.equal(Buffer.from(second.payload, 'base64').length, 1);
    assert.equal(second.carry.length, 0);
  });
});

describe('twiml and signatures', () => {
  test('connect TwiML points the stream at the socket and escapes the URL', () => {
    const xml = buildConnectStreamTwiml('wss://example.test/ws/twilio?a=1&b=2');
    assert.match(xml, /<Connect>/);
    assert.match(xml, /url="wss:\/\/example\.test\/ws\/twilio\?a=1&amp;b=2"/);
  });

  test('signature validates and rejects any change', () => {
    const url = 'https://example.test/twilio/voice';
    const params = { CallSid: 'CA123', From: '+15550100' };
    const sig = computeTwilioSignature('secret', url, params);
    assert.equal(isValidTwilioSignature('secret', sig, url, params), true);
    assert.equal(isValidTwilioSignature('secret', sig, url, { ...params, From: '+15550199' }), false);
    assert.equal(isValidTwilioSignature('other', sig, url, params), false);
    assert.equal(isValidTwilioSignature('secret', undefined, url, params), false);
  });
});

function fakes() {
  const toTwilio: Record<string, unknown>[] = [];
  const ws = { readyState: 1, send: (d: string) => { toTwilio.push(JSON.parse(d)); }, close: () => { ws.readyState = 3; } };
  const live = { inputs: [] as unknown[], content: [] as unknown[], tools: [] as unknown[], closed: false, config: null as unknown, callbacks: null as LiveCallbacks | null };
  const session = {
    sendRealtimeInput: (i: unknown) => live.inputs.push(i),
    sendClientContent: (c: unknown) => live.content.push(c),
    sendToolResponse: (r: unknown) => live.tools.push(r),
    close: () => { live.closed = true; },
  };
  const call = new TwilioCallSession(ws, async (_m, config, callbacks) => {
    live.config = config;
    live.callbacks = callbacks;
    return session;
  }, async () => 'gemini-4-live');
  return { ws, toTwilio, live, call };
}

describe('twilio call session', () => {
  test('a call starts Gemini Live with phone rules and the briefing', async () => {
    const { live, call } = fakes();
    await call.handleTwilioMessage(JSON.stringify({ event: 'start', start: { streamSid: 'MZ1' } }));
    assert.equal(call.streamSid, 'MZ1');
    assert.match(String((live.config as { systemInstruction: string }).systemInstruction), /PHONE CALL RULES/);
    assert.ok(PHONE_RULES.includes('UPI'));
    assert.equal(live.content.length, 1);
    call.close();
  });

  test('caller audio goes to Gemini as 8 kHz PCM, and Gemini audio comes back as Twilio media', async () => {
    const { toTwilio, live, call } = fakes();
    await call.handleTwilioMessage(JSON.stringify({ event: 'start', start: { streamSid: 'MZ2' } }));
    await call.handleTwilioMessage(JSON.stringify({ event: 'media', media: { track: 'inbound', payload: Buffer.alloc(160, 0xff).toString('base64') } }));
    assert.deepEqual((live.inputs[0] as { audio: { mimeType: string } }).audio.mimeType, 'audio/pcm;rate=8000');
    live.callbacks!.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { data: Buffer.alloc(960).toString('base64'), mimeType: 'audio/pcm' } }] } } } as never);
    const media = toTwilio.find((m) => m.event === 'media') as { streamSid: string; media: { payload: string } };
    assert.equal(media.streamSid, 'MZ2');
    assert.equal(Buffer.from(media.media.payload, 'base64').length, 160);
    live.callbacks!.onmessage({ serverContent: { interrupted: true } } as never);
    assert.ok(toTwilio.some((m) => m.event === 'clear'));
    call.close();
  });

  test('tool calls run on the demo household with no account numbers', async () => {
    const { live, call } = fakes();
    await call.handleTwilioMessage(JSON.stringify({ event: 'start', start: { streamSid: 'MZ3' } }));
    live.callbacks!.onmessage({ toolCall: { functionCalls: [{ id: 't1', name: 'get_overview', args: {} }] } } as never);
    const resp = live.tools[0] as { functionResponses: { name: string; response: { result: { netWorthFormatted?: string } } }[] };
    assert.equal(resp.functionResponses[0].name, 'get_overview');
    assert.match(String(resp.functionResponses[0].response.result.netWorthFormatted), /₹/);
    assert.doesNotMatch(JSON.stringify(resp), /\b\d{9,18}\b/);
    call.close();
  });

  test('stop ends the Gemini session and the socket', async () => {
    const { ws, live, call } = fakes();
    await call.handleTwilioMessage(JSON.stringify({ event: 'start', start: { streamSid: 'MZ4' } }));
    await call.handleTwilioMessage(JSON.stringify({ event: 'stop' }));
    assert.equal(live.closed, true);
    assert.equal(ws.readyState, 3);
  });
});

describe('twilio webhook', () => {
  test('stays off unless enabled', () => {
    delete process.env.TWILIO_VOICE_ENABLED;
    assert.equal(attachTwilioVoice(express(), http.createServer(), (() => null) as never), false);
  });

  test('returns Connect Stream TwiML for a signed request and 403 for an unsigned one', async () => {
    process.env.TWILIO_VOICE_ENABLED = '1';
    process.env.TWILIO_AUTH_TOKEN = 'secret';
    process.env.PUBLIC_BASE_URL = 'https://saarthi.example';
    const app = express();
    const server = http.createServer(app);
    assert.equal(attachTwilioVoice(app, server, (() => null) as never), true);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    try {
      const params = { CallSid: 'CA9', From: '+15550100' };
      const body = new URLSearchParams(params).toString();
      const sig = computeTwilioSignature('secret', 'https://saarthi.example/twilio/voice', params);
      const ok = await fetch(`http://127.0.0.1:${port}/twilio/voice`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': sig }, body });
      assert.equal(ok.status, 200);
      assert.match(await ok.text(), /<Stream url="wss:\/\/saarthi\.example\/ws\/twilio">/);
      const bad = await fetch(`http://127.0.0.1:${port}/twilio/voice`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
      assert.equal(bad.status, 403);
    } finally {
      server.close();
      delete process.env.TWILIO_VOICE_ENABLED;
      delete process.env.TWILIO_AUTH_TOKEN;
      delete process.env.PUBLIC_BASE_URL;
    }
  });
});
