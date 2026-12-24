/**
 * Layered estimation engine. Pure functions; runs at build time (static pages)
 * and in the browser (any-product explorer).
 *
 * Priority per stage of the price:
 *   1. dossier   curated, source-checked figures from data/ledger (best)
 *   2. product   facts about this exact product from live sources (Open Food Facts,
 *                Wikidata, gateway facts with page-verified quotes)
 *   3. industry  input-output baseline for the product group (data/industry)
 *   4. none      Unavailable, with the reason
 * Every row keeps the label of the figure it came from.
 */
import type { FigureRecord, Label, Stage } from './types';
import { PRICE_STAGES } from './schema';
import { evaluateFormula } from './formula';
import { taxShareOfPrice } from './simulator';

export type Layer = 'dossier' | 'product' | 'industry' | 'tax' | 'none';
export type PriceStage = (typeof PRICE_STAGES)[number];

export const STAGE_NAMES: Record<PriceStage, string> = {
  'raw-materials': 'Raw materials',
  processing: 'Processing',
  manufacturing: 'Manufacturing',
  packaging: 'Packaging',
  transport: 'Transport',
  brand: 'Brand & marketing',
  wholesale: 'Wholesale',
  retail: 'Retail',
  taxes: 'Taxes',
};

export const LAYER_TEXT: Record<Layer, { name: string; short: string; explain: string }> = {
  dossier: { name: 'Curated dossier', short: 'Dossier', explain: 'Hand-checked figure from our ledger, with source and quote.' },
  product: { name: 'Product data', short: 'Product', explain: 'A fact about this exact product from a live source.' },
  industry: { name: 'Industry average', short: 'Industry avg', explain: 'Typical split for the product group from input-output tables, not this exact product.' },
  tax: { name: 'Tax rule', short: 'Tax rule', explain: 'Derived from the GST/VAT rate for this product category.' },
  none: { name: 'No data', short: 'No data', explain: 'No public figure found.' },
};

export interface StageRow {
  stage: PriceStage;
  name: string;
  low: number | null; // % of retail price
  high: number | null;
  mid: number | null;
  label: Label;
  layer: Layer;
  figure?: FigureRecord;
  derivation?: string;
  note?: string;
}

export interface IndustryProfile {
  id: string;
  name: string;
  parent?: string;
  keywords: string[];
  hsn?: string[];
  records: FigureRecord[];
}

export interface TaxRow {
  hsn: string;
  description: string;
  gst_rate: number;
  bcd_rate?: number | null;
  conditions?: string | null;
  groups?: string[];
  source: { title: string; publisher?: string; url: string };
  quote?: string;
  locator?: string;
  notification?: string;
  accessed?: string;
  checked?: string;
  label?: Label;
  notes?: string;
}

export interface ProductShare {
  stage: PriceStage;
  low: number;
  high: number;
  label: Label;
  derivation: string;
  figure?: FigureRecord;
}

export interface BreakdownInput {
  dossier?: FigureRecord[];
  industry?: IndustryProfile | null;
  productShares?: ProductShare[];
  gst?: { rate: number; label: Label; source?: string; figure?: FigureRecord } | null;
}

export interface Breakdown {
  rows: StageRow[];
  sumMid: number;
  sumLow: number;
  sumHigh: number;
  remainder: { low: number; high: number } | null;
  counts: Record<Layer, number>;
  labelCounts: Record<Label, number>;
  summary: string;
}

const SHARE_METRIC = 'share_of_retail_price';

export function figureRange(f: Pick<FigureRecord, 'value' | 'low' | 'high'>): [number | null, number | null] {
  const v = typeof f.value === 'number' ? f.value : null;
  const lo = typeof f.low === 'number' ? f.low : v;
  const hi = typeof f.high === 'number' ? f.high : v;
  return [lo ?? hi, hi ?? lo];
}

export function lookupFor(records: FigureRecord[]) {
  const byId = new Map(records.map((r) => [r.id, r]));
  return (id: string) => {
    const r = byId.get(id);
    if (!r) return null;
    if (typeof r.value === 'number') return r.value;
    if (typeof r.low === 'number' && typeof r.high === 'number') return (r.low + r.high) / 2;
    return null;
  };
}

/** Recompute every calculated figure whose formula is machine-readable. */
export function recompute(records: FigureRecord[]): { id: string; stated: number | null; computed: number | null }[] {
  const lk = lookupFor(records);
  return records
    .filter((r) => r.formula && r.label !== 'unavailable')
    .map((r) => ({ id: r.id, stated: lk(r.id), computed: evaluateFormula(r.formula as string, lk) }));
}

/** The share record for a stage. If a ledger has several (a total and its parts), the largest is the stage total. */
function shareRecord(records: FigureRecord[] | undefined, stage: PriceStage) {
  const all = (records ?? []).filter((r) => r.stage === stage && r.metric === SHARE_METRIC);
  if (all.length <= 1) return all[0];
  const avail = all.filter((r) => r.label !== 'unavailable');
  if (!avail.length) return all[0];
  const mid = (r: FigureRecord) => { const [lo, hi] = figureRange(r); return ((lo ?? 0) + (hi ?? 0)) / 2; };
  return avail.reduce((a, b) => (mid(b) > mid(a) ? b : a));
}

