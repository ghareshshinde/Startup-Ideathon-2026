/**
 * CBAM cost engine for Indian exporters. Deterministic, no AI call, no network.
 *
 * Cost per tonne of product, definitive period (from 1 Jan 2026):
 *   certificates = max(0, embedded - CBAM factor(year) x benchmark)
 *   embedded     = actual verified direct emissions, or the country default value
 *                  plus the default-value mark-up for that year
 *   cost         = certificates x CBAM certificate price - carbon price effectively paid
 *
 * Sources (checked 26 Dec 2026):
 * - Certificate price: European Commission, Price of CBAM certificates page.
 *   Q1 2026 EUR 75.36, Q2 EUR 75.28, Q3 EUR 82.32 (published 5 Oct 2026).
 * - CBAM factor: Directive 2003/87/EC Art. 10a(1a).
 * - Default values and mark-ups: IR (EU) 2025/2621 as replaced by IR (EU) 2026/1740.
 * - Benchmarks: IR (EU) 2025/2620. Calculation: IR (EU) 2025/2547.
 * - Iron, steel and aluminium count direct emissions only (indirect excluded,
 *   except iron ore agglomerates). Electricity from renewables does not lower
 *   the CBAM bill for steel directly.
 * Default values, benchmarks and mark-ups here are copied from secondary summaries
 * of those regulations and must be checked against EUR-Lex before any filing.
 */

export const CBAM_PRICE_EUR = { '2026Q1': 75.36, '2026Q2': 75.28, '2026Q3': 82.32 } as const;
export const LATEST_PRICE_EUR = CBAM_PRICE_EUR['2026Q3'];

/** Share of free allocation still deducted. 0 from 2034. */
export const CBAM_FACTOR: Record<number, number> = {
  2026: 0.975, 2027: 0.95, 2028: 0.9, 2029: 0.775, 2030: 0.515,
  2031: 0.39, 2032: 0.265, 2033: 0.14,
};

export function cbamFactor(year: number): number {
  if (year < 2026) return 1;
  if (year >= 2034) return 0;
  return CBAM_FACTOR[year];
}

/** Mark-up on default values for iron and steel. */
export function defaultMarkup(year: number): number {
  if (year <= 2026) return 0.1;
  if (year === 2027) return 0.2;
  return 0.3;
}

export type Route = 'BF-BOF' | 'EAF-scrap' | 'DRI-EAF' | 'unknown';

export interface Preset {
  id: string;
  label: string;
  country: 'India' | 'Turkey';
  cn: string;
  /** tCO2e per tonne, before mark-up. */
  defaultValue?: number;
  /** Sector average or plant figure, tCO2 per tonne (not a CBAM value). */
  typical?: number;
  benchmark: number;
  source: string;
}

export const PRESETS: Preset[] = [
  {
    id: 'in-slab-default', label: 'India steel slab, EU default value', country: 'India', cn: '7207 12 10',
    defaultValue: 4.27, benchmark: 1.364, source: 'IR (EU) 2025/2621 Annex I as replaced by IR (EU) 2026/1740',
  },
  {
    id: 'in-avg', label: 'India crude steel, national average', country: 'India', cn: '72',
    typical: 2.54, benchmark: 1.364, source: 'Ministry of Steel, Rajya Sabha USQ 1429, 6 Dec 2024 (FY 2023-24)',
  },
  {
    id: 'tr-semi-default', label: 'Turkey semi-finished steel, EU default value', country: 'Turkey', cn: '7207 11 14',
    defaultValue: 2.31, benchmark: 1.364, source: 'IR (EU) 2025/2621 Annex I as replaced by IR (EU) 2026/1740',
  },
  {
    id: 'tr-avg', label: 'Turkey steel, sector average', country: 'Turkey', cn: '72',
    typical: 1.0, benchmark: 1.364, source: 'GMK Center, Jul 2025 (about 40 Mt CO2 over 40.4 Mt steel)',
  },
];

