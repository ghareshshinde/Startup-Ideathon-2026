import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { answer, cleanFields, disagreements, judgePaper, rupees, span, totals, type PaperFields } from '../src/engine/paperVerdict.ts';
import { SAMPLE_PAPERS } from '../src/engine/samplePapers.ts';
const SAMPLE = (id: string) => SAMPLE_PAPERS.find((x) => x.id === id)!.fields;
import { PaperDetector } from '../src/engine/paperDetector.ts';

const today = '2026-12-18';
const f = (o: Record<string, unknown>, unsure: string[] = []): PaperFields => cleanFields(o, unsure);
const fd = { kind: 'fixed_deposit', issuer: 'Harbour Bank', holder: 'Rajesh Sharma', amount: 200000, maturityAmount: 244478, keyDate: '2024-03-12', nominee: 'blank', refTail: 'FD-7714' };

test('a matured deposit is money to check, never money held', () => {
  const v = judgePaper(f(fd), today);
  assert.equal(v.bucket, 'check');
  assert.equal(v.amount, 244478);
  assert.match(v.say, /2 years 9 months ago/);
  assert.deepEqual(v.flags, ['No nominee on this paper']);
  assert.equal(totals([v]).held, 0);
});
test('a running deposit is held', () => assert.equal(judgePaper(f({ ...fd, keyDate: '2027-03-12' }), today).bucket, 'held'));
test('a deposit that matures today is not late', () => assert.equal(judgePaper(f({ ...fd, keyDate: today }), today).bucket, 'held'));
test('the same paper is counted once, even in a second photo', () => {
  const v = judgePaper(f({ ...fd, issuer: 'HARBOUR BANK LTD' }), today, [f(fd)]);
  assert.equal(v.duplicateOf, 'drawer');
  assert.equal(totals([judgePaper(f(fd), today), v]).check, 244478);
});
test('two deposits of the same amount with different numbers are two papers', () =>
  assert.equal(judgePaper(f({ ...fd, refTail: '9001' }), today, [f(fd)]).duplicateOf, null));
test('a bill already in the mail is not counted again', () => {
  const v = judgePaper(f({ kind: 'bill', issuer: 'City Power', amount: 3240 }), today, [], [{ name: 'Electricity bill', provider: 'City Power', amount: 3240 }]);
  assert.equal(v.duplicateOf, 'mail');
  assert.equal(totals([v]).out, 0);
});
test('a field the second look cannot confirm is asked, not guessed', () => {
  const v = judgePaper(f(fd, ['keyDate']), today);
  assert.equal(v.bucket, 'ask');
  assert.equal(v.amount, null);
});
test('a policy maturing soon is money coming in', () => {
  const v = judgePaper(f({ kind: 'insurance_policy', issuer: 'Evergreen Life', amount: 300000, keyDate: '2027-01-10', nominee: 'named' }), today);
  assert.equal(v.bucket, 'in');
  assert.match(v.say, /23 days/);
});
test('shares are never given a value the paper does not show', () => {
  const v = judgePaper(f({ kind: 'share_certificate', issuer: 'Deccan Cotton Mills', units: 100 }), today);
  assert.equal(v.amount, null);
  assert.equal(totals([v]).unpriced, 1);
});
test('an old passbook is to check, a recent one is held', () => {
  const p = { kind: 'passbook', issuer: 'Northgate Bank', amount: 38412 };
  assert.equal(judgePaper(f({ ...p, lastEntryDate: '2019-08-21' }), today).bucket, 'check');
  assert.equal(judgePaper(f({ ...p, lastEntryDate: '2026-10-01' }), today).bucket, 'held');
});
test('money lent is owed to the family', () => {
  assert.equal(judgePaper(f({ kind: 'money_lent', issuer: 'Ravi', amount: 50000, keyDate: '2027-02-01' }), today).bucket, 'in');
  assert.equal(judgePaper(f({ kind: 'money_lent', issuer: 'Ravi', amount: 50000, keyDate: '2026-11-08' }), today).bucket, 'check');
});
test('model output is cleaned: bad dates, words and negatives become blank', () => {
  const p = f({ kind: 'cheque', amount: '₹2,00,000/-', maturityAmount: -5, keyDate: '2024-02-31', issuer: 42 });
  assert.deepEqual([p.kind, p.amount, p.maturityAmount, p.keyDate, p.issuer], ['other', 200000, null, null, null]);
});
test('indian numbering and calendar spans', () => {
  assert.equal(rupees(244478), '₹2,44,478');
  assert.equal(span('2026-12-10', today), '8 days');
});

