<script lang="ts">
  import { onMount } from 'svelte';
  import { currency, fx, startLive, convert } from '../lib/live';
  import { CURRENCY_SYMBOL, fmtMoney, fmtMoneyRange, fmtPct } from '../lib/format';
  import { LABEL_TEXT } from '../lib/labels';
  import { LAYER_TEXT, type StageRow } from '../lib/engine';

  interface Anchor { value: number; currency: string; text: string; label: string }
  interface Props {
    rows: StageRow[];
    remainder: { low: number; high: number } | null;
    anchor?: Anchor | null;
    id?: string;
    compact?: boolean;
    title?: string;
    /** When set, the parent owns the price (no input shown here). */
    externalPrice?: number | null;
  }
  let { rows, remainder, anchor = null, id = 'wf', compact = false, title, externalPrice = undefined }: Props = $props();

  let mounted = $state(false);
  let userPrice = $state<number | null>(null);
  let open = $state<string | null>(null);

  onMount(() => {
    startLive();
    requestAnimationFrame(() => (mounted = true));
  });

  const sym = $derived(CURRENCY_SYMBOL[$currency] ?? '');
  const anchorInCur = $derived(anchor ? convert(anchor.value, anchor.currency, $currency, $fx.rates) : null);
  const chosen = $derived(externalPrice !== undefined ? externalPrice : userPrice);
  const basis = $derived(chosen && chosen > 0 ? chosen : 100);
  const basisIsPrice = $derived(!!(chosen && chosen > 0));

  // cumulative layout
  const layout = $derived.by(() => {
    let x = 0;
    const out = rows.map((r) => {
      const start = x;
      const mid = r.mid ?? 0;
      x += mid;
      return { r, start, mid };
    });
    return { items: out, end: x };
  });

  function amount(r: { low: number | null; high: number | null }) {
    if (r.low == null || r.high == null) return '–';
    return fmtMoneyRange((r.low / 100) * basis, (r.high / 100) * basis, $currency);
  }
  const lbl = (l: string) => LABEL_TEXT[l as keyof typeof LABEL_TEXT];
</script>

