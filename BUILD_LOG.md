# Tell About This (Price of Everything): build log

An interactive atlas of the hidden economics behind everyday products: where the money goes, from raw material to the customer.

## 2026-12-24: research
- Repo was empty on GitHub. Cloned to `projects/tellaboutthis` on the `main` branch.
- Research done: see `RESEARCH_AND_PRODUCT_DECISIONS.md`.
- Key decisions:
  - Every figure carries one of four labels: Verified data, Calculated estimate, Illustrative scenario or Unavailable. Each also has a confidence level, a source and a date.
  - Static Astro site. Outside data is fetched at build time into dated snapshots. The dataset is checked against a schema, and the build fails if a number has no label or source.
  - 8 launch objects plus 6 category pages for products we don't cover yet.
  - The price simulator always shows a range labelled Illustrative.

## 2026-12-24: build

### Scope changes from the owner, in order
1. **Production grade, not a minimal MVP.**
   - Live FX (Frankfurter) and inflation (World Bank) in the browser, with snapshot fallback and "Live / Snapshot · as of" stamps.
   - Weekly cron refreshing snapshots, including the Pink Sheet.
   - Astro + TypeScript + islands.
   - A world-class interactive data-story UI.
2. **Any product, not 8 objects.** Layered estimation engine:
   - curated dossier > live product data > industry baseline > unavailable;
   - the UI shows which layer each stage came from.
3. **Keep all collected data.** Verification notes copied into `research/verification-notes/`. Every research figure reaches the app through the ledgers.
4. **AI allowed where it helps,** through the shared Supabase gateway (`tat-identify`, `tat-facts`, `tat-price`). AI output is never Verified unless the gateway found the quote on the page.
5. **Repo renamed to `TellAboutThis`.** The Astro `base` is `/TellAboutThis`.

### Stack decision: Svelte islands rather than React
- **Choice:** Astro 7 static output, TypeScript, Svelte 5 islands.
- **Bundle size:** Svelte compiles away its runtime, so each island ships a few KB. React adds about 45 KB before any chart code, which matters for a mobile-first site in India.
- **Interaction:** fine-grained reactivity suits sliders that recompute on every input.
- **Charts:** d3-scale and d3-shape work directly in Svelte templates.
- **JS off:** islands are server-rendered, so charts and tables still render without JavaScript.
- **Other libraries:**
  - MiniSearch for search.
  - Zod for the schema.
  - Self-hosted fonts (Fraunces, Instrument Sans, IBM Plex Mono). No third-party font CDN.

### Work split
- **Ledger agent:** `data/ledger/` (262 records: 146 verified, 18 calculated, 47 illustrative, 51 unavailable).
- **Industry helper:** `data/industry/` (159 groups) and `data/tax/gst.json` (174 rows).
- **Gateway agent:** Supabase functions.
- **This builder:**
  - app, engine, schema and validation
  - snapshots and workflows
  - UI, tests and docs

### Data integrity
- `src/lib/schema.ts` (Zod) requires on every record:
  - value, range or bound
  - unit, currency, label, confidence
  - source (title, publisher, URL), quote or locator
  - access and checked dates (ISO), notes
- Extra rules:
  - Verified figures need a source and an exact quote.
  - Calculated figures need a formula.
  - Unavailable figures need a reason.
  - Labelled editorial assumptions (illustrative, with notes saying "assumption") may omit an outside source. This rule was added for `milk-driver-fx` (FX share 0%).
- `scripts/validate-data.mjs` runs in CI before the build. The build itself also fails on an invalid ledger.
- A unit test shows the bad fixture failing: `tests/fixtures/bad-ledger/bad.json`.
- Story text pulls numbers from the ledger by id, so prose cannot drift from the data.

### Section 16 verification ("verify before launch") outcomes

| Check | Outcome |
|---|---|
| 1. Pink Sheet series | Parsed `CMO-Historical-Data-Monthly.xlsx`, Dec 2026 edition ("Updated on December 02, 2026") with a dependency-free reader. All 19 wanted series present: crude oil, cocoa, arabica, robusta, tea, palm, soybean and sunflower oil, sugar, wheat, maize, rice, cotton A index, RSS3 rubber, aluminium, copper, nickel, iron ore, gold. Milk powder and lithium are not in the file, so both are Unavailable. |
| 2. GST notifications 9/2025 and 10/2025 | Read on the gazette text (`research/verification-notes/gov-texts/`). Chocolate 1806: 5%. Apparel and footwear ≤ ₹2,500: 5%, otherwise 18%. Phones 8517: 18%. Edible oils 1507/1511/1512: 5%. Roasted coffee: 5%. EVs (ch. 87): 5%. Milk 0401 incl. UHT: nil. Amendments 01/2026 and 02/2026 do not touch these rows. |
| 3. Customs | Edible-oil BCD from N/N 31/2026-Customs (23 Sep 2026): crude palm/soy 5%, crude sunflower nil, refined palm/soy 27.5%, refined sunflower 22.5%. Effective 11% / 5.5% later verified by the ledger agent (Business Today). Phone BCD 15% verified for Budget July 2024 (PIB). Still unconfirmed on a primary page for Dec 2026, so shown as dated. |
| 4. Apple PER, Cocoa Barometer, IEA GEVO, T-shirt LCA | iPhone 17 256 GB: 55 kg CO2e (PER PDF opened). IEA GEVO 2026: CC BY 4.0, battery prices −8% in 2025, average BEV battery about 70 kWh EU, <60 kWh China, 90 kWh US. Cocoa Barometer: the full text was saved; the ledger agent recorded the farm-gate share. T-shirt LCA: recorded by the ledger agent (14.1 kg CO2e/kg, China). |
| 5. OWID CORS | Not needed: OWID data is used through ledger records. Frankfurter (`access-control-allow-origin: *`), World Bank (`*`) and Wikidata (`*`) CORS were verified with curl. |

