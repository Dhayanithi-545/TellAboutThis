<script lang="ts">
  import { onMount } from 'svelte';
  import { LABEL_TEXT } from '../lib/labels';
  import { fmtPct } from '../lib/format';

  interface Seg { stage: string; name: string; mid: number | null; low: number | null; high: number | null; label: string }
  interface Step { highlight: string | null; kicker: string; title: string; html: string }
  let { segs, steps, hue = '#c2361b' }: { segs: Seg[]; steps: Step[]; hue?: string } = $props();

  let active = $state(0);
  let els: HTMLElement[] = $state([]);
  onMount(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) active = Number((e.target as HTMLElement).dataset.idx); }, { rootMargin: '-50% 0px -50% 0px' });
    els.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  });
  const hl = $derived(steps[active]?.highlight ?? null);
  const known = $derived(segs.filter((s) => s.mid != null));
  const cur = $derived(segs.find((s) => s.stage === hl));
</script>

<div class="story" style={`--hue:${hue}`}>
  <div class="graphic" aria-hidden="true">
    <div class="g-inner">
      <p class="eyebrow">₹100 of the price</p>
      <div class="stack">
        {#each known as s}
          <div class={`seg seg-${s.label}`} class:hl={s.stage === hl} class:dim={hl && s.stage !== hl} style={`flex:${s.mid} 1 0`}>
            <span class="nm">{s.name}</span><span class="v mono">₹{s.mid?.toFixed(1)}</span>
          </div>
        {/each}
        {#if known.reduce((a, s) => a + (s.mid ?? 0), 0) < 99}
          <div class="seg seg-gap" class:dim={!!hl} style={`flex:${100 - known.reduce((a, s) => a + (s.mid ?? 0), 0)} 1 0`}><span class="nm">Not attributed</span></div>
        {/if}
      </div>
      <p class="g-cap mono">{cur ? `${cur.name}: ${fmtPct(cur.low, cur.high)} · ${LABEL_TEXT[cur.label as keyof typeof LABEL_TEXT].short}` : 'Scroll to follow the money'}</p>
    </div>
  </div>
  <ol class="steps">
    {#each steps as s, i}
      <li class="step" class:active={i === active} data-idx={i} bind:this={els[i]}>
        <p class="eyebrow">{s.kicker}</p>
        <h2>{s.title}</h2>
        <p class="body">{@html s.html}</p>
      </li>
    {/each}
  </ol>
</div>

<style>
  .story { display: grid; gap: 2rem; }
  .story > * { min-width: 0; }
  @media (min-width: 900px) { .story { grid-template-columns: 1fr 1fr; gap: 4rem; } }
  .graphic { position: sticky; top: 64px; z-index: 2; background: var(--paper); padding-block: .6rem; }
  @media (min-width: 900px) { .graphic { top: 0; height: 100vh; display: grid; align-items: center; background: transparent; } }
  .g-inner { width: 100%; }
  .stack { display: flex; height: 120px; gap: 2px; border: 1px solid var(--ink); padding: 2px; background: var(--card); overflow: hidden; }
  @media (min-width: 900px) { .stack { flex-direction: column; height: 62vh; } }
  .seg { display: flex; justify-content: space-between; align-items: center; gap: .4rem; padding: .2rem .5rem; overflow: hidden; font-size: .78rem; transition: opacity .5s, transform .6s var(--ease), box-shadow .4s; min-width: 0; min-height: 0; }
  @media (max-width: 899px) { .seg { flex-direction: column; justify-content: center; writing-mode: vertical-rl; transform: rotate(180deg); font-size: .66rem; } .seg.hl { transform: rotate(180deg) scale(1.04); } }
  .seg-verified { background: var(--ink); color: var(--paper); }
  .seg-calculated { box-shadow: inset 0 0 0 2px var(--indigo); }
  .seg-illustrative { background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--hue) 28%, var(--card)) 0 3px, var(--card) 3px 7px); border: 1px solid color-mix(in srgb, var(--hue) 60%, transparent); }
  .seg-gap { border: 1.5px dashed var(--ink-3); color: var(--ink-3); }
  .seg.dim { opacity: .28; }
  .seg.hl { box-shadow: 0 0 0 3px var(--hue); }
  @media (min-width: 900px) { .seg.hl { transform: translateX(10px); } }
  .nm { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .g-cap { font-size: .72rem; margin-top: .6rem; color: var(--ink-2); }
  .steps { list-style: none; margin: 0; padding: 0 0 30vh; display: grid; gap: 45vh; }
  .step { min-width: 0; overflow-wrap: anywhere; padding: 1.4rem; background: var(--card); border: 1px solid var(--rule); box-shadow: var(--shadow); transition: opacity .5s; }
  :global(.js) .step:not(.active) { opacity: .45; }
  .step h2 { font-size: var(--step-2); }
  .body { font-size: 1.08rem; }
  .body :global(.fig) { font-family: var(--f-mono); font-weight: 500; background: color-mix(in srgb, var(--hue) 14%, transparent); padding: 0 .2em; white-space: normal; overflow-wrap: anywhere; }
  .body :global(.fig small) { font-size: .62rem; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-3); margin-left: .2em; }
  :global(html:not(.js)) .graphic { position: static; }
</style>
