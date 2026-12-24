/**
 * Build-time data access. Everything is parsed and validated here; an invalid
 * ledger fails the build with a readable message.
 */
import type { FigureRecord } from './types';
import { parseLedger } from './schema';
import type { IndustryProfile, TaxRow } from './engine';
import { anyProfile, isRecordProfile, type AnyProfile, type RecordProfile } from './industry';
import fx from '../../data/snapshots/fx.json';
import worldbank from '../../data/snapshots/worldbank.json';
import commodities from '../../data/snapshots/commodities.json';

const ledgerFiles = import.meta.glob('../../data/ledger/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const industryFiles = import.meta.glob('../../data/industry/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const taxFiles = import.meta.glob('../../data/tax/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

const base = (p: string) => p.split('/').pop()!.replace(/\.json$/, '');

let _ledgers: Map<string, FigureRecord[]> | null = null;
export function ledgers(): Map<string, FigureRecord[]> {
  if (_ledgers) return _ledgers;
  _ledgers = new Map();
  for (const [p, json] of Object.entries(ledgerFiles)) {
    _ledgers.set(base(p), parseLedger(json, base(p) + '.json') as FigureRecord[]);
  }
  return _ledgers;
}
export const ledgerFor = (slug: string): FigureRecord[] => ledgers().get(slug) ?? [];
export const allFigures = (): FigureRecord[] => [...ledgers().values()].flat();

/** Industry profiles from data/industry (index/category maps without records or stages are skipped). */
let _raw: AnyProfile[] | null = null;
export function rawIndustries(): AnyProfile[] {
  if (_raw) return _raw;
  const out: AnyProfile[] = [];
  for (const [p, j] of Object.entries(industryFiles)) {
    const o = j as Record<string, unknown>;
    if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.id !== 'string') continue;
    if (Array.isArray(o.records)) {
      out.push({ ...(o as unknown as RecordProfile), records: parseLedger(o.records, `${base(p)}.json`) as FigureRecord[] });
    } else if (o.stages) out.push(o as unknown as AnyProfile);
  }
  _raw = out.sort((a, b) => a.name.localeCompare(b.name));
  return _raw;
}
/** Engine-ready profiles, re-scaled to the group's statutory GST where one is mapped. */
export function industries(): IndustryProfile[] {
  return rawIndustries().map((p) => anyProfile(p, gstForGroup(p.id)?.gst_rate ?? null));
}
export const industryById = (id: string) => industries().find((p) => p.id === id) ?? null;
export { isRecordProfile };

let _tax: TaxRow[] | null = null;
export function taxRows(): TaxRow[] {
  if (_tax) return _tax;
  const out: TaxRow[] = [];
  for (const json of Object.values(taxFiles)) {
    const list = Array.isArray(json) ? json : (json as { rows?: unknown[]; records?: unknown[] }).rows ?? (json as { records?: unknown[] }).records ?? [];
    for (const r of list as TaxRow[]) if (r && typeof r.gst_rate === 'number' && r.source?.url) out.push(r);
  }
  _tax = out;
  return _tax;
}

/** First GST row mapped to an industry group. */
export function gstForGroup(id: string): TaxRow | null {
  return taxRows().find((t) => t.groups?.includes(id)) ?? null;
}

export const snapshots = { fx, worldbank, commodities };
export type FxSnapshot = typeof fx;
export type CommoditySnapshot = typeof commodities;
export type WorldBankSnapshot = typeof worldbank;

/** Months between a date and today, used for freshness stamps. */
export function ageInDays(iso: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso + 'T00:00:00Z').getTime()) / 86400000);
}
export const FRESHNESS_DAYS = { price: 365, tax: 365, lca: 365 * 3, snapshot: 21 } as const;
