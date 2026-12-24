<script lang="ts">
  import { onMount } from 'svelte';
  import { fx, currency, startLive } from '../lib/live';
  import { fmtDate } from '../lib/format';
  import type { Currency } from '../lib/format';

  let { compact = false }: { compact?: boolean } = $props();
  onMount(startLive);
  const opts: Currency[] = ['INR', 'USD', 'EUR'];
  const inr = $derived($fx.rates.INR);
  const eur = $derived($fx.rates.EUR);
</script>

<div class="livebar" class:compact>
  <div class="cur" role="group" aria-label="Display currency">
    {#each opts as c}
      <button type="button" aria-pressed={$currency === c} onclick={() => currency.set(c)}>{c === 'INR' ? '₹ INR' : c === 'USD' ? '$ USD' : '€ EUR'}</button>
    {/each}
  </div>
  <p class={`stamp ${$fx.stamp.mode}`} aria-live="polite">
    <span class="dot" aria-hidden="true"></span>
    <span>{$fx.stamp.mode === 'live' ? 'Live' : 'Snapshot'} · USD 1 = ₹{inr?.toFixed(2)} · €{eur?.toFixed(3)}</span>
    <span class="muted">as of {fmtDate($fx.stamp.asOf)} · <a href={$fx.stamp.url} rel="noopener">{$fx.stamp.source}</a></span>
  </p>
</div>

<style>
  .livebar { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem 1.2rem; }
  .cur { display: inline-flex; border: 1px solid var(--ink); border-radius: var(--radius); overflow: hidden; }
  .cur button { border: 0; background: transparent; padding: .45rem .7rem; font: 500 .74rem var(--f-mono); cursor: pointer; letter-spacing: .03em; }
  .cur button + button { border-left: 1px solid var(--ink); }
  .cur button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
  .stamp { margin: 0; }
  .stamp a { color: inherit; }
  .compact .stamp .muted { display: none; }
</style>