<figure class="wf" class:mounted class:compact aria-labelledby={`${id}-title`}>
  <figcaption class="wf-head">
    <div>
      <p class="eyebrow">Price breakdown</p>
      <h3 id={`${id}-title`} class="wf-title">
        {#if title}{title}{:else}Where your <span class="num accent">{basisIsPrice ? fmtMoney(basis, $currency) : `${sym}100`}</span> goes{/if}
      </h3>
    </div>
    {#if !compact && externalPrice === undefined}
      <div class="wf-controls no-print">
        <label class="price-input">
          <span class="small muted">Price you paid</span>
          <span class="field"><span aria-hidden="true">{sym}</span>
            <input type="number" inputmode="decimal" min="0" max="100000000" step="any" placeholder="100"
              value={userPrice ?? ''}
              oninput={(e) => { const v = Number((e.target as HTMLInputElement).value); userPrice = Number.isFinite(v) && v > 0 ? Math.min(v, 1e8) : null; }}
              aria-label={`Price you paid in ${$currency}`} /></span>
        </label>
        {#if anchor && anchorInCur && Number.isFinite(anchorInCur)}
          <button type="button" class="chip" onclick={() => (userPrice = Math.round(anchorInCur * 100) / 100)}>
            Use typical price {fmtMoney(anchorInCur, $currency)} <span class="lbl-mini">{lbl(anchor.label).short}</span>
          </button>
        {/if}
      </div>
    {/if}
  </figcaption>

  <div class="axis" aria-hidden="true">
    {#each [0, 25, 50, 75, 100] as t}<span style={`left:${t}%`}>{t}%</span>{/each}
  </div>

  <ol class="rows">
    {#each layout.items as { r, start, mid }, i (r.stage)}
      {@const unknown = r.mid == null}
      <li class="row" style={`--i:${i}`}>
        <div class="row-meta">
          <span class="stage-name">{r.name}</span>
          <span class="badges">
            <span class={`lbl lbl-${r.label}`}><i class={`sw sw-${r.label}`} aria-hidden="true"></i>{lbl(r.label).short}</span>
            <span class={`layer layer-${r.layer}`} title={LAYER_TEXT[r.layer].explain}>{LAYER_TEXT[r.layer].short}</span>
          </span>
        </div>
        <div class="track" role="img" aria-label={`${r.name}: ${unknown ? 'unavailable' : fmtPct(r.low, r.high)} of the price, ${lbl(r.label).name}, ${LAYER_TEXT[r.layer].name}`}>
          {#if unknown}
            <span class="bar bar-unavailable" style={`left:${Math.min(start, 97)}%;`}>?</span>
          {:else}
            {#if r.low != null && r.high != null && r.high - r.low > 0.05}
              <span class="band" style={`left:${start + (r.low - mid)}%; width:${r.high - r.low}%`}></span>
            {/if}
            <span class={`bar bar-${r.label}`} style={`left:${start}%; width:${Math.max(mid, 0.6)}%`}></span>
            <span class="connector" style={`left:${start + mid}%`}></span>
          {/if}
        </div>
        <div class="row-val">
          <span class="num pct">{unknown ? 'n/a' : fmtPct(r.low, r.high)}</span>
          <span class="num amt">{unknown ? '' : amount(r)}</span>
        </div>
        <details class="why" open={open === r.stage} ontoggle={(e) => { if ((e.target as HTMLDetailsElement).open) open = r.stage; }}>
          <summary>{unknown ? 'Why unavailable' : 'Source & method'}</summary>
          <div class="why-body small">
            {#if r.derivation}<p><strong>Method:</strong> <span class="mono">{r.derivation}</span></p>{/if}
            {#if r.figure?.formula}<p><strong>Formula:</strong> <code>{r.figure.formula}</code></p>{/if}
            {#if r.figure?.quote}<p>“{r.figure.quote}”{#if r.figure.locator} <span class="muted">({r.figure.locator})</span>{/if}</p>{/if}
            {#if r.figure?.source}<p><a href={r.figure.source.url} rel="noopener">{r.figure.source.title}</a> · {r.figure.source.publisher}{#if r.figure.source.year} · {r.figure.source.year}{/if}</p>{/if}
            {#if r.note}<p class="muted">{r.note}</p>{:else if r.figure?.notes}<p class="muted">{r.figure.notes}</p>{/if}
            {#if r.figure}<p class="muted mono">Confidence {r.figure.confidence} · checked {r.figure.checked}</p>{/if}
          </div>
        </details>
      </li>
    {/each}
    {#if remainder && remainder.high > 0.5}
      <li class="row remainder">
        <div class="row-meta">
          <span class="stage-name">Not attributed</span>
          <span class="badges"><span class="lbl lbl-calculated"><i class="sw sw-calculated" aria-hidden="true"></i>Calculated</span></span>
        </div>
        <div class="track" role="img" aria-label={`Not attributed: ${fmtPct(remainder.low, remainder.high)} of the price`}>
          <span class="bar bar-remainder" style={`left:${layout.end}%; width:${Math.max(0, 100 - layout.end)}%`}></span>
        </div>
        <div class="row-val"><span class="num pct">{fmtPct(remainder.low, remainder.high)}</span><span class="num amt">{amount(remainder)}</span></div>
        <p class="small muted rem-note">100% minus the stages we could attribute. It hides the stages marked unavailable.</p>
      </li>
    {/if}
  </ol>

  {#if !compact}
    <div class="legend small" aria-label="How to read the bars">
      <span><i class="sw sw-verified"></i>Verified: solid</span>
      <span><i class="sw sw-calculated"></i>Calculated: outline</span>
      <span><i class="sw sw-illustrative"></i>Illustrative: hatched</span>
      <span><i class="sw sw-unavailable"></i>Unavailable: dashed, empty</span>
      <span><i class="sw sw-band"></i>Range (uncertainty)</span>
    </div>
  {/if}
</figure>

<style>
  .wf { margin: 0; }
  .wf-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 1rem 2rem; margin-bottom: 1.4rem; }
  .wf-title { font-size: var(--step-2); margin: 0; }
  .wf-controls { display: flex; flex-wrap: wrap; gap: .6rem; align-items: end; }
  .price-input { display: grid; gap: .2rem; }
  .field { display: inline-flex; align-items: center; gap: .3rem; border-bottom: 2px solid var(--ink); padding: .2rem 0; font-family: var(--f-mono); }
  .field input { border: 0; background: transparent; width: 8.5rem; font-family: var(--f-mono); font-size: 1.05rem; padding: .1rem; }
  .field input:focus { outline: none; }
  .field:focus-within { border-color: var(--accent); }
  .chip { border: 1px solid var(--rule); background: var(--card); border-radius: 99px; padding: .45rem .8rem; font-size: .8rem; cursor: pointer; display: inline-flex; gap: .4rem; align-items: center; }
  .chip:hover { border-color: var(--ink); }
  .lbl-mini { font: 500 .62rem var(--f-mono); text-transform: uppercase; letter-spacing: .08em; color: var(--ink-3); }

  .axis { position: relative; height: 1.1rem; margin-left: var(--meta-w, 0); font: .62rem var(--f-mono); color: var(--ink-3); }
  .axis span { position: absolute; transform: translateX(-50%); }
  .axis span:first-child { transform: none; }
  .axis span:last-child { transform: translateX(-100%); }

  .rows { list-style: none; margin: 0; padding: 0; border-top: 2px solid var(--ink); }
  .row { display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'meta val' 'track track' 'why why'; gap: .35rem .8rem; padding: .8rem 0 .55rem; border-bottom: 1px solid var(--rule); }
  .row-meta { grid-area: meta; display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .6rem; min-width: 0; }
  .stage-name { font-weight: 600; }
  .badges { display: inline-flex; flex-wrap: wrap; gap: .3rem; }
  .row-val { grid-area: val; text-align: right; display: grid; line-height: 1.2; }
  .pct { font-size: 1rem; font-weight: 500; }
  .amt { font-size: .78rem; color: var(--ink-3); }
  .track { grid-area: track; position: relative; height: 22px; background:
      repeating-linear-gradient(to right, color-mix(in srgb, var(--rule) 60%, transparent) 0 1px, transparent 1px 25%); border-radius: 2px; }
  .bar { position: absolute; top: 3px; bottom: 3px; border-radius: 1px; transform-origin: left center; }
  :global(.js) .wf .bar { animation: wf-grow 1.1s var(--ease) both; animation-delay: calc(var(--i, 0) * 80ms); }
  @keyframes wf-grow { from { transform: scaleX(0); opacity: .3; } to { transform: none; opacity: 1; } }
  .bar-verified { background: var(--ink); }
  .bar-calculated { background: color-mix(in srgb, var(--indigo) 10%, transparent); border: 2px solid var(--indigo); }
  .bar-illustrative { background: repeating-linear-gradient(-45deg, var(--accent) 0 2px, transparent 2px 5px); border: 1px solid var(--accent); }
  .bar-unavailable { width: 22px; border: 1.5px dashed var(--ink-3); color: var(--ink-3); font: 600 .7rem/16px var(--f-mono); text-align: center; background: var(--paper); }
  .bar-remainder { background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--ink-3) 35%, transparent) 0 3px, transparent 3px 6px); border: 1.5px dashed var(--ink-3); }
  .band { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--amber) 22%, transparent); border-left: 1px solid var(--amber); border-right: 1px solid var(--amber); }
  .connector { position: absolute; top: 22px; height: 14px; border-left: 1px dotted var(--ink-3); }
  .row:last-child .connector { display: none; }
  .why { grid-area: why; }
  .why summary { cursor: pointer; font-size: .74rem; color: var(--ink-3); font-family: var(--f-mono); letter-spacing: .04em; list-style: none; width: max-content; }
  .why summary::before { content: '+ '; }
  .why[open] summary::before { content: '− '; }
  .why-body { padding: .6rem .8rem; margin-top: .4rem; background: var(--paper-2); border-left: 2px solid var(--ink); }
  .why-body p { margin: 0 0 .4rem; overflow-wrap: anywhere; }
  .rem-note { grid-column: 1 / -1; margin: 0; }
  .remainder .stage-name { font-style: italic; }

  .layer { font: 500 .62rem/1 var(--f-mono); letter-spacing: .06em; text-transform: uppercase; padding: .35em .5em; border-radius: 99px; background: var(--paper-3); color: var(--ink-2); }
  .layer-dossier { background: var(--ink); color: var(--paper); }
  .layer-product { background: var(--moss); color: var(--paper); }
  .layer-tax { background: var(--indigo); color: var(--paper); }
  .layer-none { background: transparent; border: 1px dashed var(--ink-3); color: var(--ink-3); }

  .sw { display: inline-block; width: 12px; height: 12px; vertical-align: -1px; margin-right: .35em; flex: none; }
  .lbl .sw { width: 10px; height: 10px; margin-right: 0; }
  .sw-verified { background: currentColor; }
  .lbl-verified .sw-verified, .legend .sw-verified { background: var(--ink); }
  .sw-calculated { border: 2px solid var(--indigo); }
  .sw-illustrative { background: repeating-linear-gradient(-45deg, var(--accent) 0 2px, transparent 2px 4px); border: 1px solid var(--accent); }
  .sw-unavailable { border: 1.5px dashed var(--ink-3); }
  .sw-band { background: color-mix(in srgb, var(--amber) 30%, transparent); border-left: 1px solid var(--amber); border-right: 1px solid var(--amber); }
  .legend { display: flex; flex-wrap: wrap; gap: .5rem 1.2rem; margin-top: 1rem; color: var(--ink-2); }

  @media (min-width: 760px) {
    .row { grid-template-columns: minmax(200px, 28%) 1fr 8.5rem; grid-template-areas: 'meta track val' 'why why why'; align-items: center; }
    .axis { margin-left: calc(28% + .8rem); margin-right: calc(8.5rem + .8rem); }
  }
  .compact .why { display: none; }
  @media print { .bar { animation: none !important; } .why { display: none; } }
</style>
