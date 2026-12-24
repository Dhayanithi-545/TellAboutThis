import { parseLedger } from './schema.ts';
import { formulaRefs, isComputable } from './formula.ts';

/** Validate a map of ledger file name → parsed JSON. Returns figure count and error strings. */
export function validateLedgerFiles(files: Record<string, unknown>): { count: number; errors: string[] } {
  const errors: string[] = [];
  let count = 0;
  const allIds = new Set<string>();
  const parsed: { file: string; recs: ReturnType<typeof parseLedger> }[] = [];
  for (const [file, json] of Object.entries(files)) {
    try {
      const recs = parseLedger(json, file);
      count += recs.length;
      recs.forEach((r) => allIds.add(r.id));
      parsed.push({ file, recs });
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  for (const { file, recs } of parsed) {
    for (const r of recs) {
      if (r.label === 'calculated' && r.formula && isComputable(r.formula)) {
        for (const ref of formulaRefs(r.formula)) {
          if (!allIds.has(ref)) errors.push(`${file}: ${r.id} formula references unknown id {${ref}}`);
        }
      }
    }
  }
  return { count, errors };
}

export function validateSnapshot(name: string, json: unknown): string[] {
  const errs: string[] = [];
  const o = json as Record<string, unknown>;
  for (const k of ['source', 'source_url', 'licence', 'snapshot_date']) {
    if (!o || typeof o[k] !== 'string' || !(o[k] as string).trim()) errs.push(`snapshot ${name}: missing ${k}`);
  }
  if (o && typeof o.snapshot_date === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(o.snapshot_date)) errs.push(`snapshot ${name}: bad snapshot_date`);
  return errs;
}
