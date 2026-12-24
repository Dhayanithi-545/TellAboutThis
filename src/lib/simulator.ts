/**
 * Price-driver simulator (illustrative by design).
 *   Δretail% ≈ Σ_i ( share_i × Δinput_i% × passthrough_i )
 *   new_price = base_pre_tax × (1 + Δretail%) × (1 + GST)
 * share_i is a [low, high] range in % of the pre-tax price; the output is always a range.
 */
export interface DriverInput {
  key: string;
  /** cost share of this driver in the pre-tax price, percent */
  shareLow: number;
  shareHigh: number;
  /** change in the input, percent (e.g. +30 for cocoa up 30%) */
  change: number;
  /** pass-through, percent (0–150) */
  passthrough: number;
}

export interface SimResult {
  deltaLow: number; // percent
  deltaHigh: number; // percent
  basePrice: number;
  basePreTax: number;
  priceLow: number;
  priceHigh: number;
  gst: number;
  label: 'illustrative';
}

export const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

export const LIMITS = {
  change: [-80, 200] as const,
  passthrough: [0, 150] as const,
  share: [0, 100] as const,
  gst: [0, 40] as const,
};

export function simulate(drivers: DriverInput[], gstPercent: number, basePrice = 100): SimResult {
  const gst = clamp(gstPercent, ...LIMITS.gst);
  let a = 0;
  let b = 0;
  for (const d of drivers) {
    const lo = clamp(Math.min(d.shareLow, d.shareHigh), ...LIMITS.share) / 100;
    const hi = clamp(Math.max(d.shareLow, d.shareHigh), ...LIMITS.share) / 100;
    const chg = clamp(d.change, ...LIMITS.change) / 100;
    const pt = clamp(d.passthrough, ...LIMITS.passthrough) / 100;
    const x = lo * chg * pt;
    const y = hi * chg * pt;
    a += Math.min(x, y);
    b += Math.max(x, y);
  }
  const basePreTax = basePrice / (1 + gst / 100);
  const priceLow = basePreTax * (1 + a) * (1 + gst / 100);
  const priceHigh = basePreTax * (1 + b) * (1 + gst / 100);
  return { deltaLow: a * 100, deltaHigh: b * 100, basePrice, basePreTax, priceLow, priceHigh, gst, label: 'illustrative' };
}

/** Share of a tax-inclusive price that is the tax itself, in percent. */
export const taxShareOfPrice = (ratePercent: number) => (ratePercent / (100 + ratePercent)) * 100;
