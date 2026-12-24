import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { parseLedger } from '../../src/lib/schema';
import { validateLedgerFiles, validateSnapshot } from '../../src/lib/validate';
import { ROOT, readJsonDir, readJson } from './helpers';

describe('dataset schema', () => {
  it('accepts every committed ledger', () => {
    const files = readJsonDir('data/ledger');
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(8);
    const { count, errors } = validateLedgerFiles(files);
    expect(errors).toEqual([]);
    expect(count).toBeGreaterThan(200);
  });

  it('accepts every industry profile record set', () => {
    const files = readJsonDir('data/industry');
    let n = 0;
    for (const [f, j] of Object.entries(files)) {
      const o = j as { id?: string; records?: unknown[] };
      if (!o.id || !Array.isArray(o.records)) continue;
      expect(() => parseLedger(o.records, f)).not.toThrow();
      n++;
    }
    expect(n).toBeGreaterThan(100);
  });

  it('accepts the good fixture', () => {
    expect(parseLedger(readJson('tests/fixtures/good-ledger.json'), 'good').length).toBe(3);
  });

  it('rejects the bad fixture with a reason for each problem', () => {
    let msg = '';
    try {
      parseLedger(readJson('tests/fixtures/bad-ledger/bad.json'), 'bad.json');
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toMatch(/bad-no-source: source/);
    expect(msg).toMatch(/bad-no-source: a verified figure must record the exact quote/);
    expect(msg).toMatch(/bad-calculated-no-formula: a calculated figure must show its formula/);
    expect(msg).toMatch(/currency/);
    expect(msg).toMatch(/source\.url/);
    expect(msg).toMatch(/ISO date/);
    expect(msg).toMatch(/notes/);
  });

  it('every verified ledger figure has a source URL and a quote', () => {
    const files = readJsonDir('data/ledger');
    for (const [f, j] of Object.entries(files)) {
      for (const r of parseLedger(j, f)) {
        if (r.label !== 'verified') continue;
        expect(r.source?.url, r.id).toMatch(/^https?:\/\//);
        expect(r.quote.trim().length, r.id).toBeGreaterThan(0);
      }
    }
  });

  it('snapshots carry source, licence and date', () => {
    for (const [name, j] of Object.entries(readJsonDir('data/snapshots'))) expect(validateSnapshot(name, j)).toEqual([]);
    expect(validateSnapshot('x.json', { source: 'a' })).toHaveLength(3);
  });

  it('the CLI validator exits 1 on the bad fixture and 0 on the real data', () => {
    const script = path.join(ROOT, 'scripts/validate-data.mjs');
    const bad = spawnSync(process.execPath, [script, path.join(ROOT, 'tests/fixtures/bad-ledger')], { encoding: 'utf8' });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toMatch(/FAILED/);
    const good = spawnSync(process.execPath, [script], { encoding: 'utf8', cwd: ROOT });
    expect(good.status, good.stderr).toBe(0);
  }, 90000);
});
