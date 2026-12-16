import test from 'node:test';
import assert from 'node:assert/strict';
import type { GoogleGenAI } from '@google/genai';
import { askLive, firstOf } from '../server/geminiJson.ts';

const fake = (script: (send: (m: object) => void, n: number) => void) => {
  const sent: object[] = []; let closed = 0;
  const ai = { live: { connect: async ({ callbacks }: { callbacks: { onmessage: (m: object) => void } }) => {
    setTimeout(() => callbacks.onmessage({ setupComplete: {} }), 1);
    return { sendRealtimeInput: (x: object) => { sent.push(x); if ('text' in x) setTimeout(() => script(callbacks.onmessage, sent.length), 1); }, close: () => { closed++; } };
  } } } as unknown as GoogleGenAI;
  return { ai, sent, closed: () => closed };
};
const Q = { model: 'm', system: 's', text: 't', image: { data: 'x', mimeType: 'image/jpeg' }, schema: {}, timeoutMs: 500 };
const result = { toolCall: { functionCalls: [{ name: 'save_result', args: { kind: 'bill' } }] } };

test('sends the photo once, takes the tool call as the answer and closes', async () => {
  const f = fake((m) => m(result));
  assert.deepEqual(await askLive(f.ai, Q), { kind: 'bill' }); assert.equal(f.sent.length, 2); assert.equal(f.closed(), 1);
});
test('asks once more if it talks instead of saving, then gives up', async () => {
  const good = fake((m, n) => m(n > 2 ? result : { serverContent: { turnComplete: true } }));
  assert.deepEqual(await askLive(good.ai, Q), { kind: 'bill' });
  await assert.rejects(askLive(fake((m) => m({ serverContent: { turnComplete: true } })).ai, Q), /no result/);
  await assert.rejects(askLive(fake(() => {}).ai, { ...Q, timeoutMs: 30 }), /TIMEOUT/);
});
test('falls through to the next model and says which one answered', async () => {
  const r = await firstOf([['A', async () => { throw new Error('429'); }], ['B', async () => 7]]);
  assert.deepEqual(r, { value: 7, by: 'B' });
});
