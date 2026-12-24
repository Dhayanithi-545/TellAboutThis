<script lang="ts">
  import { onMount } from 'svelte';
  import { simulate, clamp, LIMITS } from '../lib/simulator';
  import { currency, fx, startLive } from '../lib/live';
  import { CURRENCY_SYMBOL, fmtMoney, fmtPct } from '../lib/format';
  import { LABEL_TEXT } from '../lib/labels';
  import type { DriverSpec } from '../lib/engine';

  interface Props { drivers: DriverSpec[]; gst: number; gstLabel: string; objectName: string; basePrice?: number }
  let { drivers, gst, gstLabel, objectName, basePrice = 100 }: Props = $props();

  onMount(startLive);

  type St = { change: number; pt: number; share: number; userShare: boolean };
  let st = $state<St[]>(drivers.map((d) => ({
    change: Math.round(d.defaultChange * 10) / 10,
    pt: 100,
    share: d.shareHigh ?? 0,
    userShare: d.shareLow == null,
  })));
  let price = $state(basePrice);

  const inputs = $derived(drivers.map((d, i) => ({
    key: d.key,
    shareLow: st[i].userShare ? st[i].share : (d.shareLow ?? 0),
    shareHigh: st[i].userShare ? st[i].share : (d.shareHigh ?? 0),
    change: st[i].change,
    passthrough: st[i].pt,
  })));
  const res = $derived(simulate(inputs, gst, price));
  const sym = $derived(CURRENCY_SYMBOL[$currency] ?? '');

  function reset() {
    drivers.forEach((d, i) => { st[i].change = Math.round(d.defaultChange * 10) / 10; st[i].pt = 100; st[i].share = d.shareHigh ?? 0; });
  }
  function zero() { st.forEach((s) => { s.change = 0; }); }
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(1);
</script>

