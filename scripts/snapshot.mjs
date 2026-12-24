#!/usr/bin/env node
/**
 * Build-time / scheduled snapshot of no-key public data sources.
 * Writes dated JSON into data/snapshots/. The site renders from these files and
 * only *upgrades* to live values in the browser when the APIs answer.
 *
 *   - Frankfurter v2 (ECB and other central-bank reference rates): FX latest + 24 months history
 *   - World Bank Indicators API v2: CPI inflation (FP.CPI.TOTL.ZG) for a few economies
 *   - World Bank Pink Sheet (CMO-Historical-Data-Monthly.xlsx): monthly commodity prices
 *
 * Usage: node scripts/snapshot.mjs [--only fx,wb,pink]
 * Each source fails independently; an existing snapshot is kept if a fetch fails.
 */
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'snapshots');
const UA = 'TellAboutThis-snapshot/1.0 (+https://github.com/Dhayanithi-545/tellaboutthis)';
const today = new Date().toISOString().slice(0, 10);
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (k) => only.length === 0 || only.includes(k);

async function get(url, as = 'json') {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: as === 'json' ? 'application/json' : '*/*' } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  if (as === 'json') return res.json();
  if (as === 'text') return res.text();
  return Buffer.from(await res.arrayBuffer());
}

async function save(name, data) {
  await mkdir(OUT, { recursive: true });
  const file = path.join(OUT, name);
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  console.log(`wrote ${path.relative(ROOT, file)}`);
}

/* ---------------- Frankfurter ---------------- */
export const FX_QUOTES = ['INR', 'EUR', 'GBP', 'JPY', 'CNY', 'BDT', 'VND'];
async function snapshotFx() {
  const base = 'https://api.frankfurter.dev/v2';
  const latest = await get(`${base}/rates?base=USD&quotes=${FX_QUOTES.join(',')}`);
  const rates = {};
  let date = null;
  for (const r of latest) {
    rates[r.quote] = r.rate;
    date = r.date;
  }
  const from = new Date(Date.now() - 1000 * 60 * 60 * 24 * 760).toISOString().slice(0, 10);
  const hist = await get(`${base}/rates?base=USD&quotes=INR,EUR&from=${from}&to=${today}`);
  // reduce daily history to one point per month (last available day)
  const monthly = {};
  for (const r of hist) {
    const m = r.date.slice(0, 7);
    monthly[r.quote] ??= {};
    monthly[r.quote][m] = { date: r.date, rate: r.rate };
  }
  const history = Object.fromEntries(
    Object.entries(monthly).map(([q, byM]) => [q, Object.values(byM).sort((a, b) => a.date.localeCompare(b.date))]),
  );
  await save('fx.json', {
    source: 'Frankfurter API v2 (reference rates published by the ECB and other central banks)',
    source_url: 'https://frankfurter.dev/',
    api: `${base}/rates?base=USD&quotes=${FX_QUOTES.join(',')}`,
    licence: 'Frankfurter is open source and free to use; underlying reference rates are published by central banks.',
    label: 'verified',
    snapshot_date: today,
    rates_date: date,
    base: 'USD',
    rates,
    history,
  });
}

/* ---------------- World Bank Indicators ---------------- */
export const WB_COUNTRIES = ['IND', 'USA', 'CHN', 'EUU', 'GBR', 'WLD'];
async function snapshotWorldBank() {
  const ind = 'FP.CPI.TOTL.ZG';
  const url = `https://api.worldbank.org/v2/country/${WB_COUNTRIES.join(';')}/indicator/${ind}?format=json&mrv=6&per_page=200`;
  const [meta, rows] = await get(url);
  const series = {};
  for (const r of rows || []) {
    if (r.value == null) continue;
    (series[r.countryiso3code] ??= { name: r.country.value, points: [] }).points.push({ year: Number(r.date), value: Math.round(r.value * 100) / 100 });
  }
  for (const s of Object.values(series)) s.points.sort((a, b) => a.year - b.year);
  await save('worldbank.json', {
    source: 'World Bank World Development Indicators: Inflation, consumer prices (annual %), FP.CPI.TOTL.ZG',
    source_url: 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG',
    api: url,
    licence: 'CC BY 4.0 (World Bank Open Data)',
    label: 'verified',
    snapshot_date: today,
    last_updated: meta?.lastupdated ?? null,
    indicator: ind,
    series,
  });
}

/* ---------------- Pink Sheet (xlsx) ---------------- */
// Minimal xlsx reader: zip central directory + raw inflate (no dependency).
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const lNameLen = buf.readUInt16LE(local + 26);
    const lExtraLen = buf.readUInt16LE(local + 28);
    const start = local + 30 + lNameLen + lExtraLen;
    const data = buf.subarray(start, start + csize);
    files[name] = () => (method === 0 ? data : inflateRawSync(data));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}
const xmlText = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

