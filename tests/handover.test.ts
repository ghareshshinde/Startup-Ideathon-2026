import test from 'node:test';
import assert from 'node:assert/strict';
import { handover } from '../saarthi/app/family-data.js';
import { localAnswer } from '../server/familyAgent.ts';

const paper = (nominee: string, amount: number, bucket = 'check') => ({ paper: { holder: 'Mr Rajesh Sharma', nominee }, verdict: { amount, bucket } });
test('money without a nominee is kept apart from money the family can reach', () => {
  const h = handover('david', [paper('blank', 244478), paper('named', 412500, 'in'), paper('not_shown', 100)]);
  assert.equal(h.openTotal, 61500 + 244478); assert.equal(h.readyTotal, 412500); assert.equal(h.unknown.length, 1);
  assert.deepEqual(h.payments.map((i: { id: string }) => i.id), ['power', 'card']);
});
test('a person whose accounts all have nominees leaves nothing open', () => assert.equal(handover('alex').openTotal, 0));
test('offline answer covers the absence question', () => assert.match(localAnswer("If Dad weren't here, what should Mom do first?", []).answerEn, /no nominee/));
