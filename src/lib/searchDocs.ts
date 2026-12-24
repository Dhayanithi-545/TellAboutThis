import type { IndexDoc } from './resolve';
import { OBJECTS, ARCHETYPES } from '../content/catalog';
import categories from '../../data/industry/categories.json';

interface GroupLike { id: string; name: string; keywords?: string[]; aliases?: string[] }

/** keyword → first listed group, from data/industry/categories.json (2,600+ terms incl. Hinglish and brands). */
export function categoryKeywords(): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const [kw, groups] of Object.entries((categories as { keywords?: Record<string, string[]> }).keywords ?? {})) {
    const g = groups[0];
    if (!g) continue;
    if (!m.has(g)) m.set(g, []);
    m.get(g)!.push(kw);
  }
  return m;
}

export function searchDocs(groups: GroupLike[]): IndexDoc[] {
  const extra = categoryKeywords();
  return [
    ...OBJECTS.map((o) => ({ id: `d:${o.slug}`, kind: 'dossier' as const, name: o.name, terms: [o.name, ...o.synonyms], target: o.slug })),
    ...groups.map((g) => ({ id: `g:${g.id}`, kind: 'group' as const, name: g.name, terms: [...new Set([g.name, ...(g.keywords ?? []), ...(g.aliases ?? []), ...(extra.get(g.id) ?? [])])], target: g.id })),
    ...ARCHETYPES.map((a) => ({ id: `a:${a.key}`, kind: 'archetype' as const, name: a.name, terms: a.synonyms, target: a.key })),
  ];
}
