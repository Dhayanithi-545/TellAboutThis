export type Label = 'verified' | 'calculated' | 'illustrative' | 'unavailable';
export type Confidence = 'high' | 'medium' | 'low';
export type Stage =
  | 'raw-materials' | 'processing' | 'manufacturing' | 'packaging' | 'transport'
  | 'taxes' | 'wholesale' | 'retail' | 'brand' | 'environment' | 'driver' | 'context';

export interface Source {
  title: string;
  publisher: string;
  url: string;
  year?: string | number | null;
}

/** One figure from a ledger file (data/ledger/<object>.json). */
export interface FigureRecord {
  id: string;
  object: string;
  stage: Stage;
  metric: string;
  value?: number | null;
  low?: number | null;
  high?: number | null;
  unit: string;
  currency: string;
  label: Label;
  confidence: Confidence;
  source: Source | null;
  quote: string;
  locator: string;
  accessed: string;
  checked: string;
  formula?: string | null;
  notes: string;
  series?: string | null;
  [k: string]: unknown;
}
