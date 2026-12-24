import { z } from 'zod';

export const STAGES = [
  'raw-materials', 'processing', 'manufacturing', 'packaging', 'transport',
  'taxes', 'wholesale', 'retail', 'brand', 'environment', 'driver', 'context',
] as const;

/** Stages that make up the price waterfall, in supply-chain order. */
export const PRICE_STAGES = [
  'raw-materials', 'processing', 'manufacturing', 'packaging', 'transport',
  'brand', 'wholesale', 'retail', 'taxes',
] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be an ISO date YYYY-MM-DD');
const nonEmpty = (what: string) => z.string().trim().min(1, `${what} is required`);
const num = z.number().finite();

export const SourceSchema = z.object({
  title: nonEmpty('source.title'),
  publisher: nonEmpty('source.publisher'),
  url: z.string().url('source.url must be a URL').refine((u) => /^https?:\/\//.test(u), 'source.url must be http(s)'),
  year: z.union([z.string(), z.number()]).nullable().optional(),
});

export const FigureSchema = z
  .object({
    id: nonEmpty('id'),
    object: nonEmpty('object'),
    stage: z.enum(STAGES),
    metric: nonEmpty('metric'),
    value: num.nullable().optional(),
    low: num.nullable().optional(),
    high: num.nullable().optional(),
    unit: nonEmpty('unit'),
    currency: nonEmpty('currency (use "none" for non-monetary figures)'),
    label: z.enum(['verified', 'calculated', 'illustrative', 'unavailable']),
    confidence: z.enum(['high', 'medium', 'low']),
    source: SourceSchema.nullable(),
    quote: z.string(),
    locator: z.string(),
    accessed: isoDate,
    checked: isoDate,
    formula: z.string().nullable().optional(),
    notes: z.string({ error: 'notes is required (may be empty)' }),
    series: z.string().nullable().optional(),
  })
  .passthrough()
  .superRefine((f, ctx) => {
    const hasValue = typeof f.value === 'number';
    const hasRange = typeof f.low === 'number' && typeof f.high === 'number';
    const hasBound = typeof f.low === 'number' || typeof f.high === 'number';
    if (f.label !== 'unavailable' && !hasValue && !hasBound) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: a ${f.label} figure needs value, low/high or a bound` });
    }
    const derived = !!(f.formula && f.formula.trim());
    // An explicit editorial assumption may stand without an outside source, but only as Illustrative and only if the notes say so.
    const assumption = f.label === 'illustrative' && /assum/i.test(f.notes);
    const exempt = derived || f.label === 'unavailable' || assumption;
    if (!f.source && !exempt) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: source (title, publisher, url) is required unless the figure is derived by a formula or unavailable` });
    }
    if (f.label === 'verified' && !f.source) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: a verified figure must name its source` });
    }
    if (hasRange && (f.low as number) > (f.high as number)) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: low > high` });
    }
    if (!exempt && !f.quote.trim() && !f.locator.trim()) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: quote or locator is required` });
    }
    if (f.label === 'verified' && !f.quote.trim()) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: a verified figure must record the exact quote` });
    }
    if (f.label === 'calculated' && !(f.formula && f.formula.trim())) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: a calculated figure must show its formula` });
    }
    if (f.label === 'unavailable' && !(f.notes.trim() || f.quote.trim())) {
      ctx.addIssue({ code: 'custom', message: `${f.id}: an unavailable figure must explain why` });
    }
  });

export const LedgerSchema = z.union([
  z.array(FigureSchema),
  z.object({ object: z.string().optional(), records: z.array(FigureSchema) }).passthrough(),
]);

export type ParsedFigure = z.infer<typeof FigureSchema>;

/** Parse one ledger file's JSON. Throws a readable error listing every problem, per record. */
export function parseLedger(json: unknown, file = 'ledger'): ParsedFigure[] {
  const list = Array.isArray(json) ? json : (json && typeof json === 'object' && Array.isArray((json as { records?: unknown }).records) ? (json as { records: unknown[] }).records : null);
  if (!list) throw new Error(`Invalid ledger ${file}:\n  - (root): expected an array of figure records or { records: [...] }`);
  const lines: string[] = [];
  const out: ParsedFigure[] = [];
  const ids = new Set<string>();
  list.forEach((rec, i) => {
    const res = FigureSchema.safeParse(rec);
    const id = (rec as { id?: unknown })?.id ?? `#${i}`;
    if (!res.success) {
      for (const iss of res.error.issues) {
        const where = iss.path.join('.');
        lines.push(`  - ${i}: ${iss.message.startsWith(String(id)) ? '' : `${id}: `}${where ? where + ': ' : ''}${iss.message}`);
      }
      return;
    }
    if (ids.has(res.data.id)) lines.push(`  - ${i}: duplicate id ${res.data.id}`);
    ids.add(res.data.id);
    out.push(res.data as ParsedFigure);
  });
  if (lines.length) throw new Error(`Invalid ledger ${file}:\n${lines.join('\n')}`);
  return out;
}
