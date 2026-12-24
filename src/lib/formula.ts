/**
 * Calculated figures carry a formula such as "{ev-pack-kwh-eu} * {ev-bev-pack-price}".
 * We substitute referenced figure values and evaluate only plain arithmetic.
 */
export type Lookup = (id: string) => number | null | undefined;

const SAFE = /^[\d\s.+\-*/()eE]+$/;

export function formulaRefs(formula: string): string[] {
  return [...formula.matchAll(/\{([^}]+)\}/g)].map((m) => m[1].trim());
}

/** True when the formula is machine-recomputable (only {refs}, numbers and + - * / ( )). */
export function isComputable(formula: string): boolean {
  const stripped = formula.replace(/\{[^}]+\}/g, '1');
  return formulaRefs(formula).length > 0 && SAFE.test(stripped);
}

export function evaluateFormula(formula: string, lookup: Lookup): number | null {
  if (!isComputable(formula)) return null;
  let missing = false;
  const expr = formula.replace(/\{([^}]+)\}/g, (_, id: string) => {
    const v = lookup(id.trim());
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      missing = true;
      return '0';
    }
    return `(${v})`;
  });
  if (missing || !SAFE.test(expr)) return null;
  // eslint-disable-next-line no-new-func
  const out = Function(`"use strict"; return (${expr});`)() as unknown;
  return typeof out === 'number' && Number.isFinite(out) ? out : null;
}
