import type { IndexDoc } from './resolve';
import { OBJECTS, ARCHETYPES } from '../content/catalog';

interface GroupLike { id: string; name: string; keywords?: string[]; aliases?: string[] }

export function searchDocs(groups: GroupLike[]): IndexDoc[] {
  return [
    ...OBJECTS.map((o) => ({ id: `d:${o.slug}`, kind: 'dossier' as const, name: o.name, terms: [o.name, ...o.synonyms], target: o.slug })),
    ...groups.map((g) => ({ id: `g:${g.id}`, kind: 'group' as const, name: g.name, terms: [...new Set([...(g.keywords ?? []), ...(g.aliases ?? [])])], target: g.id })),
    ...ARCHETYPES.map((a) => ({ id: `a:${a.key}`, kind: 'archetype' as const, name: a.name, terms: a.synonyms, target: a.key })),
  ];
}
