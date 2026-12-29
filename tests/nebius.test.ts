/** Runs the app's own routes against a local stand-in for Token Factory. No key and no credits are used. */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

type Body = { model: string; messages: Array<Record<string, any>>; tools?: any[]; response_format?: any };
const sent: Array<{ url: string; auth?: string; body: Body }> = [];
let answer: (b: Body) => { status?: number; message?: Record<string, unknown> } = () => ({});
let fake: http.Server, app: http.Server, base = '';
let resetQuota: () => void;
let toJsonSchema: (s: unknown) => Record<string, unknown>;

const listen = (h: http.RequestListener) => new Promise<http.Server>((ok) => { const s = http.createServer(h); s.listen(0, '127.0.0.1', () => ok(s)); });
const url = (s: http.Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
const post = async (path: string, body: unknown) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, json: (await r.json()) as Record<string, any> };
};

describe('Nebius Token Factory provider', () => {
  before(async () => {
    fake = await listen((req, res) => {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        const body = JSON.parse(raw) as Body;
        sent.push({ url: req.url ?? '', auth: req.headers.authorization, body });
        const a = answer(body);
        res.writeHead(a.status ?? 200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(a.message ? { choices: [{ message: a.message }] } : { error: 'prompt text echoed here' }));
      });
    });
    Object.assign(process.env, { SAARTHI_NO_LISTEN: '1', NEBIUS_API_KEY: 'test-nebius', NEBIUS_BASE_URL: `${url(fake)}/v1`, NEBIUS_MODEL: '', GEMINI_API_KEY: '' });
    ({ resetQuotaCountersForTests: resetQuota } = await import('../server/quotaGuard.ts'));
    ({ toJsonSchema } = await import('../server/nebius.ts'));
    const { createSaarthiApp } = await import('../server.ts');
    app = await listen(createSaarthiApp({ authMiddleware: (req: Request, _res: Response, next: NextFunction) => { req.user = { uid: 'u1' } as never; next(); } }));
    base = url(app);
  });
  after(() => { app.close(); fake.close(); });
  beforeEach(() => { sent.length = 0; resetQuota(); });

  it('turns the app schemas into standard JSON Schema', () => {
    assert.deepEqual(toJsonSchema({ type: 'OBJECT', properties: { a: { type: 'NUMBER', nullable: true }, k: { type: 'STRING', enum: ['x'] } }, required: ['k'] }),
      { type: 'object', properties: { a: { type: ['number', 'null'] }, k: { type: 'string', enum: ['x'] } }, required: ['k'] });
  });

  it('reads a paper photo with Nemotron, and the verdict stays in code', async () => {
    answer = () => ({ message: { content: '<think>looking</think>```json\n{"kind":"fixed_deposit","issuer":"Northgate Bank","holder":"Rajesh","amount":50000,"keyDate":"2019-06-03","nominee":"blank","quotes":{"amount":"Rs 50,000"}}\n```' } });
    const r = await post('/api/papers/read', { image: 'data:image/jpeg;base64,AAAA', today: '2026-12-29' });
    assert.equal(r.status, 200);
    assert.equal(r.json.paper.amount, 50000);
    assert.deepEqual(r.json.readers, ['Nemotron 3.5 Super VL on Nebius']);
    assert.ok(r.json.verdict);
    const { url: path, auth, body } = sent[0];
    assert.equal(path, '/v1/chat/completions');
    assert.equal(auth, 'Bearer test-nebius');
    assert.equal(body.model, 'nvidia/Nemotron-3.5-Super-VL');
    assert.equal(body.messages[0].content[0].image_url.url, 'data:image/jpeg;base64,AAAA');
    assert.equal(body.response_format.type, 'json_schema');
  });

  it('answers a family question by calling a household tool and quoting its figure', async () => {
    answer = (b) => {
      const tool = b.messages.find((m) => m.role === 'tool');
      if (!tool) return { message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_account', arguments: '{"name_or_bank":"Harbour"}' } }] } };
      return { message: { content: 'Harbour Bank has ₹18,200.' } };
    };
    const r = await post('/api/family/ask', { question: 'How much is in Harbour Bank?', language: 'en' });
    assert.equal(r.json.answer, 'Harbour Bank has ₹18,200.');
    assert.equal(r.json.engine, 'nebius');
    assert.equal(r.json.verified, true);
    assert.deepEqual(r.json.toolsUsed, ['get_account']);
    assert.equal(sent.length, 2);
    assert.equal(sent[1].body.messages.at(-1)?.tool_call_id, 'c1');
    assert.equal(sent[0].body.tools?.length, 6);
  });

  it('refuses a rupee figure that no tool returned', async () => {
    answer = (b) => b.messages.some((m) => m.role === 'tool')
      ? { message: { content: 'You have ₹9,99,999 spare.' } }
      : { message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_overview', arguments: '{}' } }] } };
    const r = await post('/api/family/ask', { question: 'How much is spare?', language: 'en' });
    assert.equal(r.json.verified, false);
    assert.doesNotMatch(r.json.answer, /9,99,999/);
  });

  it('masks IDs before Token Factory and reads money mail in one batch', async () => {
    answer = () => ({ message: { content: '{"results":[{"messageId":"m1","items":[]}]}' } });
    const r = await post('/api/read', { messages: [{ id: 'm1', maskedText: 'From: City Power. Bill Rs 3,240 due 18 Dec 2026. PAN ABCDE1234F' }], referenceDate: '2026-12-10' });
    assert.equal(r.json.by, 'Nemotron 3.5 Super VL on Nebius');
    assert.doesNotMatch(JSON.stringify(sent[0].body), /ABCDE1234F/);
  });

  it('falls back to rules, never another model, and does not leak the error body', async () => {
    answer = () => ({ status: 503 });
    const r = await post('/api/family/ask', { question: 'Who has no nominee?', language: 'en' });
    assert.equal(r.json.engine, 'rules');
    assert.match(r.json.note, /503/);
    assert.doesNotMatch(r.json.note, /echoed/);
    const live = await (await fetch(`${base}/api/live-status`)).json() as { ok: boolean };
    assert.equal(live.ok, false);
    const health = await (await fetch(`${base}/api/health`)).json() as { aiProvider: string };
    assert.equal(health.aiProvider, 'nebius-token-factory');
  });
});
