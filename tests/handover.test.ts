import test from 'node:test';
import assert from 'node:assert/strict';
import { balanceSheet, handover } from '../saarthi/app/family-data.js';
import { localAnswer, NOMINEE_FACTS } from '../server/familyAgent.ts';

const paper = (nominee: string, amount: number, bucket = 'check') => ({ paper: { holder: 'Mr Rajesh Sharma', nominee }, verdict: { amount, bucket } });
test('money without a nominee is kept apart from money the family can reach', () => {
  const h = handover('david', [paper('blank', 244478), paper('named', 412500, 'in'), paper('not_shown', 100)]);
  assert.equal(h.openTotal, 61500 + 244478); assert.equal(h.readyTotal, 412500); assert.equal(h.unknown.length, 1);
  assert.deepEqual(h.payments.map((i: { id: string }) => i.id), ['power', 'card']);
});
test('a person whose accounts all have nominees leaves nothing open', () => assert.equal(handover('alex').openTotal, 0));
test('offline answer says what is still missing', () => assert.match(localAnswer("Is everything in place for Mom?", []).answerEn, /no nominee yet/));
test('net worth is exactly the rows above it, and matches what the assistant is told', () => {
  const b = balanceSheet(), add = (l: { amount: number }[]) => l.reduce((a, x) => a + x.amount, 0);
  assert.equal(b.netWorth, add(b.rows.own) - add(b.rows.owe)); assert.equal(b.month, add(b.rows.in) - add(b.rows.out));
  const rs = (n: number) => n.toLocaleString('en-IN');
  for (const n of [b.netWorth, b.totals.own, b.totals.owe, b.totals.in, b.totals.out]) assert.ok(NOMINEE_FACTS.includes(rs(n)), rs(n));
});
