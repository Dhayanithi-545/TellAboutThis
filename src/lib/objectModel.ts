import type { FigureRecord, Label } from './types';
import type { Breakdown, DriverKey, DriverSpec } from './engine';
import { driverShares, figureRange } from './engine';
import commodities from '../../data/snapshots/commodities.json';
import fxSnap from '../../data/snapshots/fx.json';

const LABEL_RANK: Record<Label, number> = { verified: 0, calculated: 1, illustrative: 2, unavailable: 3 };
export const weakest = (ls: Label[]): Label => ls.reduce((a, b) => (LABEL_RANK[b] > LABEL_RANK[a] ? b : a), 'verified' as Label);

type Series = { name: string; unit: string; change_12m_pct: number; latest: { month: string; value: number }; year_ago: { month: string; value: number } };
const SERIES = commodities.series as Record<string, Series>;

export function seriesChange(key?: string | null): { change: number; note: string } | null {
  if (!key) return null;
  const s = SERIES[key];
  if (!s) return null;
  return {
    change: s.change_12m_pct,
    note: `${s.name}: ${s.year_ago.value} → ${s.latest.value} ${s.unit} (${s.year_ago.month} to ${s.latest.month}), World Bank Pink Sheet`,
  };
}

export function fxChange12m(): { change: number; note: string } {
  const h = (fxSnap.history as Record<string, { date: string; rate: number }[]>).INR ?? [];
  const last = h.at(-1);
  const prev = h.length >= 13 ? h.at(-13) : h[0];
  if (!last || !prev) return { change: 0, note: 'No FX history in snapshot' };
  const ch = Math.round((last.rate / prev.rate - 1) * 1000) / 10;
  return { change: ch, note: `USD/INR ${prev.rate} (${prev.date}) → ${last.rate} (${last.date}), Frankfurter` };
}

export interface MetaLike {
  drivers: { key: DriverKey; name: string; series?: string; explain: string }[];
}

/** Assemble simulator drivers: dossier shares first, then breakdown-derived shares, else "your assumption". */
export function buildDrivers(meta: MetaLike, records: FigureRecord[], bd: Breakdown): DriverSpec[] {
  const taxRow = bd.rows.find((r) => r.stage === 'taxes');
  const taxShare = taxRow?.mid ?? 0;
  const toPreTax = (x: number) => Math.min(100, x / (1 - taxShare / 100));
  const row = (s: string) => bd.rows.find((r) => r.stage === s && r.mid != null);

  return meta.drivers.map((d) => {
    let recs = driverShares(records, d.key).filter((r) => r.label !== 'unavailable');
    // Several commodity records (e.g. cocoa and other ingredients): keep the one for this driver's series.
    if (recs.length > 1) {
      const word = (d.series ?? '').split('_')[0];
      const match = recs.filter((r) => r.series === d.series || (word && (r.id.includes(word) || r.metric.includes(word))));
      recs = match.length ? match.slice(0, 1) : recs.slice(0, 1);
    }
    let shareLow: number | null = null;
    let shareHigh: number | null = null;
    let label: Label = 'unavailable';
    let source: string | undefined;
    let series = d.series ?? null;
    let figure: FigureRecord | undefined;
    if (recs.length) {
      const rs = recs.map(figureRange);
      shareLow = rs.reduce((a, [lo]) => a + (lo ?? 0), 0);
      shareHigh = rs.reduce((a, [, hi]) => a + (hi ?? 0), 0);
      label = weakest(recs.map((r) => r.label));
      source = recs.map((r) => r.id).join(', ');
      series = (recs.find((r) => r.series)?.series as string | undefined) ?? series;
      figure = recs[0];
    } else if (d.key === 'commodity' && row('raw-materials')) {
      const r = row('raw-materials')!;
      shareLow = toPreTax(r.low!); shareHigh = toPreTax(r.high!); label = r.label === 'verified' ? 'calculated' : r.label;
      source = 'raw-materials stage of the breakdown';
    } else if (d.key === 'freight' && row('transport')) {
      const r = row('transport')!;
      shareLow = toPreTax(r.low!); shareHigh = toPreTax(r.high!); label = r.label === 'verified' ? 'calculated' : r.label;
      source = 'transport stage of the breakdown';
    } else if (d.key === 'disruption') {
      const parts = ['raw-materials', 'processing', 'manufacturing', 'transport'].map(row).filter(Boolean);
      if (parts.length) {
        shareLow = toPreTax(parts.reduce((a, r) => a + r!.low!, 0));
        shareHigh = toPreTax(parts.reduce((a, r) => a + r!.high!, 0));
        label = 'illustrative';
        source = 'supply-chain stages of the breakdown (materials, processing, making, transport)';
      }
    }
    const dc = d.key === 'commodity' ? seriesChange(series) : d.key === 'fx' ? fxChange12m() : d.key === 'freight' ? seriesChange('crude_oil') : null;
    return {
      key: d.key,
      name: d.name,
      shareLow, shareHigh, label, series, source, figure,
      defaultChange: dc?.change ?? 0,
      defaultChangeNote: dc ? (d.key === 'freight' ? `Proxy: ${dc.note}` : dc.note) : 'No default: enter your own shock',
    };
  });
}

export interface Anchor { value: number; currency: string; text: string; label: Label }
export function anchorFromRecords(records: FigureRecord[]): Anchor | null {
  const cands = records.filter((r) => r.metric === 'typical_retail_price' && typeof r.value === 'number' && r.currency && r.currency !== 'none');
  if (!cands.length) return null;
  const perUnit = cands.filter((r) => !/per (kg|litre|liter|tonne)/i.test(r.unit));
  const pool = perUnit.length ? perUnit : cands;
  pool.sort((a, b) => LABEL_RANK[a.label] - LABEL_RANK[b.label]);
  const r = pool[0];
  return { value: r.value as number, currency: r.currency, text: `${r.unit} (${r.id})`, label: r.label };
}
