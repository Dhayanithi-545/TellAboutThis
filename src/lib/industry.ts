/**
 * Adapter for data/industry/<id>.json profiles (input-output baselines built by
 * scripts/industry). Converts producer cost structure + distribution margins into
 * shares of the final consumer price, as ledger-style figure records labelled
 * Calculated estimate ("industry average, not this exact product").
 *
 *   producer share of pre-tax shelf price  p  (from US PCE margin shares, else margins)
 *   stage share = p × (stage % of producer output) × 100/(100+GST)
 *   wholesale / retail / distribution transport = their PCE shares × 100/(100+GST)
 *   taxes = GST/(100+GST)  (added by the engine from the tax rule)
 */
import type { FigureRecord, Source } from './types';
import type { IndustryProfile, PriceStage } from './engine';

interface Val { value?: number; range?: [number, number]; unit?: string; source?: Source & Record<string, unknown>; label?: string; confidence?: string; notes?: string; accessed?: string }
export interface RawProfile {
  id: string;
  name: string;
  aliases?: string[];
  keywords?: string[];
  hsnChapters?: string[];
  disclaimer?: string;
  stages?: Record<string, Val | Record<string, unknown>>;
  margins?: Record<string, Val | Record<string, number>>;
  taxes?: { gst_ref?: string; customs_ref?: string };
  carbon?: Val;
  notes?: string;
  parent?: string;
}

const STAGE_MAP: Record<string, PriceStage> = {
  materials: 'raw-materials',
  energy: 'manufacturing',
  labour: 'manufacturing',
  other_inputs: 'manufacturing',
  transport: 'transport',
  operating_surplus: 'brand',
};

const isVal = (v: unknown): v is Val => !!v && typeof v === 'object' && typeof (v as Val).value === 'number';
const conf = (c?: string) => (c?.startsWith('high') ? 'high' : c?.startsWith('medium') ? 'medium' : 'low') as FigureRecord['confidence'];
const r1 = (x: number) => Math.round(x * 10) / 10;

export interface ProducerSplit { producer: number; wholesale: number; retail: number; distTransport: number; basis: string; source?: Source }

export function producerSplit(p: RawProfile): ProducerSplit | null {
  const m = p.margins ?? {};
  const pce = m.us_pce_shares_of_shelf_price as Record<string, number> | undefined;
  const srcOf = (k: string) => (isVal(m[k]) ? (m[k] as Val).source : undefined);
  if (pce && typeof pce.producer_share_of_purchaser_price_pct === 'number') {
    return {
      producer: pce.producer_share_of_purchaser_price_pct,
      wholesale: pce.wholesale_share_of_purchaser_price_pct ?? 0,
      retail: pce.retail_share_of_purchaser_price_pct ?? 0,
      distTransport: pce.transport_share_of_purchaser_price_pct ?? 0,
      basis: 'US household purchases (BEA PCE margins, 2017)',
      source: srcOf('wholesale') ?? srcOf('retail'),
    };
  }
  const w = isVal(m.wholesale) ? m.wholesale.value! : null;
  const r = isVal(m.retail) ? m.retail.value! : null;
  const t = isVal(m.transport) ? m.transport.value! : 0;
  if (w != null || r != null) {
    const tot = 100 + (w ?? 0) + (r ?? 0) + t;
    return { producer: (100 / tot) * 100, wholesale: ((w ?? 0) / tot) * 100, retail: ((r ?? 0) / tot) * 100, distTransport: (t / tot) * 100, basis: 'BEA margins on producer price', source: srcOf('wholesale') ?? srcOf('retail') };
  }
  const tt = isVal(m.trade_and_transport_total) ? m.trade_and_transport_total : null;
  if (tt) {
    const tot = 100 + tt.value!;
    return { producer: (100 / tot) * 100, wholesale: 0, retail: (tt.value! / tot) * 100, distTransport: 0, basis: 'India SUT trade & transport margins (all buyers; wholesale and retail not split)', source: tt.source };
  }
  return null;
}

function rec(p: RawProfile, stage: PriceStage, metric: string, lo: number, hi: number, mid: number, source: Source | undefined, formula: string, notes: string, confidence: FigureRecord['confidence'] = 'low', accessed = '2026-12-24'): FigureRecord {
  return {
    id: `ind-${p.id}-${stage}`,
    object: p.id,
    stage,
    metric,
    value: r1(mid),
    low: r1(Math.min(lo, hi)),
    high: r1(Math.max(lo, hi)),
    unit: '%',
    currency: 'none',
    label: 'calculated',
    confidence,
    source: source ? { title: source.title, publisher: source.publisher, url: source.url, year: source.year ?? null } : null,
    quote: '',
    locator: (source as { table?: string } | undefined)?.table ?? '',
    accessed,
    checked: accessed,
    formula,
    notes,
  };
}