const frame = (seed: number) => Uint8Array.from({ length: 1728 }, (_, i) => ((i * 37 + seed * 91) % 11 < 5 ? 235 : 60));
test('detector snaps once per paper, only when it is still', () => {
  const d = new PaperDetector();
  const out = [1, 1, 1, 1, 1, 1].map((s) => d.push(frame(s)));
  assert.equal(out.filter((x) => x === 'snap').length, 1);
  const next = [2, 2, 2, 2, 2].map((s) => d.push(frame(s)));
  assert.equal(next.filter((x) => x === 'snap').length, 1);
});
test('detector ignores an empty table', () => {
  const d = new PaperDetector(); const blank = new Uint8Array(1728).fill(90);
  assert.ok([0, 0, 0, 0, 0].every(() => d.push(blank) !== 'snap'));
});

test('two pale papers that look alike are both read, a shaky hand is not', () => {
  const d = new PaperDetector(); let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const page = (k: number) => Uint8Array.from({ length: 1728 }, (_, i) => (i % 48 < 8 || i % 48 > 40 ? 80 : 225 - (i % (6 + k) === 0 ? 70 : 0)));
  const hold = (f: Uint8Array) => Array.from({ length: 8 }, () => d.push(f.map((v) => v + Math.round(rnd() * 2)))).filter((r) => r === 'snap').length;
  assert.equal(hold(page(1)), 1);
  assert.equal(hold(page(1)), 0);
  assert.equal(hold(page(3)), 1);
});

test('printed titles and capitals never reach the next step', () => {
  const p = cleanFields({ ...SAMPLE('fd'), issuer: 'HARBOUR BANK', holder: 'Mr. RAJESH SHARMA' });
  assert.equal(p.holder, 'Rajesh Sharma'); assert.equal(p.issuer, 'Harbour Bank');
  assert.match(judgePaper(p, '2026-12-16').next, /^Rajesh takes/);
  assert.equal(cleanFields({ kind: 'bill', issuer: 'LIC', holder: 'SMT MARIA CARTER' }).issuer, 'LIC');
});
test('a value two readings disagree on is asked about, not used', () => {
  const a = cleanFields(SAMPLE('bond')), b = cleanFields({ ...SAMPLE('bond'), maturityAmount: 412000, issuer: 'EVERGREEN LIFE' });
  assert.deepEqual(disagreements(a, b), ['maturityAmount']);
  assert.equal(cleanFields(SAMPLE('bond'), disagreements(a, b)).maturityAmount, null);
});

test('an unclear maturity amount is asked, never replaced by the deposit amount', () => {
  for (const id of ['fd', 'bond']) {
    const v = judgePaper(cleanFields(SAMPLE(id), ['maturityAmount']), '2026-12-16');
    assert.equal(v.bucket, 'ask'); assert.equal(v.amount, null);
  }
});

/* Shared cases: plain JSON, so the main Saarthi app can prove its own copy of these rules against the same file. */
const CASES = JSON.parse(readFileSync(new URL('../src/engine/paperCases.json', import.meta.url), 'utf8'));
for (const c of CASES) {
  test(`case: ${c.name}`, () => {
    const v = judgePaper(f(c.paper, c.unsure), c.today, [], [], c.helper);
    for (const k of Object.keys(c.expect)) assert.equal(v[k as keyof typeof v], c.expect[k], k);
    const all = [v.say, v.sayHi, v.next, v.nextHi].join(' ');
    assert.doesNotMatch(all, /undefined|null|NaN/);
    assert.ok(/[ऀ-ॿ]/.test(v.nextHi), 'Hindi next step');
    const named = [c.paper.holder, c.paper.issuer, c.helper].join(' ');
    for (const n of ['Arjun', 'Dad']) if (!named.includes(n)) assert.ok(!all.includes(n), `${n} is from the demo family`);
  });
}
test('a typed answer finishes the paper, nonsense does not', () => {
  const p = f({ ...fd, maturityAmount: null, amount: 244478 }, ['amount']);
  assert.equal(judgePaper(p, today).missing, 'amount');
  for (const bad of ['', 'abc', '-5', '0']) assert.equal(answer(p, 'amount', bad), null);
  const done = answer(p, 'amount', '₹2,44,478')!;
  const v = judgePaper(done, today);
  assert.deepEqual([v.bucket, v.amount, v.missing, done.typed, done.unsure], ['check', 244478, null, ['amount'], []]);
  assert.equal(answer(p, 'keyDate', '2024-02-31'), null);
  assert.equal(answer(p, 'units', '10.5'), null);
});
