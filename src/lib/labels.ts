import type { Label } from './types.ts';

export const LABELS: Label[] = ['verified', 'calculated', 'illustrative', 'unavailable'];

export const LABEL_TEXT: Record<Label, { name: string; short: string; pattern: string; definition: string }> = {
  verified: {
    name: 'Verified data',
    short: 'Verified',
    pattern: 'solid fill',
    definition: 'Stated directly by a named source for the stated scope; we opened the page and recorded the quote.',
  },
  calculated: {
    name: 'Calculated estimate',
    short: 'Calculated',
    pattern: 'outline',
    definition: 'Derived by a formula shown on the page from other recorded figures. Recompute it yourself.',
  },
  illustrative: {
    name: 'Illustrative scenario',
    short: 'Illustrative',
    pattern: 'hatched',
    definition: 'A plausible, clearly hypothetical or dated case used to teach the mechanism. Not a measurement.',
  },
  unavailable: {
    name: 'Unavailable information',
    short: 'Unavailable',
    pattern: 'empty, dashed',
    definition: 'No public, reusable figure was found. We show the gap and the reason instead of filling it.',
  },
};
