import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanFields, judgePaper, paperWorth } from '../src/engine/paperVerdict.ts';
import { SAMPLE_PAPERS } from '../src/engine/samplePapers.ts';
import { figuresMatch, standardLetter } from '../server/letterWriter.ts';
import { cupboardFacts, cleanPapers, localAnswer } from '../server/familyAgent.ts';
import { isMoneyThatCounts, readMoneyMailByRules } from '../server/ruleReader.ts';
import { balanceSheet } from '../saarthi/app/family-data.js';

const today = '2026-12-18';
const paper = (o: Record<string, unknown>, id = 1) => { const p = cleanFields(o), verdict = judgePaper(p, today); return { id, paper: p, verdict, worth: paperWorth(p, verdict) }; };
const fd = { kind: 'fixed_deposit', issuer: 'Harbour Bank', holder: 'Rajesh Sharma', amount: 200000, maturityAmount: 244478, keyDate: '2024-03-12', nominee: 'blank', refTail: 'FD-7714' };

test('an approved deposit raises net worth by exactly its amount', () => {
  const a = balanceSheet([]), b = balanceSheet([paper(fd)]);
  assert.equal(a.netWorth, 5275230);
  assert.equal(b.netWorth - a.netWorth, 244478);
  assert.equal(b.totals.own, b.rows.own.reduce((t: number, r: { amount: number }) => t + r.amount, 0));
});
test('an approved paper bill lowers it and shows in money out', () => {
  const a = balanceSheet([]), b = balanceSheet([paper({ kind: 'bill', issuer: 'Gas Agency', holder: 'Rajesh Sharma', amount: 1100, keyDate: '2026-12-28' })]);
  assert.equal(b.netWorth - a.netWorth, -1100);
  assert.equal(b.totals.out - a.totals.out, 1100);
});
test('cover that has not matured, unpriced shares and receipts add nothing', () => {
  assert.equal(paper({ kind: 'insurance_policy', issuer: 'LIC', amount: 500000, keyDate: '2040-01-01' }).worth, 0);
  assert.equal(paper({ kind: 'share_certificate', issuer: 'ITC', units: 100 }).worth, 0);
  assert.equal(paper({ kind: 'receipt', issuer: 'City Power', amount: 900 }).worth, 0);
});
test('Ask gives the same net worth as the map', () => {
  const p = paper(fd), sent = cleanPapers([{ title: p.verdict.title, amount: p.verdict.amount, check: true, worth: p.worth, say: 'x', next: 'y' }]);
  assert.match(cupboardFacts(sent), /₹55,19,708/);
  assert.match(localAnswer('What is our net worth?', sent).answerEn, /₹55,19,708/);
  assert.match(localAnswer('What is our net worth?', []).answerEn, /₹52,75,230/);
});
test('every sample letter carries only figures from its paper', () => {
  for (const s of SAMPLE_PAPERS) {
    const l = standardLetter(cleanFields(s.fields as never), today);
    assert.ok(figuresMatch(l.en, cleanFields(s.fields as never), today), s.id + ' en'); assert.ok(figuresMatch(l.hi, cleanFields(s.fields as never), today), s.id + ' hi');
    assert.doesNotMatch(l.en + l.hi, /undefined|null|—|–/);
  }
});
test('a letter with a made-up figure is refused', () => {
  const p = cleanFields(fd);
  assert.equal(figuresMatch('Please pay ₹2,44,478 due 12 March 2024', p, today), true);
  assert.equal(figuresMatch('Please pay ₹2,50,000 due 12 March 2024', p, today), false);
  assert.equal(figuresMatch('कृपया ₹२,५०,००० दीजिए', p, today), false);
});
test('offers and failed payments are not money, a real alert is', () => {
  assert.equal(isMoneyThatCounts('You are eligible for a pre-approved loan up to Rs 5,00,000'), false);
  assert.equal(isMoneyThatCounts('Rs 5,000 could not be debited due to insufficient balance'), false);
  assert.equal(readMoneyMailByRules('From: HDFC Bank\nRs 1,249 debited from A/c XX1234 on 12-12-2026', today)[0].amount, 1249);
});
