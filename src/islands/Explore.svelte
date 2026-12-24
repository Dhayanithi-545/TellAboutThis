<script lang="ts">
  import { onMount } from 'svelte';
  import Waterfall from './Waterfall.svelte';
  import Simulator from './Simulator.svelte';
  import { buildBreakdown, type Breakdown, type ProductShare } from '../lib/engine';
  import { anyProfile, type AnyProfile } from '../lib/industry';
  import { resolveQuery, buildIndex, groupFor, type Resolution } from '../lib/resolve';
  import { identify, facts as getFacts, price as getPrice, resizeImage, detectBarcode, gatewayConfigured, type Identify, type Fact, type PriceRange } from '../lib/gateway';
  import { offSearch, offByBarcode, rawMaterialCost, wikidataLookup, type OffProduct, type RawCost, type WikiFacts } from '../lib/openData';
  import { isFoodGroup, isEntityGroup, gstFor, rawShare, seriesForGroup, type EngineData, type PriceAnchor } from '../lib/explore';
  import { fx, startLive, currency, convert } from '../lib/live';
  import { buildDrivers } from '../lib/objectModel';
  import { fmtMoney, fmtNum, fmtDate, domainOf } from '../lib/format';
  import { LABEL_TEXT } from '../lib/labels';

  let { base, issueUrl }: { base: string; issueUrl: string } = $props();

  type StepState = 'idle' | 'run' | 'ok' | 'skip' | 'fail';
  let data = $state<EngineData | null>(null);
  let query = $state('');
  let input = $state('');
  let res = $state<Resolution | null>(null);
  let group = $state<string | null>(null);
  let ai = $state<Identify | null>(null);
  let off = $state<OffProduct | null>(null);
  let cost = $state<RawCost | null>(null);
  let wiki = $state<WikiFacts | null>(null);
  let live = $state<PriceRange | null>(null);
  let gfacts = $state<Fact[]>([]);
  let userPrice = $state<number | null>(null);
  let photoName = $state<string | null>(null);
  let busy = $state(false);
  let error = $state<string | null>(null);
  let steps = $state<Record<string, StepState>>({ match: 'idle', identify: 'idle', facts: 'idle', price: 'idle', breakdown: 'idle' });
  let ms: ReturnType<typeof buildIndex> | null = null;

  onMount(async () => {
    startLive();
    try {
      const r = await fetch(`${base}engine-data.json`);
      data = (await r.json()) as EngineData;
      ms = buildIndex(data.docs);
    } catch {
      error = 'Could not load the category data. Please reload.';
      return;
    }
    const q = new URLSearchParams(location.search).get('q')?.slice(0, 120) ?? '';
    if (q) { input = q; run(q); }
  });

  const groupIds = $derived(data ? data.groups.map((g) => g.id) : []);
  const raw = $derived<AnyProfile | null>(data && group ? data.groups.find((g) => g.id === group) ?? null : null);
  const gstRow = $derived(data ? gstFor(data.tax, group) : null);
  const usdInr = $derived($fx.rates.INR ?? 92);

  const anchor = $derived.by<PriceAnchor | null>(() => {
    if (userPrice && userPrice > 0) return { low: userPrice, high: userPrice, currency: 'INR', label: 'verified', source: 'Price you entered', kind: 'user' };
    if (live) return { low: live.low, high: live.high, currency: live.currency, label: live.verified ? 'verified' : 'illustrative', source: live.source ?? 'Live shopping results', asOf: live.fetched_at, kind: 'live' };
    if (wiki?.priceUsd) return { low: wiki.priceUsd * usdInr, high: wiki.priceUsd * usdInr, currency: 'INR', label: 'illustrative', source: `Wikidata list price (USD ${wiki.priceUsd})`, url: wiki.url, kind: 'wikidata' };
    if (ai?.typical_price_inr_guess) return { ...ai.typical_price_inr_guess, currency: 'INR', label: 'illustrative', source: 'AI guess, not verified', kind: 'ai' };
    return null;
  });

  const productShares = $derived.by<ProductShare[]>(() => {
    const out: ProductShare[] = [];
    if (cost && anchor && anchor.currency === 'INR') {
      const s = rawShare(cost, anchor, usdInr);
      if (s) out.push(s);
    }
    return out;
  });

  const bd = $derived.by<Breakdown | null>(() => {
    if (!raw) return null;
    const gst = gstRow ? { rate: gstRow.gst_rate, label: (gstRow.label ?? 'verified') as 'verified', source: gstRow.source.title } : null;
    return buildBreakdown({ industry: anyProfile(raw, gst?.rate ?? null), productShares, gst });
  });

  const drivers = $derived.by(() => {
    if (!bd || !group) return [];
    const s = seriesForGroup(group);
    const meta = { drivers: [
      ...(s ? [{ key: 'commodity' as const, name: s.name, series: s.series, explain: '' }] : []),
      { key: 'fx' as const, name: 'USD/INR', explain: '' },
      { key: 'freight' as const, name: 'Fuel & freight', explain: '' },
      { key: 'disruption' as const, name: 'Disruption shock', explain: '' },
    ] };
    return buildDrivers(meta, [], bd);
  });

  const carbon = $derived.by(() => {
    const rec = raw && 'records' in raw ? raw.records.find((r) => r.metric === 'co2e_per_usd') : null;
    const c = (rec ? { value: rec.value ?? undefined, unit: rec.unit, source: rec.source ?? undefined } : (raw as { carbon?: unknown } | null)?.carbon) as { value?: number; unit?: string; source?: { title: string; url: string } } | undefined;
    if (!c?.value || !anchor) return null;
    const usdLo = anchor.low / usdInr, usdHi = anchor.high / usdInr;
    return { lo: c.value * usdLo, hi: c.value * usdHi, factor: c.value, unit: c.unit, source: c.source };
  });

  function setStep(k: string, v: StepState) { steps = { ...steps, [k]: v }; }

  async function run(q: string, image?: string, barcode?: string | null) {
    if (!data || !ms) return;
    busy = true; error = null; ai = null; off = null; cost = null; wiki = null; live = null; gfacts = []; userPrice = null;
    query = q;
    steps = { match: 'run', identify: 'idle', facts: 'idle', price: 'idle', breakdown: 'idle' };
    try {
      if (q) history.replaceState(null, '', `?q=${encodeURIComponent(q)}`);
    } catch { /* ignore */ }

    res = q ? resolveQuery(q, data.docs, ms) : null;
    group = res ? groupFor(res, groupIds) : null;
    setStep('match', group || res?.kind === 'dossier' ? 'ok' : 'run');

    // AI identification (optional)
    if (gatewayConfigured()) {
      setStep('identify', 'run');
      ai = await identify(image ? { image, query: q || undefined, barcode: barcode ?? undefined } : barcode ? { barcode } : { query: q });
      setStep('identify', ai ? 'ok' : 'fail');
      if (ai && (!group || res?.via !== 'exact')) {
        const r2 = resolveQuery([ai.category_guess, ...(ai.industry_keywords ?? []), ai.product_name].filter(Boolean).join(' '), data.docs, ms);
        const g2 = groupFor(r2, groupIds);
        if (g2) { group = g2; res = res?.kind === 'dossier' ? res : r2; }
        if (!query && ai.product_name) query = ai.product_name;
      }
    } else setStep('identify', 'skip');
    if (!group && res?.kind === 'dossier' && res.target) {
      // dossier: still offer a baseline from its industry
      const kw = resolveQuery(res.name ?? q, data.docs.filter((d) => d.kind !== 'dossier'), undefined);
      group = groupFor(kw, groupIds);
    }
    setStep('match', group ? 'ok' : 'fail');

    // Product facts from open data (+ gateway facts)
    setStep('facts', 'run');
    const name = ai?.product_name || q;
    const jobs: Promise<unknown>[] = [];
    if (barcode) jobs.push(offByBarcode(barcode).then((p) => { off = p; }));
    else if (isFoodGroup(group) && name) jobs.push(offSearch(name).then((p) => { off = p; }));
    if ((isEntityGroup(group) || !group) && name) jobs.push(wikidataLookup(name).then((w) => { wiki = w; }));
    if (gatewayConfigured() && name) jobs.push(getFacts(name, group ?? undefined).then((f) => { gfacts = f; }));
    await Promise.allSettled(jobs);
    cost = off ? rawMaterialCost(off) : null;
    setStep('facts', off || wiki || gfacts.length ? 'ok' : 'skip');

    // Live price (gateway)
    if (gatewayConfigured() && name) {
      setStep('price', 'run');
      live = await getPrice(name);
      setStep('price', live ? 'ok' : 'fail');
    } else setStep('price', 'skip');

    setStep('breakdown', group ? 'ok' : 'fail');
    busy = false;
  }

  async function onPhoto(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    photoName = f.name;
    try {
      const code = await detectBarcode(f);
      const img = gatewayConfigured() ? await resizeImage(f) : undefined;
      if (!img && !code) { error = 'Photo search needs the AI gateway, which is not configured on this deployment. Type the product name instead.'; return; }
      run(input.trim(), img, code);
    } catch {
      error = 'Could not read that image. Try a smaller photo or type the product name.';
    }
  }

  const stepNames: [string, string][] = [['match', 'Match a category'], ['identify', 'Identify with AI (optional)'], ['facts', 'Product facts (Open Food Facts, Wikidata)'], ['price', 'Live India price (optional)'], ['breakdown', 'Build the breakdown']];
  const lbl = (l: string) => LABEL_TEXT[l as keyof typeof LABEL_TEXT];
  const waterfallAnchor = $derived(anchor ? { value: (anchor.low + anchor.high) / 2, currency: anchor.currency, text: anchor.source, label: anchor.label } : null);
