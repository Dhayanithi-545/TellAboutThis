import { describe, it, expect } from 'vitest';
import { parseLedger, PRICE_STAGES } from '../../src/lib/schema';
import { buildBreakdown, gstFromRecords, recompute, lookupFor } from '../../src/lib/engine';
import { evaluateFormula, isComputable, formulaRefs } from '../../src/lib/formula';
import { recordProfile, rescaleShares, type RecordProfile } from '../../src/lib/industry';
import { OBJECTS } from '../../src/content/catalog';
import type { FigureRecord } from '../../src/lib/types';
import { readJsonDir, readJson } from './helpers';

const ledgers = Object.fromEntries(Object.entries(readJsonDir('data/ledger')).map(([f, j]) => [f.replace('.json', ''), parseLedger(j, f) as FigureRecord[]]));
const industries = Object.values(readJsonDir('data/industry')).filter((j) => Array.isArray((j as RecordProfile).records)) as RecordProfile[];
const gstRows = readJson('data/tax/gst.json') as { gst_rate: number; groups?: string[] }[];

describe('formulas', () => {
  it('parses and evaluates safely', () => {
    expect(formulaRefs('{a} * {b-c}')).toEqual(['a', 'b-c']);
    expect(isComputable('{a} * 2')).toBe(true);
    expect(isComputable('Sum of components (TD Cowen)')).toBe(false);
    expect(isComputable('{a}; alert(1)')).toBe(false);
    expect(evaluateFormula('{a} / (100 + {a}) * 100', (id) => (id === 'a' ? 5 : null))).toBeCloseTo(4.7619, 3);
    expect(evaluateFormula('{missing} * 2', () => null)).toBeNull();
  });

  it('the fixture tax share recomputes from its input', () => {
    const recs = parseLedger(readJson('tests/fixtures/good-ledger.json'), 'good') as FigureRecord[];
    const [r] = recompute(recs);
    expect(r.computed).toBeCloseTo(4.7619, 3);
    expect(Math.abs((r.computed as number) - (r.stated as number))).toBeLessThan(0.01);
  });

  it('every computable calculated ledger figure matches its inputs (±3% or ±0.05)', () => {
    let checked = 0;
    for (const [slug, recs] of Object.entries(ledgers)) {
      for (const r of recompute(recs)) {
        if (r.computed == null || r.stated == null) continue;
        checked++;
        const tol = Math.max(0.05, Math.abs(r.computed) * 0.03);
        expect(Math.abs(r.computed - r.stated), `${slug}/${r.id}: stated ${r.stated}, computed ${r.computed}`).toBeLessThanOrEqual(tol);
      }
    }
    expect(checked).toBeGreaterThanOrEqual(10);
  });
});

describe('breakdowns', () => {
  it('every dossier object has a ledger and renders all standard stages', () => {
    for (const o of OBJECTS) {
      const recs = ledgers[o.slug];
      expect(recs, `ledger for ${o.slug}`).toBeDefined();
      const bd = buildBreakdown({ dossier: recs, gst: gstFromRecords(recs) });
      expect(bd.rows.map((r) => r.stage)).toEqual([...PRICE_STAGES]);
      for (const row of bd.rows) {
        if (row.label === 'unavailable') expect(row.mid).toBeNull();
        else expect(row.mid, `${o.slug}/${row.stage}`).not.toBeNull();
      }
      expect(bd.summary.length).toBeGreaterThan(0);
    }
  });

  it('a dossier stage beats the industry average; gaps without a dossier model use the industry layer', () => {
    const lk = industries.find((p) => p.id === 'chocolate-confectionery')!;
    const ind = recordProfile(lk, 5);
    const choc = buildBreakdown({ dossier: ledgers['chocolate-bar'], industry: ind });
    expect(choc.rows.find((r) => r.stage === 'manufacturing')!.layer).toBe('dossier');
    const anyProduct = buildBreakdown({ industry: ind, gst: { rate: 5, label: 'verified' } });
    expect(anyProduct.rows.find((r) => r.stage === 'raw-materials')!.layer).toBe('industry');
    const tax = anyProduct.rows.find((r) => r.stage === 'taxes')!;
    expect(tax.layer).toBe('tax');
    expect(tax.mid).toBeCloseTo(4.762, 2);
    expect(tax.label).toBe('calculated');
  });

  it('industry shares re-scale to the actual GST rate and still sum to ~100%', () => {
    const p = industries.find((x) => x.id === 'chocolate-confectionery')!;
    const sumMid = (recs: FigureRecord[]) => recs.filter((r) => r.metric === 'share_of_retail_price').reduce((a, r) => a + (lookupFor(recs)(r.id) ?? 0), 0);
    const base = sumMid(p.records);
    const at18 = rescaleShares(p.records, 18);
    expect(at18.find((r) => r.stage === 'taxes' && r.metric === 'share_of_retail_price')!.value).toBeCloseTo(15.3, 1);
    expect(Math.abs(sumMid(at18) - base)).toBeLessThan(0.6);
  });

  it('most industry groups map to a GST row', () => {
    const mapped = industries.filter((p) => gstRows.some((t) => t.groups?.includes(p.id))).length;
    expect(mapped / industries.length).toBeGreaterThan(0.6);
  });
});
