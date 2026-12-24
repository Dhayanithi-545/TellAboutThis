<script lang="ts">
  import { onMount } from 'svelte';
  import { fmtPct } from '../lib/format';
  import { LABEL_TEXT } from '../lib/labels';

  interface Step { stage: string; title: string; where: string; text: string }
  interface Share { low: number | null; high: number | null; label: string }
  let { steps, shares, hue = '#c2361b' }: { steps: Step[]; shares: Record<string, Share>; hue?: string } = $props();

  let active = $state(0);
  let els: HTMLElement[] = $state([]);

  onMount(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) active = Number((e.target as HTMLElement).dataset.idx);
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );
    els.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  });

  const mid = (s?: Share) => (s && s.low != null && s.high != null ? (s.low + s.high) / 2 : null);
  // cumulative share of the final price reached after each step
  const cumulative = $derived.by(() => {
    let x = 0;
    return steps.map((s) => {
      const m = mid(shares[s.stage]);
      if (m != null) x += m;
      return x;
    });
  });
  const H = $derived(Math.max(320, steps.length * 72));
  const y = (i: number) => 30 + (i * (H - 60)) / Math.max(1, steps.length - 1);
</script>

<div class="journey wrap" style={`--hue:${hue}`}>
  <div class="route" aria-hidden="true">
    <div class="route-inner">
      <svg viewBox={`0 0 120 ${H}`} preserveAspectRatio="xMidYMid meet">
        <path class="line-bg" d={`M60 ${y(0)} ${steps.map((_, i) => `L ${60 + (i % 2 ? 22 : -22)} ${y(i) + (H - 60) / Math.max(1, steps.length - 1) / 2}`).slice(0, -1).join(' ')} L60 ${y(steps.length - 1)}`} />
        <path class="line-fg" pathLength="1" style={`stroke-dashoffset:${1 - active / Math.max(1, steps.length - 1)}`}
          d={`M60 ${y(0)} ${steps.map((_, i) => `L ${60 + (i % 2 ? 22 : -22)} ${y(i) + (H - 60) / Math.max(1, steps.length - 1) / 2}`).slice(0, -1).join(' ')} L60 ${y(steps.length - 1)}`} />
        {#each steps as s, i}
          <g class="node" class:on={i <= active} class:cur={i === active} transform={`translate(60 ${y(i)})`}>
            <circle r={i === active ? 9 : 6} />
            <text x="16" y="4">{i + 1}</text>
          </g>
        {/each}
      </svg>
      <div class="meter">
        <span class="meter-fill" style={`height:${Math.min(100, cumulative[active] ?? 0)}%`}></span>
      </div>
      <p class="meter-cap mono">{Math.round(cumulative[active] ?? 0)}% of the price attributed so far</p>
    </div>
  </div>

  <ol class="steps">
    {#each steps as s, i}
      {@const sh = shares[s.stage]}
      <li class="step" class:active={i === active} data-idx={i} bind:this={els[i]}>
        <p class="eyebrow">Stop {i + 1} · {s.where}</p>
        <h3>{s.title}</h3>
        <p>{s.text}</p>
        <div class="va">
          {#if sh && sh.low != null}
            <span class="va-num num">{fmtPct(sh.low, sh.high)}</span>
            <span class="small">of the final price is earned at this stage</span>
            <span class={`lbl lbl-${sh.label}`}>{LABEL_TEXT[sh.label as keyof typeof LABEL_TEXT]?.short}</span>
          {:else}
            <span class="va-num num muted">?</span>
            <span class="small muted">Value added here is not published separately</span>
            <span class="lbl lbl-unavailable">Unavailable</span>
          {/if}
        </div>
      </li>
    {/each}
  </ol>
</div>

<style>
  .journey { display: grid; gap: 1rem; position: relative; }
  @media (min-width: 860px) { .journey { grid-template-columns: 260px 1fr; gap: 3rem; } }
  .route { display: none; }
  @media (min-width: 860px) { .route { display: block; } .route-inner { position: sticky; top: 90px; display: grid; grid-template-columns: 1fr 14px; gap: 1rem; align-items: start; } }
  svg { width: 100%; max-height: 70vh; overflow: visible; }
  .line-bg { fill: none; stroke: var(--rule); stroke-width: 2; stroke-dasharray: 4 4; }
  .line-fg { fill: none; stroke: var(--hue); stroke-width: 3; stroke-dasharray: 1; transition: stroke-dashoffset .9s var(--ease); }
  :global(html:not(.js)) .line-fg { stroke-dashoffset: 0 !important; }
  .node circle { fill: var(--paper); stroke: var(--ink-3); stroke-width: 2; transition: r .4s var(--ease), fill .4s; }
  .node.on circle { stroke: var(--hue); fill: var(--hue); }
  .node.cur circle { fill: var(--paper); stroke-width: 3; }
  .node text { font: 500 11px var(--f-mono); fill: var(--ink-3); }
  .meter { height: 60vh; max-height: 420px; border: 1px solid var(--ink); position: relative; background: var(--paper); }
  .meter-fill { position: absolute; left: 0; right: 0; bottom: 0; background: var(--hue); transition: height .9s var(--ease); }
  .meter-cap { grid-column: 1 / -1; font-size: .66rem; letter-spacing: .06em; color: var(--ink-3); text-transform: uppercase; margin: 0; }
  .steps { list-style: none; margin: 0; padding: 0; display: grid; gap: clamp(1.5rem, 12vh, 7rem); padding-block: 2rem 8vh; }
  .step { background: var(--card); border: 1px solid var(--rule); border-left: 4px solid var(--rule); padding: 1.3rem 1.4rem; box-shadow: var(--shadow); transition: border-color .4s, transform .6s var(--ease), opacity .6s; max-width: 640px; }
  :global(.js) .step:not(.active) { opacity: .55; }
  .step.active { border-left-color: var(--hue); transform: translateX(6px); }
  .step h3 { font-size: var(--step-2); }
  .step p:not(.eyebrow) { margin-bottom: .8rem; }
  .va { display: flex; flex-wrap: wrap; gap: .4rem .7rem; align-items: center; border-top: 1px dashed var(--rule); padding-top: .8rem; }
  .va-num { font-size: 1.6rem; font-family: var(--f-display); }
  @media (prefers-reduced-motion: reduce) { .step.active { transform: none; } }
</style>
