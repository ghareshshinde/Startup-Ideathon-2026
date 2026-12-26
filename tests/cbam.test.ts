import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cbamCostPerTonne, cbamFactor, defaultMarkup, phaseIn, levers, cctsDeductionEur, LATEST_PRICE_EUR } from '../src/engine/cbam.ts';

describe('cbam engine', () => {
  it('matches the Turkey worked example: 1.2111 certificates, EUR 99.70 per tonne in 2026', () => {
    const c = cbamCostPerTonne({ emissions: 2.31, usesDefault: true, year: 2026, benchmark: 1.364 });
    assert.equal(c.embedded, 2.541);
    assert.equal(c.freeAllocationAdjustment, 1.3299);
    assert.equal(c.certificatesPerTonne, 1.2111);
    assert.equal(c.grossEurPerTonne, 99.7);
  });
  it('India slab on default values costs about EUR 277 per tonne in 2026', () => {
    const c = cbamCostPerTonne({ emissions: 4.27, usesDefault: true, year: 2026, benchmark: 1.364 });
    assert.equal(c.netEurPerTonne, 277.18);
  });
  it('the reel figure: 2.5 t at EUR 82.32 fully phased in is about EUR 206', () => {
    const c = cbamCostPerTonne({ emissions: 2.5, usesDefault: false, year: 2034, benchmark: 1.364 });
    assert.equal(c.netEurPerTonne, 205.8);
  });
  it('a plant below the benchmark pays nothing while free allocation lasts', () => {
    const c = cbamCostPerTonne({ emissions: 1.0, usesDefault: false, year: 2026, benchmark: 1.364 });
    assert.equal(c.netEurPerTonne, 0);
  });
  it('factor and mark-up schedules', () => {
    assert.equal(cbamFactor(2026), 0.975);
    assert.equal(cbamFactor(2030), 0.515);
    assert.equal(cbamFactor(2034), 0);
    assert.deepEqual([2026, 2027, 2028, 2031].map(defaultMarkup), [0.1, 0.2, 0.3, 0.3]);
  });
  it('phase-in rises every year for India average steel', () => {
    const p = phaseIn({ emissions: 2.54, usesDefault: false, benchmark: 1.364 });
    assert.equal(p.length, 9);
    for (let i = 1; i < p.length; i++) assert.ok(p[i].eurPerTonne >= p[i - 1].eurPerTonne);
    assert.equal(p[8].eurPerTonne, Math.round(2.54 * LATEST_PRICE_EUR * 100) / 100);
  });
  it('deduction never makes the bill negative', () => {
    const c = cbamCostPerTonne({ emissions: 2.54, usesDefault: false, year: 2026, benchmark: 1.364, carbonPricePaidEur: 9999 });
    assert.equal(c.netEurPerTonne, 0);
  });
  it('verified data is the biggest lever when on defaults', () => {
    const l = levers({ emissions: 4.27, usesDefault: true, year: 2026, benchmark: 1.364 }, 2.54);
    assert.equal(l[0].id, 'eaf-scrap');
    const v = l.find((x) => x.id === 'verified-data')!;
    assert.ok(v.eurSavedPerTonne > 170);
  });
  it('ccts conversion', () => {
    assert.equal(cctsDeductionEur(900, 0.1, 100), 0.9);
    assert.throws(() => cctsDeductionEur(1, 1, 0));
  });
});
