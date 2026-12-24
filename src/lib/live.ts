/**
 * Live data layer (browser). Starts from the committed snapshot and upgrades to
 * live values when the public no-key APIs answer. Every value carries a stamp
 * saying whether it is live or from the dated snapshot.
 */
import { writable, get } from 'svelte/store';
import fxSnap from '../../data/snapshots/fx.json';
import wbSnap from '../../data/snapshots/worldbank.json';
import type { Currency } from './format';

export interface Stamp { mode: 'live' | 'snapshot'; asOf: string; source: string; url: string }
export interface FxState { rates: Record<string, number>; stamp: Stamp }
export interface CpiState { series: Record<string, { name: string; points: { year: number; value: number }[] }>; stamp: Stamp }

export const FX_API = 'https://api.frankfurter.dev/v2/rates?base=USD&quotes=INR,EUR,GBP';
export const WB_API = 'https://api.worldbank.org/v2/country/IND;USA;CHN;EUU;GBR;WLD/indicator/FP.CPI.TOTL.ZG?format=json&mrv=6&per_page=200';

export const fxSnapshotState = (): FxState => ({
  rates: { USD: 1, ...(fxSnap.rates as Record<string, number>) },
  stamp: { mode: 'snapshot', asOf: fxSnap.rates_date ?? fxSnap.snapshot_date, source: 'Frankfurter (ECB & central banks)', url: fxSnap.source_url },
});
export const cpiSnapshotState = (): CpiState => ({
  series: wbSnap.series as CpiState['series'],
  stamp: { mode: 'snapshot', asOf: wbSnap.last_updated ?? wbSnap.snapshot_date, source: 'World Bank WDI', url: wbSnap.source_url },
});

export const fx = writable<FxState>(fxSnapshotState());
export const cpi = writable<CpiState>(cpiSnapshotState());
export const currency = writable<Currency>('INR');

const ALLOWED: Currency[] = ['INR', 'USD', 'EUR'];
let started = false;

async function getJson(url: string, ms = 7000): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export function parseFrankfurter(json: unknown): Record<string, number> | null {
  if (!Array.isArray(json)) return null;
  const rates: Record<string, number> = { USD: 1 };
  for (const r of json as { quote?: string; rate?: number }[]) {
    if (typeof r?.quote === 'string' && typeof r.rate === 'number' && r.rate > 0 && r.rate < 1e6) rates[r.quote] = r.rate;
  }
  return rates.INR && rates.EUR ? rates : null;
}

export function parseWorldBank(json: unknown): CpiState['series'] | null {
  if (!Array.isArray(json) || !Array.isArray(json[1])) return null;
  const series: CpiState['series'] = {};
  for (const r of json[1] as { countryiso3code: string; country: { value: string }; date: string; value: number | null }[]) {
    if (r.value == null) continue;
    (series[r.countryiso3code] ??= { name: r.country.value, points: [] }).points.push({ year: Number(r.date), value: Math.round(r.value * 100) / 100 });
  }
  Object.values(series).forEach((s) => s.points.sort((a, b) => a.year - b.year));
  return Object.keys(series).length ? series : null;
}

/** Start live refresh once per page. Safe to call from several islands. */
export function startLive(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    const saved = localStorage.getItem('tat-currency') as Currency | null;
    if (saved && ALLOWED.includes(saved)) currency.set(saved);
  } catch { /* storage blocked */ }
  currency.subscribe((c) => { try { localStorage.setItem('tat-currency', c); } catch { /* ignore */ } });

  getJson(FX_API)
    .then((j) => {
      const rates = parseFrankfurter(j);
      if (!rates) return;
      const date = (j as { date: string }[])[0]?.date ?? new Date().toISOString().slice(0, 10);
      fx.set({ rates, stamp: { mode: 'live', asOf: date, source: 'Frankfurter (ECB & central banks)', url: 'https://frankfurter.dev/' } });
    })
    .catch(() => { /* keep snapshot */ });

  getJson(WB_API)
    .then((j) => {
      const series = parseWorldBank(j);
      if (!series) return;
      const upd = (j as [{ lastupdated?: string }])[0]?.lastupdated ?? new Date().toISOString().slice(0, 10);
      cpi.set({ series, stamp: { mode: 'live', asOf: upd, source: 'World Bank WDI', url: 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG' } });
    })
    .catch(() => { /* keep snapshot */ });
}

/** Convert between currencies using USD-based rates. */
export function convert(amount: number, from: string, to: string, rates = get(fx).rates): number {
  if (from === to) return amount;
  const f = from === 'USD' ? 1 : rates[from];
  const t = to === 'USD' ? 1 : rates[to];
  if (!f || !t) return NaN;
  return (amount / f) * t;
}