</script>

<div class="explore">
  <form class="ask" onsubmit={(e) => { e.preventDefault(); if (input.trim()) run(input.trim()); }} role="search">
    <label for="xq" class="sr-only">Product to explore</label>
    <input id="xq" name="q" type="search" bind:value={input} maxlength="120" placeholder="Try ‘wooden chair’, ‘Dairy Milk’, ‘Tesla Model 3’…" autocomplete="off" />
    <button class="btn" type="submit" disabled={busy || !data}>{busy ? 'Looking…' : 'Explore'}</button>
    <label class="btn ghost snap" title="Snap or upload a product photo">
      <input type="file" accept="image/*" capture="environment" onchange={onPhoto} class="sr-only" />
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
      Snap a product
    </label>
  </form>
  <p class="small muted privacy">Photos are resized in your browser and sent to our AI gateway (Google Gemini, then Groq) only to recognise the product. Free AI tiers may use inputs to improve their services, so do not photograph people or personal documents. Location data is stripped.{#if photoName} Last photo: {photoName}.{/if}</p>

  {#if error}<p class="err" role="alert">{error}</p>{/if}

  {#if query}
    <ol class="pipeline" aria-label="Lookup progress">
      {#each stepNames as [k, n]}
        <li class={`st st-${steps[k]}`}><span class="tick" aria-hidden="true"></span>{n}<span class="sr-only">: {steps[k]}</span></li>
      {/each}
    </ol>
  {/if}

  {#if res?.kind === 'dossier' && res.target}
    <a class="dossier-hit card" href={`${base}objects/${res.target}/`}>
      <span class="eyebrow">Curated dossier available</span>
      <strong>{res.name}</strong>
      <span class="small">Source-checked, stage by stage. Open the dossier →</span>
    </a>
  {/if}

  {#if data && query}
    <div class="picker">
      <label for="grp" class="small">Category {group ? '' : '(pick one)'}</label>
      <select id="grp" value={group ?? ''} onchange={(e) => (group = (e.target as HTMLSelectElement).value || null)}>
        <option value="">Choose a product group…</option>
        {#each data.groups as g}<option value={g.id}>{g.name}</option>{/each}
      </select>
      {#if res?.via === 'fuzzy'}<span class="small muted">Best guess from your words. Correct it if it is wrong.</span>{/if}
    </div>
  {/if}

  {#if query && !group && !busy}
    <div class="card pad">
      <h3>We couldn’t place “{query}” in a product group yet</h3>
      <p>Pick the closest group above to see an industry-average breakdown, or ask us to add it.</p>
      <a class="btn" href={`${issueUrl}&title=${encodeURIComponent('Product request: ' + query)}`} rel="noopener">Request this product</a>
    </div>
  {/if}

  {#if bd && raw}
    <section class="result">
      <header class="r-head">
        <p class="eyebrow">Breakdown for</p>
        <h2>{ai?.product_name || off?.name || wiki?.label || query}</h2>
        <p class="lede">Product group: <strong>{raw.name}</strong>. <span class="small">{raw.disclaimer ?? 'Industry average, not this exact product.'}</span></p>
        <p class="layers small"><span class="mono">This breakdown:</span> {bd.summary}.</p>
      </header>

      <div class="price-box card">
        <div>
          <p class="eyebrow">Price used</p>
          {#if anchor}
            <p class="pv num">{fmtMoney(convert(anchor.low, anchor.currency, $currency, $fx.rates), $currency)}{anchor.high !== anchor.low ? ` – ${fmtMoney(convert(anchor.high, anchor.currency, $currency, $fx.rates), $currency)}` : ''}</p>
            <p class="small"><span class={`lbl lbl-${anchor.label}`}>{anchor.kind === 'ai' ? 'AI guess · not verified' : lbl(anchor.label).short}</span> {anchor.source}{#if anchor.asOf} · {fmtDate(anchor.asOf)}{/if}</p>
          {:else}
            <p class="small"><span class="lbl lbl-unavailable">Unavailable</span> No live price. Enter what you paid to see rupee amounts.</p>
          {/if}
        </div>
        <label class="small">Price you paid (₹)
          <input type="number" min="1" max="100000000" step="any" value={userPrice ?? ''} oninput={(e) => { const v = Number((e.target as HTMLInputElement).value); userPrice = v > 0 ? Math.min(v, 1e8) : null; }} />
        </label>
      </div>

      <aside class="caveats small" aria-label="Caveats">
        <strong>Read with care.</strong>
        {#if raw && 'mapping' in raw && (raw as { mapping?: { india_fit?: string } }).mapping?.india_fit && (raw as { mapping?: { india_fit?: string } }).mapping?.india_fit !== 'exact'}
          India's input-output tables only have a broader industry for this group ({(raw as { mapping?: { india_sut_industry?: string } }).mapping?.india_sut_industry}), so the split is low confidence.
        {/if}
        Industry shares are re-scaled to this product's GST rate. Consumer margins use US household-purchase data as a proxy. Carbon factors are US-based and probably understate Indian goods.
        {#if gstRow?.notes} GST note: {gstRow.notes}{/if}
      </aside>

      <Waterfall rows={bd.rows} remainder={bd.remainder} anchor={waterfallAnchor} id="wf-x" externalPrice={anchor ? convert((anchor.low + anchor.high) / 2, anchor.currency, $currency, $fx.rates) : null} />

      <div class="kv">
        <div>
          <h3>What we know</h3>
          <ul class="facts">
            {#if gstRow}
              <li><span class="lbl lbl-{gstRow.label ?? 'verified'}">{lbl(gstRow.label ?? 'verified').short}</span> GST {gstRow.gst_rate}% ({gstRow.description}{gstRow.conditions ? `, ${gstRow.conditions}` : ''}) · <a href={gstRow.source.url} rel="noopener">{gstRow.notification ?? gstRow.source.title}</a></li>
            {/if}
            {#if off}
              <li><span class="lbl lbl-verified">Product data</span> {off.name}{off.brands ? ` (${off.brands})` : ''}, {off.quantity || 'quantity not listed'} · <a href={off.url} rel="noopener">Open Food Facts</a> (ODbL)</li>
              {#if cost}
                <li><span class={`lbl lbl-${cost.label}`}>{lbl(cost.label).short}</span> Commodity ingredients at world prices: <span class="num">{fmtMoney(cost.usd * usdInr, 'INR')}</span> per pack
                  <details><summary class="small">How</summary><ul class="small mono">{#each cost.lines as l}<li>{l.ingredient}: {l.pct}%{l.pctKind === 'estimate' ? ' (OFF estimate)' : ''} × {fmtNum(off.netGrams)} g × ${l.usdPerKg.toFixed(2)}/kg = ${l.usd.toFixed(3)}</li>{/each}</ul></details></li>
              {/if}
            {/if}
            {#if wiki}
              <li><span class="lbl lbl-verified">Product data</span> <a href={wiki.url} rel="noopener">{wiki.label}</a>: {wiki.description}{wiki.manufacturer ? ` · made by ${wiki.manufacturer}` : ''}{wiki.country ? ` · ${wiki.country}` : ''}{wiki.massKg ? ` · ${fmtNum(wiki.massKg)} kg` : ''}{wiki.batteryKwh ? ` · battery ${fmtNum(wiki.batteryKwh)} kWh` : ''} (Wikidata, CC0)</li>
            {/if}
            {#each gfacts.filter((f) => f.verified) as f}
              <li><span class="lbl lbl-verified">Verified</span> {f.field}: {f.value}{f.unit ? ` ${f.unit}` : ''} · “{f.quote}” · <a href={f.source_url} rel="noopener">{domainOf(f.source_url)}</a></li>
            {/each}
            {#if live?.offers?.length}
              <li><span class="lbl lbl-verified">Live price</span> {live.offers.length} offers:
                {#each live.offers.slice(0, 4) as o, i}{i ? ', ' : ' '}<a href={o.url} rel="noopener nofollow">{o.merchant || domainOf(o.url)} ₹{fmtNum(o.price)}</a>{/each}</li>
            {/if}
          </ul>
        </div>
        <div>
          <h3>What we estimate</h3>
          <ul class="facts">
            <li><span class="lbl lbl-calculated">Calculated</span> Stage split from national input-output tables for {raw.name} (industry average).</li>
            {#if carbon}
              <li><span class="lbl lbl-calculated">Calculated</span> Supply-chain emissions ≈ <span class="num">{fmtNum(carbon.lo)}{carbon.hi !== carbon.lo ? `–${fmtNum(carbon.hi)}` : ''} kg CO₂e</span> ({carbon.factor} {carbon.unit} × price in USD){#if carbon.source} · <a href={carbon.source.url} rel="noopener">US EPA USEEIO</a>{/if}. US factors used as a proxy.</li>
            {/if}
            {#if ai}
              <li><span class="lbl lbl-illustrative">AI guess · not verified</span> Identified as “{ai.product_name}”{ai.brand ? ` by ${ai.brand}` : ''}{ai.category_guess ? `, ${ai.category_guess}` : ''}.</li>
              {#each ai.key_specs ?? [] as s}<li><span class="lbl lbl-illustrative">AI guess · not verified</span> {s.name}: {s.value}{s.unit ? ` ${s.unit}` : ''}</li>{/each}
              {#if ai.materials_guess?.length}<li><span class="lbl lbl-illustrative">AI guess · not verified</span> Materials: {ai.materials_guess.map((m) => m.material + (m.share_pct_guess ? ` ~${m.share_pct_guess}%` : '')).join(', ')}</li>{/if}
            {/if}
            {#each gfacts.filter((f) => !f.verified) as f}
              <li><span class="lbl lbl-illustrative">AI-extracted, not confirmed</span> {f.field}: {f.value}{f.unit ? ` ${f.unit}` : ''} · <a href={f.source_url} rel="noopener">{domainOf(f.source_url)}</a></li>
            {/each}
          </ul>
        </div>
      </div>

      <h3 class="sim-h">What would change the price?</h3>
      {#key group}
        <Simulator drivers={drivers} gst={gstRow?.gst_rate ?? 0} gstLabel={gstRow ? 'verified' : 'unavailable'} objectName={raw.name} basePrice={anchor ? Math.round((anchor.low + anchor.high) / 2) : 100} />
      {/key}
      <p class="small"><a href={`${base}categories/${raw.id}/`}>Open the {raw.name} category page</a> · <a href={`${issueUrl}&title=${encodeURIComponent('Product request: ' + query)}`} rel="noopener">Ask for a curated dossier</a></p>
    </section>
  {/if}
</div>

<style>
  .ask { display: flex; flex-wrap: wrap; gap: .6rem; }
  .ask input[type='search'] { flex: 1 1 260px; min-width: 0; font: 400 1.15rem var(--f-display); padding: .8rem 1rem; border: 2px solid var(--ink); background: var(--card); border-radius: var(--radius); }
  .ask input:focus { outline: none; border-color: var(--accent); }
  .snap { cursor: pointer; }
  .privacy { margin-top: .6rem; max-width: 80ch; }
  .err { color: var(--accent-ink); font-weight: 600; }
  .pipeline { list-style: none; padding: 0; margin: 1.5rem 0; display: flex; flex-wrap: wrap; gap: .4rem 1.2rem; font-size: .8rem; font-family: var(--f-mono); }
  .st { display: inline-flex; align-items: center; gap: .4rem; color: var(--ink-3); }
  .tick { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid currentColor; display: inline-block; }
  .st-run { color: var(--indigo); } .st-run .tick { border-top-color: transparent; animation: spin .8s linear infinite; }
  .st-ok { color: var(--moss); } .st-ok .tick { background: currentColor; }
  .st-fail { color: var(--amber); } .st-fail .tick { border-style: dashed; }
  .st-skip { text-decoration: line-through; opacity: .6; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .dossier-hit { display: grid; gap: .2rem; padding: 1rem 1.2rem; text-decoration: none; border-left: 4px solid var(--accent); margin-bottom: 1rem; }
  .picker { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: 1rem 0; }
  .picker select { padding: .5rem; border: 1px solid var(--ink); background: var(--card); width: 100%; max-width: 32rem; min-width: 0; }
  .pad { padding: 1.2rem 1.4rem; }
  .result { margin-top: 2rem; display: grid; gap: 2rem; }
  .r-head h2 { margin-bottom: .2rem; overflow-wrap: anywhere; }
  .layers { padding: .5rem .8rem; border-left: 3px solid var(--accent); background: var(--paper-2); }
  .price-box { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; padding: 1rem 1.2rem; align-items: end; }
  .price-box input { display: block; margin-top: .3rem; padding: .4rem; border: 0; border-bottom: 2px solid var(--ink); background: transparent; font-family: var(--f-mono); width: 10rem; }
  .pv { font-size: 1.6rem; font-family: var(--f-display); margin: 0; }
  .kv { display: grid; gap: 2rem; }
  @media (min-width: 860px) { .kv { grid-template-columns: 1fr 1fr; } }
  .facts { list-style: none; padding: 0; margin: 0; display: grid; gap: .6rem; }
  .facts li { font-size: .9rem; border-top: 1px solid var(--rule); padding-top: .5rem; overflow-wrap: anywhere; }
  .sim-h { margin-bottom: -1rem; }
  .caveats { padding: .7rem .9rem; border: 1px dashed var(--amber); background: color-mix(in srgb, var(--amber) 8%, transparent); }
</style>