Downgrades applied in the ledgers:
- University of Melbourne "7–15% coffee farmer share": the page refused automated access, so the figure is Illustrative.
- "Farmers get 1/6 of the Fairtrade premium": seen only in a search snippet.
- "Effective edible-oil duty 16.5% → 11%": snippet-only at first, later verified by the ledger agent.
- Phone BCD "still 15%": shown as dated.

### Milestones (commits pushed to origin/main)

| Commit | Milestone |
|---|---|
| c0c9334 | Scaffold, design system, schema, verification notes |
| dcdd01d | Snapshots (FX, CPI, Pink Sheet), validator, Pages deploy and weekly refresh workflows |
| a02f9e5 | Layered engine, dossier pages, waterfall, journey, simulator |
| 773648a | Any-product explorer, industry adapter, category pages, home |
| bb051ff | Story mode, compare, drivers, methodology, sources, changelog, request, 404 |
| 5ffc62d | Gateway client to final contracts, 37 unit tests |
| ba5e83d | Issue forms |
| b62ad81 | README, LICENSE, research addendum, Playwright E2E suite |
| f305dfb | 360 px overflow fixes; all E2E pass |
| (this commit) | categories.json keyword map (2,627 terms incl. Hinglish and brands) in search; caveat panels; E2E for borewell motor, sintex tank, dairy milk, tesla model 3, wooden chair, brick |

All pushes so far succeeded, after `git pull --rebase --autostash`. Other agents commit to the same working tree.

### Tests
- **Unit (vitest): 43/43 pass.**
  - Schema: good and bad fixtures, CLI exit codes, all ledgers and industry records valid, every verified figure has a URL and quote.
  - Simulator: hand-checked cases, GST re-application, spread, clamping.
  - Formulas: every computable calculated figure recomputes from its inputs.
  - Breakdowns: all 8 dossiers render all 9 stages, layer priority, GST re-scaling.
  - Search: ≥3 synonyms per dossier, unknown query lands on a group, nonsense returns none.
  - Gateway wrapped shapes and sanitisers; Frankfurter and World Bank parsers; ingredient costing.
- **E2E (Playwright, installed Edge via `PW_CHANNEL=msedge`, against the built site): 14/14 pass.** Covers:
  - search → dossier → labelled waterfall → slider → range updates and stays Illustrative
  - compare
  - unknown product → group with industry-average breakdown
  - nonsense query → request link
  - snapshot fallback when the APIs are blocked
  - no third-party hosts beyond the allowed live APIs
  - 360 px no horizontal scroll on 11 pages
  - JS-disabled render
  - six real-world queries (borewell motor, sintex tank, dairy milk, tesla model 3, wooden chair, brick) each landing on a full 9-stage breakdown
- `npm run build`: 180 pages, clean.
- Screenshots: mobile (390 px) and desktop (1440 px), saved outside the repo and reviewed. Polish passes made from them:
  - stage-total share selection
  - simulator range spread
  - cocoa driver selection
  - story and compare overflow
  - single price input in the explorer
  - smaller mobile plate

### Known limitations and remaining work
- The gateway's `tat-facts` and `tat-price` need search/shopping keys. Without them the UI hides those parts (they return not_configured).
- Photo identification needs the Supabase secrets in the Pages build.
- Lighthouse was not run in CI; the budgets in the research doc are unverified.
- Wikidata rarely has a battery capacity (P4140) for car models, so the battery calculation in the explorer usually stays Unavailable.
- Industry averages use US PCE margins as a proxy for consumer trade margins in India. Broad India industry columns are flagged as low confidence in the UI; carbon factors are US-based.
- The home page inlines the search index (about 160 KB of HTML). A lazy-loaded index would cut that.
- Search/AI-identify mapping uses categories.json keywords. Its Wikidata QIDs are not used (some point to the wrong sense).
