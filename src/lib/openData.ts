/**
 * Live product facts from open, no-key sources (browser):
 *  - Open Food Facts (ODbL): name, net quantity, ingredients with percentages
 *  - Wikidata (CC0): manufacturer, country, mass, battery capacity, price
 * Plus the calculated raw-material cost from ingredient % × weight × Pink Sheet prices.
 */
import commodities from '../../data/snapshots/commodities.json';

const OFF_UA = 'TellAboutThis/1.0 (https://github.com/Dhayanithi-545/TellAboutThis)';

async function getJson(url: string, ms = 9000, headers: Record<string, string> = {}): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json', ...headers } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export interface OffIngredient { id: string; text: string; percent: number | null; estimate: number | null }
export interface OffProduct { code: string; name: string; brands: string; quantity: string; netGrams: number | null; ingredients: OffIngredient[]; url: string; categories: string[] }

/** Parse "100 g", "1 kg", "500 ml", "1 l" → grams (ml treated as g only for density≈1 liquids is NOT assumed: returns null). */
export function parseQuantityGrams(q: string): number | null {
  const m = /([\d.,]+)\s*(kg|g|gm|gr)\b/i.exec(q || '');
  if (!m) return null;
  const v = Number(m[1].replace(',', '.'));
  if (!Number.isFinite(v)) return null;
  return /kg/i.test(m[2]) ? v * 1000 : v;
}

export function parseOff(p: Record<string, unknown>): OffProduct | null {
  const name = String(p.product_name || p.product_name_en || '').trim();
  const code = String(p.code || '');
  if (!name || !code) return null;
  const ings = Array.isArray(p.ingredients) ? (p.ingredients as Record<string, unknown>[]) : [];
  return {
    code, name,
    brands: String(p.brands || ''),
    quantity: String(p.quantity || ''),
    netGrams: parseQuantityGrams(String(p.quantity || '')),
    ingredients: ings.slice(0, 25).map((i) => ({
      id: String(i.id || ''),
      text: String(i.text || i.id || ''),
      percent: typeof i.percent === 'number' ? i.percent : null,
      estimate: typeof i.percent_estimate === 'number' ? i.percent_estimate : null,
    })),
    url: `https://world.openfoodfacts.org/product/${encodeURIComponent(code)}`,
    categories: Array.isArray(p.categories_tags) ? (p.categories_tags as string[]).slice(0, 8) : [],
  };
}

const OFF_FIELDS = 'code,product_name,product_name_en,brands,quantity,categories_tags,ingredients';
export async function offByBarcode(code: string): Promise<OffProduct | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  const j = (await getJson(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`, 9000, { 'User-Agent': OFF_UA })) as { product?: Record<string, unknown> } | null;
  return j?.product ? parseOff({ ...j.product, code }) : null;
}
export async function offSearch(q: string): Promise<OffProduct | null> {
  const j = (await getJson(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=5&fields=${OFF_FIELDS}`, 10000)) as { products?: Record<string, unknown>[] } | null;
  const list = (j?.products ?? []).map(parseOff).filter(Boolean) as OffProduct[];
  return list.find((p) => p.ingredients.length > 0) ?? list[0] ?? null;
}

/** Ingredient id/text → Pink Sheet series. Only commodities with a free monthly price. */
const ING_SERIES: [RegExp, string][] = [
  [/cocoa|cacao/i, 'cocoa'],
  [/sugar|sucrose/i, 'sugar'],
  [/palm/i, 'palm_oil'],
  [/soy(a|bean)?[- ]?oil/i, 'soybean_oil'],
  [/sunflower/i, 'sunflower_oil'],
  [/wheat|flour|maida|atta/i, 'wheat'],
  [/maize|corn/i, 'maize'],
  [/\brice\b/i, 'rice'],
  [/coffee/i, 'coffee_arabica'],
  [/\btea\b/i, 'tea'],
];
type S = { name: string; unit: string; latest: { month: string; value: number } };
const SERIES = commodities.series as Record<string, S>;
/** Price of a series in USD per kg. */
export function usdPerKg(key: string): number | null {
  const s = SERIES[key];
  if (!s) return null;
  if (s.unit === '$/kg') return s.latest.value;
  if (s.unit === '$/mt') return s.latest.value / 1000;
  return null;
}

