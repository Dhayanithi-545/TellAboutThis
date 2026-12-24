<script lang="ts">
  import { onMount } from 'svelte';
  import { cpi, startLive } from '../lib/live';
  import { fmtDate } from '../lib/format';
  onMount(startLive);
  const order = ['IND', 'USA', 'CHN', 'EUU', 'GBR', 'WLD'];
</script>
<div class="cpi">
  <p class={`stamp ${$cpi.stamp.mode}`}><span class="dot" aria-hidden="true"></span>{$cpi.stamp.mode === 'live' ? 'Live' : 'Snapshot'} · updated {fmtDate($cpi.stamp.asOf)} · <a href={$cpi.stamp.url} rel="noopener">{$cpi.stamp.source}</a> (CC BY 4.0)</p>
  <div class="table-wrap">
    <table>
      <caption class="sr-only">Consumer price inflation, annual %</caption>
      <thead><tr><th scope="col">Economy</th>{#each ($cpi.series.IND?.points ?? []) as p}<th scope="col" class="num">{p.year}</th>{/each}</tr></thead>
      <tbody>
        {#each order.filter((k) => $cpi.series[k]) as k}
          <tr><th scope="row">{$cpi.series[k].name}</th>{#each $cpi.series[k].points as p}<td class="num">{p.value.toFixed(1)}%</td>{/each}</tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small"><span class="lbl lbl-verified">Verified</span> Inflation, consumer prices (annual %), indicator FP.CPI.TOTL.ZG.</p>
</div>
