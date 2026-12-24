/** Public changelog: every dataset or method change, with date and reason. Newest first. */
export interface Change { date: string; what: string; why: string; kind: 'data' | 'method' | 'site' }
export const CHANGES: Change[] = [
  { date: '2026-12-24', kind: 'data', what: 'Curated ledgers for 8 launch objects published (262 figures: 146 verified, 18 calculated, 47 illustrative, 51 unavailable).', why: 'Launch dataset. Each verified figure was opened on its source page and quoted.' },
  { date: '2026-12-24', kind: 'data', what: 'Industry baselines for product groups from India supply-use tables (MoSPI 2022-23, 2023-24), US BEA input-output and margins (2017) and US EPA USEEIO emission factors.', why: 'Layer 1 of the estimation engine, so any product gets a labelled industry-average breakdown.' },
  { date: '2026-12-24', kind: 'data', what: 'Edible-oil customs duty after N/N 31/2026-Customs (24 Sep 2026): crude palm and soy BCD 10% → 5%, crude sunflower nil, refined palm/soy 27.5%, refined sunflower 22.5%.', why: 'Government notification. Earlier figures in our research notes (20% → 10%, May 2025) are kept as history.' },
  { date: '2026-12-24', kind: 'data', what: 'Phone basic customs duty of 15% shown as dated (Budget July 2024).', why: 'We could not confirm on a primary page that it is unchanged in December 2026.' },
  { date: '2026-12-24', kind: 'method', what: 'Simulator output range now includes ±25% relative uncertainty on pass-through.', why: 'A single pass-through value made the output look precise; real pass-through varies.' },
  { date: '2026-12-24', kind: 'site', what: 'Weekly scheduled refresh of FX, inflation and Pink Sheet commodity snapshots.', why: 'Keeps simulator defaults current without any runtime API keys.' },
];