/** Convert a raw profile into engine-ready share records for a given GST rate (percent). */
export function profileShares(p: RawProfile, gstRate = 0): FigureRecord[] {
  const split = producerSplit(p);
  if (!split || !p.stages) return [];
  const taxScale = 100 / (100 + gstRate);
  const prod = split.producer / 100;
  const acc = new Map<PriceStage, { lo: number; hi: number; mid: number; parts: string[]; src?: Source; conf?: string }>();
  for (const [k, v] of Object.entries(p.stages)) {
    const st = STAGE_MAP[k];
    if (!st || !isVal(v)) continue;
    const [lo, hi] = v.range ?? [v.value!, v.value!];
    const a = acc.get(st) ?? { lo: 0, hi: 0, mid: 0, parts: [], src: v.source, conf: v.confidence };
    a.lo += lo * prod * taxScale;
    a.hi += hi * prod * taxScale;
    a.mid += v.value! * prod * taxScale;
    a.parts.push(`${k.replace('_', ' ')} ${v.value}%`);
    acc.set(st, a);
  }
  const out: FigureRecord[] = [];
  const disclaimer = p.disclaimer ?? 'Industry average, not this exact product.';
  for (const [st, a] of acc) {
    const note = st === 'brand'
      ? `${disclaimer} Producer's operating surplus and depreciation (profit, brand, capital), from national input-output tables.`
      : `${disclaimer} ${a.parts.join(' + ')} of producer output.`;
    out.push(rec(p, st, 'share_of_retail_price', a.lo, a.hi, a.mid, a.src,
      `(${a.parts.join(' + ')} of producer output) × producer share ${r1(split.producer)}% × 100/(100+GST ${gstRate}%)`, note, conf(a.conf)));
  }
  for (const [st, v] of [['wholesale', split.wholesale], ['retail', split.retail]] as const) {
    if (v > 0) out.push(rec(p, st, 'share_of_retail_price', v * taxScale * 0.8, v * taxScale * 1.2, v * taxScale, split.source,
      `${st} margin ${r1(v)}% of pre-tax shelf price × 100/(100+GST ${gstRate}%)`, `${disclaimer} ${split.basis}. Range ±20% because margins vary by channel and country.`, 'low'));
  }
  if (split.distTransport > 0) {
    const t = out.find((r) => r.stage === 'transport');
    const add = split.distTransport * taxScale;
    if (t) { t.value = r1((t.value ?? 0) + add); t.low = r1((t.low ?? 0) + add); t.high = r1((t.high ?? 0) + add); t.notes += ` Includes distribution transport ${r1(add)}%.`; }
  }
  return out;
}

export function carbonRecord(p: RawProfile): FigureRecord | null {
  const c = p.carbon;
  if (!isVal(c) || !c.source) return null;
  return {
    id: `ind-${p.id}-carbon`, object: p.id, stage: 'environment', metric: 'co2e_per_usd',
    value: c.value!, low: c.range?.[0] ?? null, high: c.range?.[1] ?? null, unit: c.unit ?? 'kg CO2e per USD', currency: 'USD',
    label: 'calculated', confidence: conf(c.confidence), source: { title: c.source.title, publisher: c.source.publisher, url: c.source.url, year: c.source.year ?? null },
    quote: '', locator: (c.source as { table?: string }).table ?? '', accessed: c.accessed ?? '2026-12-24', checked: c.accessed ?? '2026-12-24',
    formula: 'USEEIO supply-chain emission factor (mean of mapped NAICS codes)', notes: c.notes ?? '',
  };
}

export function toProfile(p: RawProfile, gstRate = 0): IndustryProfile {
  const carbon = carbonRecord(p);
  return {
    id: p.id,
    name: p.name,
    parent: p.parent,
    keywords: [...new Set([...(p.keywords ?? []), ...(p.aliases ?? [])].map((k) => k.toLowerCase()))],
    hsn: p.hsnChapters ?? [],
    records: [...profileShares(p, gstRate), ...(carbon ? [carbon] : [])],
  };
}

/* ---------- record-format profiles (data/industry/<id>.json with `records`) ---------- */
export interface RecordProfile {
  id: string;
  name: string;
  parent?: string;
  keywords?: string[];
  aliases?: string[];
  hsn?: string[];
  disclaimer?: string;
  notes?: string;
  records: FigureRecord[];
}

/**
 * Re-scale share records built for `assumed_gst_rate` to an actual GST rate:
 * non-tax shares × (100 + assumed) / (100 + actual); the tax share becomes actual/(100+actual).
 */
export function rescaleShares(records: FigureRecord[], actualGst: number | null): FigureRecord[] {
  return records.map((r) => {
    if (r.metric !== 'share_of_retail_price' || r.label === 'unavailable') return r;
    const assumed = typeof r.assumed_gst_rate === 'number' ? (r.assumed_gst_rate as number) : null;
    if (assumed == null || actualGst == null || assumed === actualGst) return r;
    if (r.stage === 'taxes') {
      const s = r1((actualGst / (100 + actualGst)) * 100);
      return { ...r, value: s, low: s, high: s, assumed_gst_rate: actualGst, notes: `${r.notes} Re-scaled to GST ${actualGst}%.` };
    }
    const k = (100 + assumed) / (100 + actualGst);
    const sc = (x: number | null | undefined) => (typeof x === 'number' ? Math.round(x * k * 1000) / 1000 : x);
    return { ...r, value: sc(r.value), low: sc(r.low), high: sc(r.high), assumed_gst_rate: actualGst, notes: `${r.notes} Re-scaled from GST ${assumed}% to ${actualGst}%.` };
  });
}

export function recordProfile(p: RecordProfile, actualGst: number | null = null): IndustryProfile {
  return {
    id: p.id,
    name: p.name,
    parent: p.parent,
    keywords: [...new Set([...(p.keywords ?? []), ...(p.aliases ?? [])].map((k) => k.toLowerCase()))],
    hsn: p.hsn ?? [],
    records: rescaleShares(p.records, actualGst),
  };
}

/** Any supported profile shape → engine profile. */
export type AnyProfile = RecordProfile | RawProfile;
export const isRecordProfile = (p: AnyProfile): p is RecordProfile => Array.isArray((p as RecordProfile).records);
export function anyProfile(p: AnyProfile, actualGst: number | null): IndustryProfile {
  return isRecordProfile(p) ? recordProfile(p, actualGst) : toProfile(p as RawProfile, actualGst ?? 0);
}
