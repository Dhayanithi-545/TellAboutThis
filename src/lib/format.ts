import type { FigureRecord } from './types';

export type Currency = 'INR' | 'USD' | 'EUR';
export const CURRENCY_SYMBOL: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

const sig = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1000) return Math.round(n).toLocaleString('en-IN');
  if (a >= 100) return n.toFixed(0);
  if (a >= 10) return n.toFixed(1).replace(/\.0$/, '');
  if (a >= 1) return n.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
  return n.toPrecision(2);
};
export const fmtNum = (n: number | null | undefined) => (typeof n === 'number' && Number.isFinite(n) ? sig(n) : '–');

export function fmtPct(lo: number | null, hi: number | null, digits = 1): string {
  if (lo == null && hi == null) return '–';
  const f = (x: number) => x.toFixed(digits).replace(/\.0+$/, '');
  if (lo == null) return `≤ ${f(hi!)}%`;
  if (hi == null) return `≥ ${f(lo)}%`;
  return Math.abs(hi - lo) < 0.05 ? `${f(lo)}%` : `${f(lo)}–${f(hi)}%`;
}

export function fmtMoney(v: number, cur: string, opts: { compact?: boolean } = {}): string {
  const sym = CURRENCY_SYMBOL[cur] ?? cur + ' ';
  const a = Math.abs(v);
  let s: string;
  if (cur === 'INR' && opts.compact && a >= 1e7) s = (v / 1e7).toFixed(2) + ' cr';
  else if (cur === 'INR' && opts.compact && a >= 1e5) s = (v / 1e5).toFixed(2) + ' lakh';
  else if (a >= 1000) s = Math.round(v).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US');
  else if (a >= 100) s = v.toFixed(0);
  else s = v.toFixed(2);
  return `${v < 0 ? '−' : ''}${sym}${s.replace('-', '')}`;
}

export function fmtMoneyRange(lo: number, hi: number, cur: string): string {
  if (Math.abs(hi - lo) / Math.max(1e-9, Math.abs(hi)) < 0.005) return fmtMoney(lo, cur);
  return `${fmtMoney(lo, cur)}–${fmtMoney(hi, cur).replace(/^[^\d−]+/, '')}`;
}

/** Human value of a figure record: "5%", "8.91 USD per kg", "≥ 60 %". */
export function fmtFigure(f: FigureRecord): string {
  const unit = f.unit?.trim() ?? '';
  const pctUnit = /^%/.test(unit);
  const join = (s: string) => (pctUnit ? `${s}${unit.startsWith('%') ? unit : ' ' + unit}` : `${s} ${unit}`).trim();
  if (f.label === 'unavailable' && f.value == null && f.low == null && f.high == null) return 'Unavailable';
  if (typeof f.value === 'number' && f.low == null && f.high == null) return join(fmtNum(f.value));
  if (typeof f.low === 'number' && typeof f.high === 'number') {
    const core = `${fmtNum(f.low)}–${fmtNum(f.high)}`;
    return typeof f.value === 'number' ? `${join(fmtNum(f.value))} (range ${core})` : join(core);
  }
  if (typeof f.low === 'number') return join(`≥ ${fmtNum(f.low)}`);
  if (typeof f.high === 'number') return join(`≤ ${fmtNum(f.high)}`);
  return join(fmtNum(f.value));
}

export const fmtDate = (iso: string) => {
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
export const fmtMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export const domainOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
