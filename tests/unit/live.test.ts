import { describe, it, expect } from 'vitest';
import { unwrap, sanitizeIdentify, sanitizeFacts, sanitizePrice } from '../../src/lib/gateway';
import { parseFrankfurter, parseWorldBank } from '../../src/lib/live';
import { parseQuantityGrams, rawMaterialCost, usdPerKg, type OffProduct } from '../../src/lib/openData';
import { rawShare } from '../../src/lib/explore';

describe('AI gateway contract (wrapped responses)', () => {
  const meta = { function: 'tat-identify', ai_generated: true, label: 'ILLUSTRATIVE', disclaimer: 'AI guess', provider: 'gemini', model: 'x', cached: false, request_id: 'r1' };

  it('unwraps success', () => {
    const r = unwrap<{ product_name: string }>(200, { ok: true, data: { product_name: 'Water tank' }, meta });
    expect(r.status).toBe('ok');
    expect(r.data?.product_name).toBe('Water tank');
    expect(r.meta?.ai_generated).toBe(true);
  });

  it('treats not_configured, upstream_unavailable, 404, 5xx and network errors as unavailable', () => {
    expect(unwrap(503, { ok: false, error: { code: 'not_configured', message: 'no key' } }).status).toBe('unavailable');
    expect(unwrap(502, { ok: false, error: { code: 'upstream_unavailable', message: 'x' } }).status).toBe('unavailable');
    expect(unwrap(200, { ok: false, error: { code: 'not_configured', message: 'x' } }).status).toBe('unavailable');
    expect(unwrap(404, null).status).toBe('unavailable');
    expect(unwrap(500, 'oops').status).toBe('unavailable');
    expect(unwrap(0, null).status).toBe('unavailable');
  });

  it('treats 429 as temporary and keeps retry_after_s', () => {
    const r = unwrap(429, { ok: false, error: { code: 'rate_limited', message: 'slow down', retry_after_s: 30 } });
    expect(r.status).toBe('rate_limited');
    expect(r.retryAfter).toBe(30);
  });

  it('sanitises identify data', () => {
    const id = sanitizeIdentify({
      product_name: 'Sintex 1000 L tank', brand: 'Sintex', category_guess: 'water storage tank', industry_keywords: ['water tank', 'plastic'],
      key_specs: [{ name: 'capacity', value: 1000, unit: 'L' }], materials_guess: [{ material: 'LLDPE', share_pct_guess: 95 }],
      typical_price_inr_guess: { low: 6000, high: 9000 }, confidence: 0.8, search_queries: ['sintex 1000 litre'], is_ai_guess: true, barcode: null,
    })!;
    expect(id.product_name).toBe('Sintex 1000 L tank');
    expect(id.typical_price_inr_guess).toEqual({ low: 6000, high: 9000 });
    expect(sanitizeIdentify({ product_name: 'x', typical_price_inr_guess: { low: 9, high: 1 } })!.typical_price_inr_guess).toBeNull();
    expect(sanitizeIdentify({})).toBeNull();
  });

  it('maps facts: verified only with quote; unverified stay unverified; bad URLs dropped', () => {
    const f = sanitizeFacts({
      product: 'x', fetched_at: '2026-12-24T10:00:00Z', search_provider: 'tavily', sources: [],
      facts: [
        { fact: 'capacity', value: 1000, unit: 'L', source_url: 'https://maker.example/tank', source_domain: 'maker.example', quote: '1000 litres', verified: true, check: 'found' },
        { fact: 'weight', value: '18', unit: 'kg', source_url: 'https://shop.example/t', quote: '', verified: true, check: 'quote missing' },
        { fact: 'colour', value: 'black', source_url: 'javascript:alert(1)', quote: 'black', verified: true },
      ],
    });
    expect(f).toHaveLength(2);
    expect(f[0].verified).toBe(true);
    expect(f[0].field).toBe('capacity');
    expect(f[1].verified).toBe(false);
  });

  it('maps price data and drops unsafe offers', () => {
    const p = sanitizePrice({ query: 'tank', low: 6200, median: 7400, high: 9100, currency: 'INR', offers: [
      { title: 'Sintex tank', price: 7400, source: 'Amazon.in', link: 'https://amazon.in/x' },
      { title: 'bad', price: 1, source: 'x', link: 'ftp://x' },
    ], offers_considered: 12, outliers_dropped: 2, source: 'Google Shopping India', fetched_at: '2026-12-24' })!;
    expect(p.low).toBe(6200);
    expect(p.offers).toHaveLength(1);
    expect(p.offers![0].merchant).toBe('Amazon.in');
    expect(p.verified).toBe(true);
    expect(sanitizePrice({ low: 10, high: 5 })).toBeNull();
  });
});

describe('live data parsers', () => {
  it('parses Frankfurter v2 rates', () => {
    const r = parseFrankfurter([{ date: '2026-12-24', base: 'USD', quote: 'EUR', rate: 0.93583 }, { date: '2026-12-24', base: 'USD', quote: 'INR', rate: 92.74 }])!;
    expect(r.INR).toBe(92.74);
    expect(r.USD).toBe(1);
    expect(parseFrankfurter({ error: 1 })).toBeNull();
    expect(parseFrankfurter([{ quote: 'INR', rate: -5 }])).toBeNull();
  });

  it('parses World Bank indicator responses', () => {
    const s = parseWorldBank([{ page: 1 }, [
      { countryiso3code: 'IND', country: { value: 'India' }, date: '2025', value: 2.39884954182294 },
      { countryiso3code: 'IND', country: { value: 'India' }, date: '2024', value: 4.95 },
      { countryiso3code: 'USA', country: { value: 'United States' }, date: '2025', value: null },
    ]])!;
    expect(s.IND.points.map((p) => p.year)).toEqual([2024, 2025]);
    expect(s.IND.points[1].value).toBe(2.4);
    expect(s.USA).toBeUndefined();
  });
});

describe('product-data costing', () => {
  it('parses net quantity', () => {
    expect(parseQuantityGrams('100 g')).toBe(100);
    expect(parseQuantityGrams('1.5 kg')).toBe(1500);
    expect(parseQuantityGrams('500 ml')).toBeNull();
  });

  it('costs commodity ingredients from label percentages', () => {
    const p: OffProduct = { code: '1', name: 'Test bar', brands: '', quantity: '100 g', netGrams: 100, url: 'https://x', categories: [],
      ingredients: [
        { id: 'en:sugar', text: 'sugar', percent: 50, estimate: null },
        { id: 'en:cocoa-mass', text: 'cocoa mass', percent: 20, estimate: null },
        { id: 'en:milk-powder', text: 'milk powder', percent: 30, estimate: null },
      ] };
    const c = rawMaterialCost(p)!;
    const expected = 0.05 * usdPerKg('sugar')! + 0.02 * usdPerKg('cocoa')!;
    expect(c.usd).toBeCloseTo(expected, 10);
    expect(c.coveredPct).toBe(70);
    expect(c.label).toBe('calculated');
    const share = rawShare(c, { low: 50, high: 50, currency: 'INR', label: 'verified', source: 'you', kind: 'user' }, 90)!;
    expect(share.low).toBeCloseTo(((expected * 90) / 50) * 100, 6);
    expect(share.label).toBe('calculated');
    const est = rawMaterialCost({ ...p, ingredients: [{ id: 'en:sugar', text: 'sugar', percent: null, estimate: 40 }] })!;
    expect(est.label).toBe('illustrative');
  });
});
