import { describe, it, expect } from 'vitest';
import { simulate, taxShareOfPrice, clamp } from '../../src/lib/simulator';

const d = (shareLow: number, shareHigh: number, change: number, passthrough = 100) => ({ key: 'k', shareLow, shareHigh, change, passthrough });

describe('simulator (hand-checked)', () => {
  it('20% share × +10% × 100% pass-through = +2%, no spread', () => {
    const r = simulate([d(20, 20, 10)], 0, 100, 0);
    expect(r.deltaLow).toBeCloseTo(2, 10);
    expect(r.deltaHigh).toBeCloseTo(2, 10);
    expect(r.priceLow).toBeCloseTo(102, 10);
    expect(r.label).toBe('illustrative');
  });

  it('re-applies GST on the pre-tax price: ₹105 incl. 5% GST, +2% → ₹107.10', () => {
    const r = simulate([d(20, 20, 10)], 5, 105, 0);
    expect(r.basePreTax).toBeCloseTo(100, 10);
    expect(r.priceLow).toBeCloseTo(107.1, 10);
    expect(r.priceHigh).toBeCloseTo(107.1, 10);
  });

  it('a share range gives a price range: 10–30% × +10% = +1% to +3%', () => {
    const r = simulate([d(10, 30, 10)], 0, 100, 0);
    expect(r.deltaLow).toBeCloseTo(1, 10);
    expect(r.deltaHigh).toBeCloseTo(3, 10);
  });

  it('pass-through spread ±25%: 20% × +10% × (75%..125%) = +1.5% to +2.5%', () => {
    const r = simulate([d(20, 20, 10)], 0, 100);
    expect(r.deltaLow).toBeCloseTo(1.5, 10);
    expect(r.deltaHigh).toBeCloseTo(2.5, 10);
  });

  it('sums drivers and handles falling inputs', () => {
    // cocoa 23% × −10% = −2.3 ; FX 10% × +5% = +0.5 → −1.8
    const r = simulate([d(23, 23, -10), d(10, 10, 5)], 0, 100, 0);
    expect(r.deltaLow).toBeCloseTo(-1.8, 10);
    expect(r.deltaHigh).toBeCloseTo(-1.8, 10);
  });

  it('pass-through above 100% is allowed up to 150% (Milka case)', () => {
    const r = simulate([d(10, 10, 10, 150)], 0, 100, 0);
    expect(r.deltaLow).toBeCloseTo(1.5, 10);
  });

  it('clamps hostile inputs', () => {
    const r = simulate([d(500, -20, 1e9, 1e9)], 999, 100, 0);
    // share clamped to [0,100], change to 200%, pass-through to 150%, GST to 40%
    expect(r.gst).toBe(40);
    expect(r.deltaHigh).toBeCloseTo(1 * 2 * 1.5 * 100, 6); // 100% share × 200% change × 150% pass-through = +300%
    expect(Number.isFinite(r.priceHigh)).toBe(true);
    expect(clamp(NaN, 0, 5)).toBe(0);
  });

  it('tax share of a GST-inclusive price', () => {
    expect(taxShareOfPrice(5)).toBeCloseTo(4.7619, 3);
    expect(taxShareOfPrice(18)).toBeCloseTo(15.2542, 3);
    expect(taxShareOfPrice(0)).toBe(0);
  });
});