export interface RawCostLine { ingredient: string; pct: number; pctKind: 'label' | 'estimate'; series: string; usdPerKg: number; grams: number; usd: number }
export interface RawCost { lines: RawCostLine[]; usd: number; coveredPct: number; label: 'calculated' | 'illustrative'; formula: string; month: string }

/** Σ ingredient% × net weight × world commodity price. Label: calculated if all % come from the label, else illustrative. */
export function rawMaterialCost(p: OffProduct): RawCost | null {
  if (!p.netGrams || !p.ingredients.length) return null;
  const lines: RawCostLine[] = [];
  for (const ing of p.ingredients) {
    const pct = ing.percent ?? ing.estimate;
    if (pct == null || pct <= 0) continue;
    const hit = ING_SERIES.find(([re]) => re.test(ing.id) || re.test(ing.text));
    if (!hit) continue;
    const price = usdPerKg(hit[1]);
    if (price == null) continue;
    const grams = (pct / 100) * p.netGrams;
    lines.push({ ingredient: ing.text, pct, pctKind: ing.percent != null ? 'label' : 'estimate', series: hit[1], usdPerKg: price, grams, usd: (grams / 1000) * price });
  }
  if (!lines.length) return null;
  const usd = lines.reduce((a, l) => a + l.usd, 0);
  return {
    lines, usd,
    coveredPct: lines.reduce((a, l) => a + l.pct, 0),
    label: lines.every((l) => l.pctKind === 'label') ? 'calculated' : 'illustrative',
    formula: 'Σ (ingredient % × net weight × world price per kg)',
    month: SERIES[lines[0].series]?.latest.month ?? '',
  };
}

/* ---------------- Wikidata ---------------- */
export interface WikiFacts { id: string; label: string; description: string; url: string; manufacturer?: string; country?: string; massKg?: number; batteryKwh?: number; priceUsd?: number }

export async function wikidataLookup(q: string): Promise<WikiFacts | null> {
  const s = (await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&format=json&origin=*&limit=1&type=item`)) as { search?: { id: string; label: string; description?: string }[] } | null;
  const hit = s?.search?.[0];
  if (!hit) return null;
  const sparql = `SELECT ?mLabel ?cLabel ?mass ?massUnit ?cap ?capUnit ?price ?priceUnit WHERE {
    OPTIONAL { wd:${hit.id} wdt:P176 ?m. }
    OPTIONAL { wd:${hit.id} wdt:P495 ?c. }
    OPTIONAL { wd:${hit.id} p:P2067/psv:P2067 [ wikibase:quantityAmount ?mass; wikibase:quantityUnit ?massUnit ]. }
    OPTIONAL { wd:${hit.id} p:P4140/psv:P4140 [ wikibase:quantityAmount ?cap; wikibase:quantityUnit ?capUnit ]. }
    OPTIONAL { wd:${hit.id} p:P2284/psv:P2284 [ wikibase:quantityAmount ?price; wikibase:quantityUnit ?priceUnit ]. }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  } LIMIT 1`;
  const j = (await getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`, 12000)) as { results?: { bindings?: Record<string, { value: string }>[] } } | null;
  const b = j?.results?.bindings?.[0] ?? {};
  const out: WikiFacts = { id: hit.id, label: hit.label, description: hit.description ?? '', url: `https://www.wikidata.org/wiki/${hit.id}` };
  if (b.mLabel && !/^Q\d+$/.test(b.mLabel.value)) out.manufacturer = b.mLabel.value;
  if (b.cLabel && !/^Q\d+$/.test(b.cLabel.value)) out.country = b.cLabel.value;
  if (b.mass) {
    const v = Number(b.mass.value);
    const unit = b.massUnit?.value ?? '';
    out.massKg = /Q11570$/.test(unit) ? v : /Q41803$/.test(unit) ? v / 1000 : /Q191118$/.test(unit) ? v * 1000 : undefined;
  }
  if (b.cap) {
    const v = Number(b.cap.value);
    const unit = b.capUnit?.value ?? '';
    out.batteryKwh = /Q182098$/.test(unit) ? v : /Q2902601$/.test(unit) ? v / 1000 : undefined; // kWh, Wh
  }
  if (b.price && /Q4917$/.test(b.priceUnit?.value ?? '')) out.priceUsd = Number(b.price.value);
  return out;
}
