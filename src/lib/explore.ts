/** Helpers for the any-product explorer (pure, testable). */
import type { Label } from './types';
import type { TaxRow, ProductShare } from './engine';
import type { RawCost } from './openData';

export interface EngineData {
  generated: string;
  groups: import('./industry').RawProfile[];
  tax: TaxRow[];
  docs: import('./resolve').IndexDoc[];
  refs?: Record<string, { value: number; unit: string; label: Label; source: { title: string; url: string }; id: string }>;
}

const FOOD = /food|chocolate|confection|dairy|milk|oil|bakery|biscuit|snack|sugar|tea|coffee|beverage|drink|grain|meat|fish|tobacco/i;
export const isFoodGroup = (id: string | null) => !!id && FOOD.test(id);
export const isEntityGroup = (id: string | null) => !!id && /vehicle|phone|computer|electronic|appliance|two-wheeler|watch|bicycle/i.test(id);

/** Commodity series that most plausibly drives a product group (for the simulator default). */
export const GROUP_SERIES: [RegExp, string, string][] = [
  [/chocolate|confection/, 'cocoa', 'Cocoa price'],
  [/tea-coffee|coffee/, 'coffee_arabica', 'Arabica price'],
  [/edible-oil/, 'palm_oil', 'Palm oil price'],
  [/sugar|soft-drink|beverage/, 'sugar', 'Sugar price'],
  [/bakery|biscuit|grain|snack|packaged-food/, 'wheat', 'Wheat price'],
  [/apparel|textile/, 'cotton', 'Cotton price'],
  [/tyre|rubber|footwear/, 'natural_rubber', 'Natural rubber price'],
  [/vehicle|two-wheeler|bicycle|furniture|metal|utensil|appliance/, 'aluminium', 'Aluminium price'],
  [/phone|computer|electronic|batter|electrical/, 'copper', 'Copper price'],
  [/jewel|watch/, 'gold', 'Gold price'],
  [/petroleum|plastic|paint/, 'crude_oil', 'Crude oil price'],
  [/cement|glass|ceramic/, 'crude_oil', 'Energy (crude oil) price'],
];
export function seriesForGroup(id: string): { series: string; name: string } | null {
  const hit = GROUP_SERIES.find(([re]) => re.test(id));
  return hit ? { series: hit[1], name: hit[2] } : null;
}

export function gstFor(tax: TaxRow[], groupId: string | null): TaxRow | null {
  if (!groupId) return null;
  return tax.find((t) => t.groups?.includes(groupId)) ?? null;
}

export interface PriceAnchor { low: number; high: number; currency: string; label: Label; source: string; url?: string; asOf?: string; kind: 'user' | 'live' | 'ai' | 'wikidata' }

/** Raw-material share of the price from an ingredient-based cost. */
export function rawShare(cost: RawCost, priceInr: PriceAnchor, usdInr: number): ProductShare | null {
  const costInr = cost.usd * usdInr;
  if (!(priceInr.low > 0)) return null;
  const lo = (costInr / priceInr.high) * 100;
  const hi = (costInr / priceInr.low) * 100;
  if (!Number.isFinite(lo) || hi > 100) return null;
  const label: Label = cost.label === 'calculated' && (priceInr.label === 'verified' || priceInr.kind === 'user') ? 'calculated' : 'illustrative';
  return {
    stage: 'raw-materials',
    low: lo, high: hi, label,
    derivation: `${cost.formula} = ₹${costInr.toFixed(2)} (world prices, ${cost.month}; USD 1 = ₹${usdInr.toFixed(2)}) ÷ price ₹${priceInr.low}–${priceInr.high}. Covers ${cost.coveredPct.toFixed(0)}% of the recipe; other ingredients have no free price series.`,
  };
}
