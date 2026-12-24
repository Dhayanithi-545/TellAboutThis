/**
 * Client for the shared Supabase AI gateway (Edge Functions). Contracts:
 * GateCard docs/AI_GATEWAY.md (final, commit e80769a).
 *
 *   POST ${PUBLIC_SUPABASE_URL}/functions/v1/<name>, headers apikey + Content-Type
 *   success: { ok: true, data, meta: { function, ai_generated, label, disclaimer, provider, model, cached, request_id } }
 *   error:   { ok: false, error: { code, message, retry_after_s? } }
 *
 *   tat-identify { query?, image?, barcode? } -> identification (is_ai_guess: true)
 *   tat-facts    { product, category?, specs? } -> { facts[], sources[], search_provider, fetched_at }
 *   tat-price    { query } -> { low, median, high, currency, offers[], source, fetched_at } (listings, not AI)
 *
 * Every call is optional. Network errors, 404, 5xx, not_configured and
 * upstream_unavailable mean "gateway unavailable"; 429 means "try later".
 * AI output is never shown as Verified; a fact is Verified only if the gateway
 * found its quote and value on the re-fetched page.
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
  barcode?: string | null;
  provider?: string;
}
export interface Fact {
  field: string;
  value: string | number;
  unit?: string | null;
  source_url: string;
  source_domain?: string;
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
export type GatewayStatus = 'ok' | 'unavailable' | 'rate_limited' | 'error';
export interface GatewayResult<T> { status: GatewayStatus; data: T | null; meta?: Record<string, unknown>; retryAfter?: number; message?: string }

const URL_BASE = ((import.meta.env.PUBLIC_SUPABASE_URL as string | undefined) ?? '').replace(/\/$/, '');
const KEY = (import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '';
export const gatewayConfigured = () => !!(URL_BASE && KEY);

const UNAVAILABLE_CODES = new Set(['not_configured', 'upstream_unavailable']);

/** Interpret an HTTP status and parsed body per the gateway contract (exported for tests). */
export function unwrap<T>(httpStatus: number, body: unknown): GatewayResult<T> {
  const o = (body && typeof body === 'object' ? body : {}) as {
    ok?: boolean; data?: T; meta?: Record<string, unknown>;
    error?: { code?: string; message?: string; retry_after_s?: number };
  };
  if (o.ok === true && o.data != null) return { status: 'ok', data: o.data, meta: o.meta };
  const code = o.error?.code ?? '';
  if (httpStatus === 429 || code === 'rate_limited') return { status: 'rate_limited', data: null, retryAfter: o.error?.retry_after_s, message: o.error?.message };
  if (httpStatus === 0 || httpStatus === 404 || httpStatus >= 500 || UNAVAILABLE_CODES.has(code)) return { status: 'unavailable', data: null, message: o.error?.message };
  return { status: 'error', data: null, message: o.error?.message ?? `HTTP ${httpStatus}` };
}

async function call<T>(fn: string, body: unknown, ms = 25000): Promise<GatewayResult<T>> {
  if (!gatewayConfigured()) return { status: 'unavailable', data: null, message: 'not configured' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${URL_BASE}/functions/v1/${fn}`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify(body),
    });
    let j: unknown = null;
    try { j = await r.json(); } catch { /* not JSON */ }
    return unwrap<T>(r.status, j);
  } catch {
    return { status: 'unavailable', data: null, message: 'network error' };
  } finally {
    clearTimeout(t);
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 300) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isHttp = (u: string) => /^https?:\/\//.test(u);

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
    barcode: str(o.barcode) || null,
    provider: str(o.provider) || undefined,
  };
}

export function sanitizeFacts(j: unknown): Fact[] {
  const list = (j as { facts?: unknown[] } | null)?.facts;
  if (!Array.isArray(list)) return [];
  const fetched = str((j as { fetched_at?: unknown }).fetched_at) || undefined;
  return list
    .map((f) => f as Record<string, unknown>)
    .filter((f) => (str(f.fact) || str(f.field)) && isHttp(str(f.source_url)))
    .slice(0, 20)
    .map((f) => ({
      field: str(f.fact) || str(f.field),
      value: typeof f.value === 'number' ? f.value : str(f.value),
      unit: str(f.unit) || null,
      source_url: str(f.source_url),
      source_domain: str(f.source_domain) || undefined,
      quote: str(f.quote) || null,
      verified: f.verified === true && !!str(f.quote),
      fetched_at: fetched,
    }));
}

export function sanitizePrice(j: unknown): PriceRange | null {
  if (!j || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  const lo = num(o.low), hi = num(o.high);
  if (lo == null || hi == null || lo <= 0 || hi < lo) return null;
  const offers = Array.isArray(o.offers)
    ? (o.offers as Record<string, unknown>[])
        .map((x) => ({ title: str(x.title), price: num(x.price) ?? 0, merchant: str(x.source) || str(x.merchant), url: str(x.link) || str(x.url) }))
        .filter((x) => x.price > 0 && isHttp(x.url))
        .slice(0, 8)
    : [];
  return {
    currency: str(o.currency) || 'INR', low: lo, high: hi, median: num(o.median), offers,
    fetched_at: str(o.fetched_at) || undefined, source: str(o.source) || 'Google Shopping India listings',
    verified: offers.length > 0,
  };
}

export async function identify(body: { query?: string; image?: string; barcode?: string }): Promise<Identify | null> {
  const r = await call<unknown>('tat-identify', body);
  return r.status === 'ok' ? sanitizeIdentify(r.data) : null;
}
export async function facts(product: string, category?: string, specs?: unknown): Promise<Fact[]> {
  const r = await call<unknown>('tat-facts', { product, category, specs });
  return r.status === 'ok' ? sanitizeFacts(r.data) : [];
}
export async function price(query: string): Promise<PriceRange | null> {
  const r = await call<unknown>('tat-price', { query });
  return r.status === 'ok' ? sanitizePrice(r.data) : null;
}

/** Resize an image file in the browser to a JPEG data URL (≤ maxBytes, ≤ maxSide px). Re-encoding drops EXIF/location. */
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