function rowFromFigure(stage: PriceStage, f: FigureRecord, layer: Layer): StageRow {
  const [lo, hi] = figureRange(f);
  return {
    stage, name: STAGE_NAMES[stage], low: lo, high: hi,
    mid: lo != null && hi != null ? (lo + hi) / 2 : null,
    label: f.label, layer, figure: f,
  };
}

export function gstFromRecords(records: FigureRecord[] | undefined): BreakdownInput['gst'] {
  const f = records?.find((r) => r.stage === 'taxes' && r.metric === 'gst_rate' && typeof r.value === 'number');
  return f ? { rate: f.value as number, label: f.label, figure: f, source: f.source?.title } : null;
}

export function buildBreakdown(input: BreakdownInput): Breakdown {
  const { dossier, industry, productShares = [], gst } = input;
  const dossierHasModel = !!dossier?.some((r) => r.metric === SHARE_METRIC && r.label !== 'unavailable');
  const rows: StageRow[] = [];

  for (const stage of PRICE_STAGES) {
    const d = shareRecord(dossier, stage);
    if (d && d.label !== 'unavailable') { rows.push(rowFromFigure(stage, d, 'dossier')); continue; }

    const p = productShares.find((s) => s.stage === stage);
    if (p) {
      rows.push({ stage, name: STAGE_NAMES[stage], low: p.low, high: p.high, mid: (p.low + p.high) / 2, label: p.label, layer: 'product', derivation: p.derivation, figure: p.figure });
      continue;
    }

    if (stage === 'taxes' && gst && !dossierHasModel) {
      const s = taxShareOfPrice(gst.rate);
      rows.push({
        stage, name: STAGE_NAMES[stage], low: s, high: s, mid: s,
        label: gst.label === 'verified' ? 'calculated' : 'illustrative', layer: 'tax', figure: gst.figure,
        derivation: `GST share of a GST-inclusive price = rate ÷ (100 + rate) = ${gst.rate} ÷ ${100 + gst.rate} = ${s.toFixed(2)}%`,
      });
      continue;
    }

    // A curated model that leaves a stage out has usually folded it into another stage.
    const ind = dossierHasModel ? undefined : shareRecord(industry?.records, stage);
    if (ind && ind.label !== 'unavailable') { rows.push({ ...rowFromFigure(stage, ind, 'industry'), note: `Typical for ${industry!.name}; not this exact product.` }); continue; }

    rows.push({
      stage, name: STAGE_NAMES[stage], low: null, high: null, mid: null, label: 'unavailable', layer: 'none', figure: d,
      note: d?.notes || (dossierHasModel ? 'Not separated in the source model; likely folded into a neighbouring stage.' : 'No public figure found for this stage.'),
    });
  }

  const known = rows.filter((r) => r.mid != null);
  const sumMid = known.reduce((a, r) => a + (r.mid as number), 0);
  const sumLow = known.reduce((a, r) => a + (r.low as number), 0);
  const sumHigh = known.reduce((a, r) => a + (r.high as number), 0);
  const remainder = sumMid < 99.5 ? { low: Math.max(0, 100 - sumHigh), high: Math.max(0, 100 - sumLow) } : null;

  const counts = { dossier: 0, product: 0, industry: 0, tax: 0, none: 0 } as Record<Layer, number>;
  const labelCounts = { verified: 0, calculated: 0, illustrative: 0, unavailable: 0 } as Record<Label, number>;
  rows.forEach((r) => { counts[r.layer]++; labelCounts[r.label]++; });
  return { rows, sumMid, sumLow, sumHigh, remainder, counts, labelCounts, summary: summarise(counts) };
}

export function summarise(c: Record<Layer, number>): string {
  const parts: string[] = [];
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (c.dossier) parts.push(n(c.dossier, 'stage from our curated dossier', 'stages from our curated dossier'));
  if (c.product) parts.push(n(c.product, 'from product data', 'from product data'));
  if (c.tax) parts.push(n(c.tax, 'from the tax rule', 'from tax rules'));
  if (c.industry) parts.push(n(c.industry, 'industry average', 'industry averages'));
  if (c.none) parts.push(n(c.none, 'unavailable', 'unavailable'));
  return parts.join(', ');
}

/** Records grouped by stage, for full figure tables. */
export function byStage(records: FigureRecord[]): Map<Stage, FigureRecord[]> {
  const m = new Map<Stage, FigureRecord[]>();
  for (const r of records) {
    if (!m.has(r.stage)) m.set(r.stage, []);
    m.get(r.stage)!.push(r);
  }
  return m;
}

/* ---------- drivers for the simulator ---------- */
export type DriverKey = 'commodity' | 'fx' | 'freight' | 'disruption';
export interface DriverSpec {
  key: DriverKey;
  name: string;
  shareLow: number | null;
  shareHigh: number | null;
  label: Label;
  series?: string | null;
  source?: string;
  figure?: FigureRecord;
  defaultChange: number;
  defaultChangeNote: string;
}

export function driverShares(records: FigureRecord[] | undefined, key: DriverKey): FigureRecord[] {
  return (records ?? []).filter((r) => r.stage === 'driver' && r.metric === `cost_share_${key}`);
}