<div class="sim card">
  <div class="sim-grid">
    <div class="controls">
      {#each drivers as d, i (d.key)}
        <fieldset class="drv">
          <legend><span class="drv-name">{d.name}</span>
            {#if d.shareLow != null}
              <span class="small muted">· cost share {fmtPct(d.shareLow, d.shareHigh)}</span>
              <span class={`lbl lbl-${d.label}`}>{LABEL_TEXT[d.label].short}</span>
            {:else}
              <span class="small muted">· no published share: set your own</span>
              <span class="lbl lbl-illustrative">Your assumption</span>
            {/if}
          </legend>
          <label class="slider">
            <span class="sl-top"><span>Change in input</span><output class="num">{sign(st[i].change)}%</output></span>
            <input type="range" min={LIMITS.change[0]} max={LIMITS.change[1]} step="0.5" bind:value={st[i].change}
              oninput={() => (st[i].change = clamp(Number(st[i].change), ...LIMITS.change))}
              aria-label={`${d.name}: change in input, percent`} data-testid={`sim-change-${d.key}`} />
          </label>
          <p class="hint small muted">{d.defaultChange !== 0 ? `Default from data: ${d.defaultChangeNote}` : d.defaultChangeNote}</p>
          {#if st[i].userShare}
            <label class="slider">
              <span class="sl-top"><span>Assumed cost share</span><output class="num">{st[i].share}%</output></span>
              <input type="range" min="0" max="60" step="1" bind:value={st[i].share} aria-label={`${d.name}: assumed cost share, percent`} />
            </label>
          {/if}
          <label class="slider">
            <span class="sl-top"><span>Pass-through to shelf price</span><output class="num">{st[i].pt}%</output></span>
            <input type="range" min={LIMITS.passthrough[0]} max={LIMITS.passthrough[1]} step="5" bind:value={st[i].pt} aria-label={`${d.name}: pass-through, percent`} />
          </label>
        </fieldset>
      {/each}
      <div class="btns no-print">
        <button type="button" class="btn ghost" onclick={reset}>Reset to latest data</button>
        <button type="button" class="btn ghost" onclick={zero}>Set all changes to 0</button>
      </div>
    </div>

    <div class="result" aria-live="polite">
      <p class="eyebrow">Estimated shelf-price change</p>
      <p class="big num" data-testid="sim-range">{sign(res.deltaLow)}% to {sign(res.deltaHigh)}%</p>
      <p><span class="lbl lbl-illustrative" data-testid="sim-label"><i class="hatch" aria-hidden="true"></i>Illustrative scenario</span></p>
      <label class="price small">For an item priced
        <span class="field">{sym}<input type="number" min="1" max="100000000" step="any" bind:value={price} aria-label={`Base price in ${$currency}`} /></span>
      </label>
      <p class="newprice">→ <span class="num">{fmtMoney(res.priceLow, $currency)}</span> to <span class="num">{fmtMoney(res.priceHigh, $currency)}</span></p>
      <div class="formula">
        <p class="eyebrow">Formula</p>
        <p class="mono small">Δretail% ≈ Σ ( cost share × Δinput% × pass-through )</p>
        <p class="mono small">new price = pre-tax price × (1 + Δretail%) × (1 + GST)</p>
        <p class="mono small">Pass-through is widened by ±25% to show its uncertainty.</p>
        <p class="mono small">GST used: {gst}% <span class="muted">({gstLabel === 'unavailable' ? 'no GST figure on file, 0% assumed' : LABEL_TEXT[gstLabel as keyof typeof LABEL_TEXT]?.short})</span></p>
        <ul class="terms small mono">
          {#each drivers as d, i}
            <li>{d.name}: {fmtPct(inputs[i].shareLow, inputs[i].shareHigh)} × {sign(st[i].change)}% × {st[i].pt}% (±25%)</li>
          {/each}
        </ul>
      </div>
      <p class="small muted caveat">The output is always a range and always illustrative. Real pass-through varies by company and over time: in one published case, a chocolate bar's price rose by more than the cost of its cocoa. Shares come from {objectName}'s breakdown and keep its labels.</p>
    </div>
  </div>
  <noscript><p class="small">The sliders need JavaScript. The result shown uses the default inputs from the latest data snapshot.</p></noscript>
</div>

<style>
  .sim { padding: clamp(1rem, 3vw, 2rem); }
  .sim-grid { display: grid; gap: 2rem; }
  @media (min-width: 900px) { .sim-grid { grid-template-columns: 1.3fr 1fr; } .result { position: sticky; top: 90px; align-self: start; } }
  .drv { border: 0; border-top: 1px solid var(--rule); margin: 0; padding: 1rem 0 .4rem; min-width: 0; }
  legend { display: flex; flex-wrap: wrap; gap: .3rem .5rem; align-items: center; padding: 0; float: left; width: 100%; margin-bottom: .6rem; }
  legend + * { clear: both; }
  .drv-name { font-weight: 600; }
  .slider { display: grid; gap: .1rem; margin: .4rem 0; }
  .sl-top { display: flex; justify-content: space-between; font-size: .8rem; color: var(--ink-2); }
  output { font-weight: 600; color: var(--ink); }
  input[type='range'] { width: 100%; accent-color: var(--accent); height: 28px; }
  .hint { margin: 0 0 .3rem; }
  .btns { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
  .result { background: var(--paper-2); padding: 1.3rem; border-top: 3px solid var(--accent); }
  .big { font-size: clamp(1.8rem, 1.2rem + 3vw, 2.8rem); font-family: var(--f-display); line-height: 1.05; margin: .2rem 0 .6rem; }
  .hatch { display: inline-block; width: 10px; height: 10px; background: repeating-linear-gradient(-45deg, currentColor 0 2px, transparent 2px 4px); }
  .price { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; margin-top: .8rem; }
  .field { display: inline-flex; align-items: center; gap: .2rem; border-bottom: 2px solid var(--ink); font-family: var(--f-mono); }
  .field input { border: 0; background: transparent; width: 7rem; font-family: var(--f-mono); }
  .newprice { font-size: 1.1rem; }
  .formula { border-top: 1px solid var(--rule); margin-top: 1rem; padding-top: .8rem; }
  .formula p { margin: 0 0 .3rem; overflow-wrap: anywhere; }
  .terms { padding-left: 1rem; margin: .4rem 0; color: var(--ink-2); }
  .caveat { margin-top: 1rem; }
</style>