export interface CostInput {
  /** Direct embedded emissions, tCO2e per tonne of product. */
  emissions: number;
  /** True when the EU default value is used (mark-up applies). */
  usesDefault: boolean;
  year: number;
  benchmark: number;
  priceEur?: number;
  /** Carbon price effectively paid in India for this tonne, EUR. */
  carbonPricePaidEur?: number;
}

export interface CostResult {
  embedded: number;
  freeAllocationAdjustment: number;
  certificatesPerTonne: number;
  grossEurPerTonne: number;
  deductionEur: number;
  netEurPerTonne: number;
}

const r = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function cbamCostPerTonne(i: CostInput): CostResult {
  if (!(i.emissions >= 0) || !(i.benchmark >= 0)) throw new Error('emissions and benchmark must be zero or more');
  const price = i.priceEur ?? LATEST_PRICE_EUR;
  const embedded = i.usesDefault ? i.emissions * (1 + defaultMarkup(i.year)) : i.emissions;
  const adj = cbamFactor(i.year) * i.benchmark;
  const certs = Math.max(0, embedded - adj);
  const gross = certs * price;
  const deduction = Math.min(gross, Math.max(0, i.carbonPricePaidEur ?? 0));
  return {
    embedded: r(embedded),
    freeAllocationAdjustment: r(adj),
    certificatesPerTonne: r(certs),
    grossEurPerTonne: r(gross, 2),
    deductionEur: r(deduction, 2),
    netEurPerTonne: r(gross - deduction, 2),
  };
}

/** Cost per tonne each year 2026 to 2034 at a fixed price. */
export function phaseIn(i: Omit<CostInput, 'year'>): { year: number; eurPerTonne: number }[] {
  const out = [];
  for (let y = 2026; y <= 2034; y++) out.push({ year: y, eurPerTonne: cbamCostPerTonne({ ...i, year: y }).netEurPerTonne });
  return out;
}

export interface Lever { id: string; label: string; newEmissions: number; eurSavedPerTonne: number; note: string }

/**
 * What each lever is worth per tonne, against a starting point.
 * Switching from default values to verified actual data is usually the biggest and cheapest.
 */
export function levers(base: CostInput, actualEmissions?: number): Lever[] {
  const now = cbamCostPerTonne(base).netEurPerTonne;
  const out: Lever[] = [];
  const add = (id: string, label: string, e: number, usesDefault: boolean, note: string) => {
    const c = cbamCostPerTonne({ ...base, emissions: e, usesDefault }).netEurPerTonne;
    out.push({ id, label, newEmissions: r(e, 3), eurSavedPerTonne: r(now - c, 2), note });
  };
  if (base.usesDefault && actualEmissions !== undefined) {
    add('verified-data', 'Report verified actual emissions instead of defaults', actualEmissions, false,
      'Needs an accredited verifier and installation data from the plant.');
  }
  const start = base.usesDefault ? actualEmissions ?? base.emissions : base.emissions;
  add('scrap-30', 'Raise scrap share by 30 points', start * 0.82, false,
    'Indicative: assumes scrap displaces hot metal; check with the plant\'s own model.');
  add('eaf-scrap', 'Move to a scrap EAF route', 0.3, false,
    'Tata Steel Ludhiana EAF target is below 0.3 t CO2 per t (press release, 20 Mar 2026).');
  return out.sort((a, b) => b.eurSavedPerTonne - a.eurSavedPerTonne);
}

/** Convert a CCTS credit price (INR per tCO2e) and tonnes surrendered per tonne of product to EUR per tonne. */
export function cctsDeductionEur(inrPerCredit: number, creditsPerTonne: number, inrPerEur: number): number {
  if (inrPerEur <= 0) throw new Error('inrPerEur must be positive');
  return r((inrPerCredit * creditsPerTonne) / inrPerEur, 2);
}
