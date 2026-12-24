/**
 * Query resolution without AI: curated dossiers first (synonyms), then industry
 * groups (keywords/aliases), then archetype keyword lists. MiniSearch gives
 * fuzzy/prefix matching on top of exact phrase matches.
 */
import MiniSearch from 'minisearch';

export interface IndexDoc { id: string; kind: 'dossier' | 'group' | 'archetype'; name: string; terms: string[]; target: string }
export interface Resolution {
  kind: 'dossier' | 'group' | 'archetype' | 'none';
  target: string | null; // slug, group id or archetype key
  name: string | null;
  via: 'exact' | 'fuzzy' | 'none';
  alternatives: IndexDoc[];
}

export const ARCHETYPE_DEFAULT_GROUP: Record<string, string> = {
  'packaged-food': 'snacks-namkeen',
  'beverage-commodity': 'soft-drinks',
  'apparel-footwear': 'shirts-trousers-jeans',
  'consumer-electronics': 'televisions',
  vehicle: 'cars',
  'household-durable': 'kitchen-electric-appliances',
};

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9₹ ]+/g, ' ').replace(/\s+/g, ' ').trim();

const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'and', 'my', 'new', 'one', 'price', 'cost', 'how', 'much', 'is', 'in', 'india', 'buy', 'best']);
const tokens = (s: string) => norm(s).split(' ').filter((t) => t && !STOP.has(t) && !/^\d+(g|kg|ml|l|gb|tb)?$/.test(t));

export function buildIndex(docs: IndexDoc[]): MiniSearch<IndexDoc> {
  const ms = new MiniSearch<IndexDoc>({
    fields: ['name', 'text'],
    storeFields: ['id', 'kind', 'name', 'target', 'terms'],
    extractField: (d, f) => (f === 'text' ? d.terms.join(' ') : (d as unknown as Record<string, string>)[f]),
    searchOptions: { boost: { name: 2 }, prefix: true, fuzzy: 0.2 },
  });
  ms.addAll(docs);
  return ms;
}

const KIND_RANK = { dossier: 0, group: 1, archetype: 2 } as const;

export function resolveQuery(q: string, docs: IndexDoc[], ms?: MiniSearch<IndexDoc>): Resolution {
  const nq = norm(q);
  const none: Resolution = { kind: 'none', target: null, name: null, via: 'none', alternatives: [] };
  if (!nq) return none;
  const qt = tokens(q);
  // 1) exact phrase: a term that appears as a whole phrase in the query (longest wins)
  let best: { d: IndexDoc; len: number } | null = null;
  for (const d of docs) {
    for (const t of d.terms) {
      const nt = norm(t);
      if (!nt) continue;
      const hit = nq === nt || ` ${nq} `.includes(` ${nt} `) || (nt.length > 3 && qt.some((w) => w === nt || w === nt + 's' || w + 's' === nt));
      if (!hit) continue;
      const len = nt.replace(/s$/, '').length; // plural-insensitive, so ties go to the curated dossier
      if (!best || len > best.len || (len === best.len && KIND_RANK[d.kind] < KIND_RANK[best.d.kind])) best = { d, len };
    }
  }
  const index = ms ?? buildIndex(docs);
  const fuzzy = qt.length ? (index.search(qt.join(' '), { combineWith: 'OR' }) as unknown as (IndexDoc & { score: number })[]) : [];
  const alternatives = fuzzy.slice(0, 6).map((r) => docs.find((d) => d.id === r.id)!).filter(Boolean);
  if (best) return { kind: best.d.kind, target: best.d.target, name: best.d.name, via: 'exact', alternatives };
  if (fuzzy.length && fuzzy[0].score > 2) {
    const d = docs.find((x) => x.id === fuzzy[0].id)!;
    return { kind: d.kind, target: d.target, name: d.name, via: 'fuzzy', alternatives };
  }
  return { ...none, alternatives };
}

/** Group id for an archetype resolution, else the target itself. */
export function groupFor(r: Resolution, groupIds: string[]): string | null {
  if (r.kind === 'group') return r.target;
  if (r.kind === 'archetype' && r.target) {
    const g = ARCHETYPE_DEFAULT_GROUP[r.target];
    return g && groupIds.includes(g) ? g : null;
  }
  return null;
}
