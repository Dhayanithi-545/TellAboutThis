import { describe, it, expect } from 'vitest';
import { resolveQuery, buildIndex, groupFor } from '../../src/lib/resolve';
import { searchDocs } from '../../src/lib/searchDocs';
import { OBJECTS } from '../../src/content/catalog';
import { readJsonDir } from './helpers';

const groups = Object.values(readJsonDir('data/industry'))
  .filter((j) => Array.isArray((j as { records?: unknown }).records)) as { id: string; name: string; keywords?: string[] }[];
const docs = searchDocs(groups);
const ms = buildIndex(docs);
const ids = groups.map((g) => g.id);

describe('search', () => {
  it('finds every dossier by at least 3 synonyms', () => {
    for (const o of OBJECTS) {
      const hits = o.synonyms.filter((s) => {
        const r = resolveQuery(s, docs, ms);
        return r.kind === 'dossier' && r.target === o.slug;
      });
      expect(hits.length, `${o.slug}: ${hits.join(', ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('handles spacing, case and plural variants', () => {
    expect(resolveQuery('T Shirt', docs, ms).target).toBe('cotton-tshirt');
    expect(resolveQuery('  CHOCOLATES ', docs, ms).target).toBe('chocolate-bar');
    expect(resolveQuery('a new mobile phone', docs, ms).target).toBe('smartphone');
  });

  it('maps products we do not curate to a product group', () => {
    const chair = resolveQuery('wooden chair', docs, ms);
    expect(groupFor(chair, ids)).toBeTruthy();
    const tank = resolveQuery('water tank 1000 litre', docs, ms);
    expect(groupFor(tank, ids)).toBe('water-tanks');
  });

  it('unknown but categorisable queries land on a group via the archetype map', () => {
    const r = resolveQuery('bluetooth speaker', docs, ms);
    expect(['group', 'archetype']).toContain(r.kind);
    expect(groupFor(r, ids)).toBeTruthy();
  });

  it('nonsense returns none (the UI then shows the category picker and request form)', () => {
    expect(resolveQuery('qzxv wplk', docs, ms).kind).toBe('none');
    expect(resolveQuery('', docs, ms).kind).toBe('none');
  });
});

describe('category keyword map (data/industry/categories.json)', () => {
  const cases: [string, string][] = [
    ['borewell motor', 'pumps-motors'],
    ['sintex tank', 'water-tanks'],
    ['dairy milk silk', 'chocolate-confectionery'],
    ['brick', 'bricks-blocks'],
    ['mixie', 'mixer-grinders'],
  ];
  for (const [q, g] of cases) {
    it(`${q} → ${g}`, () => {
      expect(groupFor(resolveQuery(q, docs, ms), ids)).toBe(g);
    });
  }
  it('tesla model 3 goes to the electric-car dossier', () => {
    const r = resolveQuery('tesla model 3', docs, ms);
    expect(r.kind === 'dossier' ? r.target : groupFor(r, ids)).toMatch(/electric-car/);
  });
});