export function readPinkSheet(buf) {
  const z = unzip(buf);
  const wb = z['xl/workbook.xml']().toString('utf8');
  const rels = z['xl/_rels/workbook.xml.rels']().toString('utf8');
  const sheetTag = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => m[0]).find((t) => /name="Monthly Prices"/.test(t));
  if (!sheetTag) throw new Error('Monthly Prices sheet not found');
  const rid = /r:id="([^"]+)"/.exec(sheetTag)[1];
  const target = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1]
    ?? new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1];
  const sheetPath = 'xl/' + target.replace(/^\/?xl\//, '');
  const shared = z['xl/sharedStrings.xml'] ? [...z['xl/sharedStrings.xml']().toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xmlText(m[1])) : [];
  const xml = z[sheetPath]().toString('utf8');
  const rows = [];
  for (const m of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = {};
    for (const c of m[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const [, col, attrs, inner = ''] = c;
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner)?.[1] ?? '';
      row[col] = /t="s"/.test(attrs) && v !== '' ? shared[Number(v)] : xmlText(v);
    }
    rows.push(row);
  }
  const updated = rows.map((r) => r.A).find((a) => /^Updated on/i.test(a || '')) ?? null;
  const headerIdx = rows.findIndex((r) => Object.values(r).some((v) => v === 'Cocoa'));
  if (headerIdx < 0) throw new Error('header row not found');
  const header = rows[headerIdx];
  const units = rows[headerIdx + 1];
  const data = rows.slice(headerIdx + 2).filter((r) => /^\d{4}M\d{2}$/.test(r.A || ''));
  return { updated, header, units, data };
}

/** Our keys → exact Pink Sheet column names. Only columns that exist in the file are written. */
export const PINK_SERIES = {
  crude_oil: 'Crude oil, average',
  cocoa: 'Cocoa',
  coffee_arabica: 'Coffee, Arabica',
  coffee_robusta: 'Coffee, Robusta',
  tea: 'Tea, avg 3 auctions',
  palm_oil: 'Palm oil',
  soybean_oil: 'Soybean oil',
  sunflower_oil: 'Sunflower oil',
  sugar: 'Sugar, world',
  wheat: 'Wheat, US HRW',
  maize: 'Maize',
  rice: 'Rice, Thai 5%',
  cotton: 'Cotton, A Index',
  natural_rubber: 'Rubber, RSS3',
  aluminium: 'Aluminum',
  copper: 'Copper',
  nickel: 'Nickel',
  iron_ore: 'Iron ore, cfr spot',
  gold: 'Gold',
};

async function findPinkSheetUrl() {
  const fallback = 'https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx';
  try {
    const html = await get('https://www.worldbank.org/en/research/commodity-markets', 'text');
    const m = html.match(/https:\/\/thedocs\.worldbank\.org\/[^"']*CMO-Historical-Data-Monthly\.xlsx/);
    return m ? m[0] : fallback;
  } catch {
    return fallback;
  }
}

async function snapshotPink() {
  const url = await findPinkSheetUrl();
  const buf = await get(url, 'buf');
  const { updated, header, units, data } = readPinkSheet(buf);
  const colOf = {};
  for (const [col, name] of Object.entries(header)) colOf[String(name).trim()] = col;
  const series = {};
  const keep = data.slice(-61); // five years of months
  for (const [key, name] of Object.entries(PINK_SERIES)) {
    const col = colOf[name.trim()];
    if (!col) continue;
    const points = keep
      .map((r) => ({ month: r.A.replace('M', '-'), value: Number(r[col]) }))
      .filter((p) => Number.isFinite(p.value));
    if (points.length < 13) continue;
    const last = points.at(-1);
    const yearAgo = points.at(-13);
    series[key] = {
      name,
      unit: String(units[col] || '').replace(/[()]/g, ''),
      latest: last,
      year_ago: yearAgo,
      change_12m_pct: Math.round(((last.value / yearAgo.value) - 1) * 1000) / 10,
      points,
    };
  }
  await save('commodities.json', {
    source: 'World Bank Commodity Price Data (The Pink Sheet), monthly prices in nominal US dollars',
    source_url: 'https://www.worldbank.org/en/research/commodity-markets',
    file_url: url,
    licence: 'CC BY 4.0 (World Bank Open Data)',
    label: 'verified',
    snapshot_date: today,
    edition: updated,
    series,
  });
}

const jobs = [
  ['fx', snapshotFx],
  ['wb', snapshotWorldBank],
  ['pink', snapshotPink],
];
let failed = 0;
for (const [k, fn] of jobs) {
  if (!want(k)) continue;
  try {
    await fn();
  } catch (e) {
    failed++;
    console.error(`[${k}] snapshot failed, keeping previous file: ${e.message}`);
  }
}
// Exit 0 so a scheduled refresh still commits whatever succeeded; print a summary.
console.log(failed ? `${failed} source(s) failed` : 'all snapshots refreshed');
export { readFile };
