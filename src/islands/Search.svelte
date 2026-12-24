<script lang="ts">
  import { resolveQuery, buildIndex, type IndexDoc } from '../lib/resolve';

  let { docs, base, placeholder = 'Search any product: chocolate, phone, T-shirt, chair…' }: { docs: IndexDoc[]; base: string; placeholder?: string } = $props();

  let q = $state('');
  let activeIdx = $state(-1);
  const ms = buildIndex(docs);
  const res = $derived(q.trim().length >= 2 ? resolveQuery(q, docs, ms) : null);
  const suggestions = $derived.by(() => {
    if (!res) return [] as IndexDoc[];
    const top = res.target ? docs.filter((d) => d.target === res.target && d.kind === res.kind) : [];
    const seen = new Set<string>();
    return [...top, ...res.alternatives].filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true))).slice(0, 6);
  });
  const hrefFor = (d: IndexDoc) => (d.kind === 'dossier' ? `${base}objects/${d.target}/` : d.kind === 'group' ? `${base}explore/?q=${encodeURIComponent(q.trim() || d.name)}` : `${base}explore/?q=${encodeURIComponent(q.trim() || d.name)}`);
  const kindText = { dossier: 'Curated dossier', group: 'Product group', archetype: 'Category' } as const;

  function submit(e: SubmitEvent) {
    e.preventDefault();
    const term = q.trim().slice(0, 120);
    if (!term) return;
    if (activeIdx >= 0 && suggestions[activeIdx]) { location.href = hrefFor(suggestions[activeIdx]); return; }
    if (res?.kind === 'dossier' && res.via === 'exact') { location.href = `${base}objects/${res.target}/`; return; }
    location.href = `${base}explore/?q=${encodeURIComponent(term)}`;
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { activeIdx = Math.min(suggestions.length - 1, activeIdx + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { activeIdx = Math.max(-1, activeIdx - 1); e.preventDefault(); }
    else if (e.key === 'Escape') { q = ''; }
  }
</script>

<form class="search" action={`${base}explore/`} method="get" role="search" onsubmit={submit}>
  <label for="site-q" class="sr-only">Search any product</label>
  <div class="box">
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
    <input id="site-q" name="q" type="search" bind:value={q} oninput={() => (activeIdx = -1)} onkeydown={key} {placeholder} autocomplete="off" maxlength="120"
      role="combobox" aria-expanded={suggestions.length > 0} aria-controls="site-q-list" aria-autocomplete="list" data-testid="search-input" />
    <button type="submit" class="go">Explore</button>
  </div>
  {#if suggestions.length}
    <ul id="site-q-list" class="sugg" role="listbox">
      {#each suggestions as s, i}
        <li role="option" aria-selected={i === activeIdx}>
          <a href={hrefFor(s)} class:act={i === activeIdx}><span>{s.name}</span><span class="kind">{kindText[s.kind]}</span></a>
        </li>
      {/each}
    </ul>
  {/if}
</form>

<style>
  .search { position: relative; width: 100%; }
  .box { display: flex; align-items: center; gap: .6rem; background: var(--card); border: 2px solid var(--ink); border-radius: var(--radius); padding: .35rem .35rem .35rem .9rem; box-shadow: 6px 6px 0 var(--ink); transition: box-shadow .25s var(--ease), transform .25s var(--ease); }
  .box:focus-within { box-shadow: 3px 3px 0 var(--accent); transform: translate(2px, 2px); border-color: var(--accent); }
  input { flex: 1; min-width: 0; border: 0; background: transparent; font: 400 clamp(1rem, .9rem + .6vw, 1.3rem) var(--f-display); padding: .55rem 0; }
  input:focus { outline: none; }
  .go { border: 0; background: var(--ink); color: var(--paper); font: 600 .85rem var(--f-text); padding: .75rem 1.1rem; border-radius: 2px; cursor: pointer; }
  .go:hover { background: var(--accent-ink); }
  .sugg { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 10px); list-style: none; margin: 0; padding: .3rem; background: var(--card); border: 1px solid var(--ink); box-shadow: var(--shadow); }
  .sugg a { display: flex; justify-content: space-between; gap: 1rem; padding: .6rem .7rem; text-decoration: none; }
  .sugg a:hover, .sugg a.act { background: var(--paper-2); }
  .kind { font: 500 .66rem var(--f-mono); text-transform: uppercase; letter-spacing: .08em; color: var(--ink-3); align-self: center; white-space: nowrap; }
</style>
