/**
 * Build-time data access. Everything is parsed and validated here; an invalid
 * ledger fails the build with a readable message.
 */
import type { FigureRecord } from './types';
import { parseLedger } from './schema';
import type { IndustryProfile, TaxRow } from './engine';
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

/** Industry profiles. Accepts one file per profile, or a file holding an array/`profiles` list. */
let _industry: IndustryProfile[] | null = null;
export function industries(): IndustryProfile[] {
  if (_industry) return _industry;
  const out: IndustryProfile[] = [];
  for (const [p, json] of Object.entries(industryFiles)) {
    const list = Array.isArray(json) ? json : (json as { profiles?: unknown[] }).profiles ?? [json];
    for (const raw of list as Record<string, unknown>[]) {
      if (!raw || typeof raw !== 'object' || !raw.id) continue;
      const records = Array.isArray(raw.records) ? (parseLedger(raw.records, `${base(p)}.json#${raw.id}`) as FigureRecord[]) : [];
      out.push({
        id: String(raw.id),
        name: String(raw.name ?? raw.id),
        parent: raw.parent ? String(raw.parent) : undefined,
        keywords: Array.isArray(raw.keywords) ? (raw.keywords as string[]) : [],
        hsn: Array.isArray(raw.hsn) ? (raw.hsn as string[]) : [],
        records,
      });
    }
  }
  _industry = out.sort((a, b) => a.name.localeCompare(b.name));
  return _industry;
}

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

export const snapshots = { fx, worldbank, commodities };
export type FxSnapshot = typeof fx;
export type CommoditySnapshot = typeof commodities;
export type WorldBankSnapshot = typeof worldbank;

/** Months between a date and today, used for freshness stamps. */
export function ageInDays(iso: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso + 'T00:00:00Z').getTime()) / 86400000);
}
export const FRESHNESS_DAYS = { price: 365, tax: 365, lca: 365 * 3, snapshot: 21 } as const;
