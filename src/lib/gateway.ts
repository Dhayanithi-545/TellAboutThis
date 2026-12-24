/**
 * Client for the shared Supabase AI gateway (Edge Functions). Every call is
 * optional: if the gateway is not configured, times out or returns something
 * unexpected, callers fall back to keyword / Open Food Facts / Wikidata paths.
 *
 * Contracts (see GateCard docs/AI_GATEWAY.md):
 *   POST tat-identify { query?, image? }  -> Identify
 *   POST tat-facts    { product, category?, fields? } -> { facts: Fact[] }
 *   POST tat-price    { product, country: 'IN' } -> PriceRange
 * AI-derived values are never shown as Verified. tat-facts marks a fact verified
 * only when the gateway re-fetched the page and found the quote.
 */
export interface Identify {
  product_name: string;
  brand?: string | null;
  category_guess?: string | null;
  industry_keywords?: string[];
  key_specs?: { name: string; value: string | number; unit?: string | null }[];
  materials_guess?: { material: string; share_pct_guess?: number | null }[];
  typical_price_inr_guess?: { low: number; high: number } | null;
  confidence?: number | string | null;
  search_queries?: string[];
  provider?: string;
}
export interface Fact {
  field: string;
  value: string | number;
  unit?: string | null;
  source_url: string;
  quote?: string | null;
  verified: boolean;
  fetched_at?: string;
}
export interface PriceRange {
  currency: string;
  low: number;
  median?: number | null;
  high: number;
  offers?: { title: string; price: number; merchant?: string; url: string }[];
  fetched_at?: string;
  source?: string;
  verified?: boolean;
}

const URL_BASE = (import.meta.env.PUBLIC_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const KEY = (import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';
export const gatewayConfigured = () => !!(URL_BASE && KEY);

async function call<T>(fn: string, body: unknown, ms = 20000): Promise<T | null> {
  if (!gatewayConfigured()) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${URL_BASE}/functions/v1/${fn}`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 300) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function sanitizeIdentify(j: unknown): Identify | null {
  if (!j || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  const name = str(o.product_name);
  if (!name) return null;
  const price = o.typical_price_inr_guess as { low?: unknown; high?: unknown } | null;
  const lo = num(price?.low), hi = num(price?.high);
  return {
    product_name: name,
    brand: str(o.brand) || null,
    category_guess: str(o.category_guess) || null,
    industry_keywords: Array.isArray(o.industry_keywords) ? o.industry_keywords.map(str).filter(Boolean).slice(0, 12) : [],
    key_specs: Array.isArray(o.key_specs)
      ? (o.key_specs as Record<string, unknown>[]).slice(0, 12).map((s) => ({ name: str(s.name), value: typeof s.value === 'number' ? s.value : str(s.value), unit: str(s.unit) || null })).filter((s) => s.name)
      : [],
    materials_guess: Array.isArray(o.materials_guess)
      ? (o.materials_guess as Record<string, unknown>[]).slice(0, 10).map((m) => ({ material: str(m.material), share_pct_guess: num(m.share_pct_guess) })).filter((m) => m.material)
      : [],
    typical_price_inr_guess: lo != null && hi != null && lo > 0 && hi >= lo ? { low: lo, high: hi } : null,
    confidence: typeof o.confidence === 'number' || typeof o.confidence === 'string' ? o.confidence : null,
    search_queries: Array.isArray(o.search_queries) ? o.search_queries.map(str).filter(Boolean).slice(0, 5) : [],
    provider: str(o.provider) || undefined,
  };
}

export function sanitizeFacts(j: unknown): Fact[] {
  const list = (j as { facts?: unknown[] } | null)?.facts;
  if (!Array.isArray(list)) return [];
  return list
    .map((f) => f as Record<string, unknown>)
    .filter((f) => str(f.field) && /^https?:\/\//.test(str(f.source_url)))
    .slice(0, 20)
    .map((f) => ({
      field: str(f.field),
      value: typeof f.value === 'number' ? f.value : str(f.value),
      unit: str(f.unit) || null,
      source_url: str(f.source_url),
      quote: str(f.quote) || null,
      verified: f.verified === true && !!str(f.quote),
      fetched_at: str(f.fetched_at) || undefined,
    }));
}

export function sanitizePrice(j: unknown): PriceRange | null {
  if (!j || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  const lo = num(o.low), hi = num(o.high);
  if (lo == null || hi == null || lo <= 0 || hi < lo) return null;
  const offers = Array.isArray(o.offers)
    ? (o.offers as Record<string, unknown>[]).map((x) => ({ title: str(x.title), price: num(x.price) ?? 0, merchant: str(x.merchant), url: str(x.url) })).filter((x) => x.price > 0 && /^https?:\/\//.test(x.url)).slice(0, 8)
    : [];
  return { currency: str(o.currency) || 'INR', low: lo, high: hi, median: num(o.median), offers, fetched_at: str(o.fetched_at) || undefined, source: str(o.source) || undefined, verified: o.verified === true && offers.length > 0 };
}

export const identify = async (body: { query?: string; image?: string }) => sanitizeIdentify(await call('tat-identify', body));
export const facts = async (product: string, category?: string) => sanitizeFacts(await call('tat-facts', { product, category }));
export const price = async (product: string) => sanitizePrice(await call('tat-price', { product, country: 'IN' }));

/** Resize an image file in the browser to a JPEG data URL (≤ maxBytes, ≤ maxSide px); strips EXIF. */
export async function resizeImage(file: File, maxSide = 1024, maxBytes = 1_500_000): Promise<string> {
  const bmp = await createImageBitmap(file);
  let scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  let q = 0.85;
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', q);
    if (data.length * 0.75 <= maxBytes) return data;
    q -= 0.12;
    scale *= 0.85;
  }
  throw new Error('Image too large');
}

/** Barcode in a photo, where the browser supports BarcodeDetector. */
export async function detectBarcode(file: File): Promise<string | null> {
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: unknown) => { detect: (b: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (!BD) return null;
  try {
    const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    const res = await det.detect(await createImageBitmap(file));
    return res[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}
