<script lang="ts">
  import { onMount } from 'svelte';
  import { LABEL_TEXT } from '../lib/labels';
  import { LAYER_TEXT } from '../lib/engine';
  import { fmtPct } from '../lib/format';

  interface Row { stage: string; name: string; low: number | null; high: number | null; mid: number | null; label: string; layer: string }
  interface Item { id: string; name: string; kind: 'dossier' | 'group'; rows: Row[]; summary: string; href: string }
  let { items, defaultA, defaultB }: { items: Item[]; defaultA: string; defaultB: string } = $props();

  let a = $state(defaultA);
  let b = $state(defaultB);
  onMount(() => {
    const p = new URLSearchParams(location.search);
    const ids = new Set(items.map((i) => i.id));
    const pa = p.get('a'), pb = p.get('b');
    if (pa && ids.has(pa)) a = pa;
    if (pb && ids.has(pb)) b = pb;
    if (pa && !pb && a === b) b = items.find((i) => i.id !== a)?.id ?? b;
  });
  $effect(() => { try { history.replaceState(null, '', `?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`); } catch { /* ignore */ } });

  const A = $derived(items.find((i) => i.id === a)!);
  const B = $derived(items.find((i) => i.id === b)!);
  const stages = $derived(A.rows.map((r) => r.stage));
  const lbl = (l: string) => LABEL_TEXT[l as keyof typeof LABEL_TEXT];
</script>

<div class="cmp">
  <div class="pickers">
    {#each [['a', 'First'], ['b', 'Second']] as [k, t]}
      <label>
        <span class="small muted">{t}</span>
        <select value={k === 'a' ? a : b} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (k === 'a') a = v; else b = v; }} data-testid={`compare-${k}`}>
          <optgroup label="Curated dossiers">{#each items.filter((i) => i.kind === 'dossier') as i}<option value={i.id}>{i.name}</option>{/each}</optgroup>
          <optgroup label="Product groups (industry average)">{#each items.filter((i) => i.kind === 'group') as i}<option value={i.id}>{i.name}</option>{/each}</optgroup>
        </select>
      </label>
    {/each}
  </div>

  <div class="bars" aria-hidden="true">
    {#each [A, B] as it}
      <div class="bar-wrap">
        <p class="bar-name"><a href={it.href}>{it.name}</a> <span class="small muted">· {it.kind === 'dossier' ? 'curated dossier' : 'industry average'}</span></p>
        <div class="hbar">
          {#each it.rows.filter((r) => r.mid != null) as r}
            <span class={`hs hs-${r.label}`} style={`width:${r.mid}%`} title={`${r.name} ${fmtPct(r.low, r.high)}`}><span>{(r.mid ?? 0) >= 7 ? r.name : ''}</span></span>
          {/each}
        </div>
      </div>
    {/each}
    <div class="scale mono"><span>0%</span><span>50%</span><span>100% of the price</span></div>
  </div>

  <div class="table-wrap">
    <table data-testid="compare-table">
      <caption class="sr-only">Stage shares of {A.name} and {B.name}</caption>
      <thead><tr><th scope="col">Stage</th><th scope="col" class="num">{A.name}</th><th scope="col" class="num">{B.name}</th></tr></thead>
      <tbody>
        {#each stages as s}
          {@const ra = A.rows.find((r) => r.stage === s)!}
          {@const rb = B.rows.find((r) => r.stage === s)}
          <tr>
            <th scope="row">{ra.name}</th>
            <td class="num"><span class="num">{ra.mid == null ? 'n/a' : fmtPct(ra.low, ra.high)}</span><br /><span class={`lbl lbl-${ra.label}`}>{lbl(ra.label).short}</span> <span class="small muted">{LAYER_TEXT[ra.layer as keyof typeof LAYER_TEXT].short}</span></td>
            <td class="num">{#if rb}<span class="num">{rb.mid == null ? 'n/a' : fmtPct(rb.low, rb.high)}</span><br /><span class={`lbl lbl-${rb.label}`}>{lbl(rb.label).short}</span> <span class="small muted">{LAYER_TEXT[rb.layer as keyof typeof LAYER_TEXT].short}</span>{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">Both bars use the same 0–100% scale. A dossier and an industry average are different kinds of evidence; the labels say which is which. {A.summary ? `${A.name}: ${A.summary}.` : ''} {B.summary ? `${B.name}: ${B.summary}.` : ''}</p>
</div>

<style>
  .pickers { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr)); margin-bottom: 2rem; }
  .cmp { min-width: 0; max-width: 100%; }
  .pickers label { display: grid; gap: .3rem; min-width: 0; }
  select { padding: .6rem; border: 2px solid var(--ink); background: var(--card); font-size: 1rem; width: 100%; min-width: 0; }
  .bars { display: grid; gap: 1.4rem; margin-bottom: 2rem; }
  .bar-name { margin: 0 0 .4rem; font-family: var(--f-display); font-size: 1.3rem; }
  .hbar { display: flex; height: 54px; border: 1px solid var(--ink); background: repeating-linear-gradient(90deg, var(--paper-2) 0 3px, transparent 3px 6px); }
  .hs { display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: .7rem; font-weight: 600; border-right: 1px solid var(--ink); transition: width .8s var(--ease); white-space: nowrap; }
  .hs span { overflow: hidden; text-overflow: ellipsis; padding: 0 .3rem; }
  .hs-verified { background: var(--ink); color: var(--paper); }
  .hs-calculated { background: color-mix(in srgb, var(--indigo) 12%, var(--card)); box-shadow: inset 0 0 0 2px var(--indigo); }
  .hs-illustrative { background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--accent) 30%, var(--card)) 0 3px, var(--card) 3px 7px); }
  .scale { display: flex; justify-content: space-between; font-size: .66rem; color: var(--ink-3); }
  td .lbl { margin-top: .2rem; }
</style>
