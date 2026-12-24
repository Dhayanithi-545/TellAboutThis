import { rawIndustries, taxRows } from '../lib/data';
import { searchDocs } from '../lib/searchDocs';
import type { RawProfile } from '../lib/industry';

/** Compact data bundle for the in-browser engine (fetched lazily by the explorer). */
const slimVal = (v: unknown) => {
  if (!v || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  const s = o.source as Record<string, unknown> | undefined;
  return {
    value: o.value, range: o.range, unit: o.unit, confidence: o.confidence, accessed: o.accessed,
    source: s ? { title: s.title, publisher: s.publisher, url: s.url, year: s.year, table: s.table } : undefined,
    ...(o.producer_share_of_purchaser_price_pct != null ? o : {}),
  };
};
function slim(p: RawProfile) {
  const stages = Object.fromEntries(Object.entries(p.stages ?? {}).filter(([k]) => !k.startsWith('_')).map(([k, v]) => [k, slimVal(v)]));
  const margins = Object.fromEntries(Object.entries(p.margins ?? {}).map(([k, v]) => [k, slimVal(v)]));
  return { id: p.id, name: p.name, aliases: p.aliases, keywords: p.keywords, hsnChapters: p.hsnChapters, disclaimer: p.disclaimer, stages, margins, carbon: slimVal(p.carbon), notes: p.notes };
}

export function GET() {
  const groups = rawIndustries();
  const body = { generated: new Date().toISOString().slice(0, 10), groups: groups.map(slim), tax: taxRows(), docs: searchDocs(groups) };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
}
