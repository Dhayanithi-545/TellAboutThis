# TELL ABOUT THIS: "Price of Everything". Research and Product Decisions

Status: research draft · Prepared 2026-12-24 · All URLs accessed 2026-12-24.
Rule for this document: every number below was seen on a page that was opened or appeared in search results.
"(search result)" means the figure came from a search-result summary and the page itself must be opened and checked before the number ships.

---

## 1. Refined product thesis

**Owner's goal (latest brief):** Help people understand what a product costs, *why* it costs that much, where the money goes, and what happens before an ordinary object reaches them. That covers materials, manufacturing, packaging, transport, taxes, wholesale, retail, value added per stage, price drivers (commodities, currency, fuel, disruption), comparisons, assumption sliders and environmental impact.

**Refined thesis:** *An honest, source-labelled atlas of where a product's price goes.* Every figure carries one of four labels: **Verified data, Calculated estimate, Illustrative scenario, Unavailable**. When a number is not public, the page says so and shows the reason. That honesty is the product. Competitors either show one dated infographic (Clean Clothes Campaign T-shirt), cover one dimension well (OWID food carbon, OEC trade flows), or sit behind paywalls (Counterpoint BOM reports, OEC Pro).

**What we will not pretend:** we cannot price "any product". We publish a small number of deeply sourced **generic** objects, plus honest **category archetypes** for everything else (section 7).

## 2. Target users and primary use cases

| User | Main job | What they need |
|---|---|---|
| Students (school/college, economics/commerce) | Understand value chains, taxes, margins for an assignment | Clear stages, citations they can reuse, INR examples |
| Teachers | Run a 30–45 min lesson | Printable sheet, discussion questions, stable URLs |
| Curious consumers | "Why is this ₹X?" | ₹100 breakdown, plain English, the main price drivers |
| Journalists / explainers | Quick, citable context | Source list, the confidence label, a share card that keeps its caveats |
| Small business owners (India) | Understand duty/GST/freight effects | Transparent calculator with formulas, current rate and its date |

Primary use cases: (1) open an object and read the ₹100 breakdown; (2) move a slider (cocoa +30%, USD/INR +5%, freight ×2) and see the estimated effect with the formula; (3) compare two objects or two variants; (4) print or share with sources attached.

## 3. Competitor analysis

| Product | What it does well | Weakness | Our difference |
|---|---|---|---|
| Clean Clothes Campaign T-shirt breakdown (via Ethical Consumer / Statista) | Iconic, simple: retailer ~60%, brand 12%, materials 12%, transport 8%, intermediaries 4%, factory 4%, overheads 1% of a €29 shirt; worker <1% (search result) | Made in **2012**, one illustrative shirt, no ranges | Same clarity, plus date stamp, ranges, labels and an India variant |
| Public Eye + CCC "Squeezed Dry" (May 2026) | Recent trade data: EU import price of a cotton T-shirt averaged USD 2.67 in 2025; Bangladesh USD 2.06; ~61% of EU cotton-T-shirt imports from Bangladesh; buyers pay about half the inflation-adjusted price of 25 years ago | Campaign report, not interactive; one product | Use it as a Verified anchor for the factory-gate step |
| NPR Planet Money "Makes a T-shirt" (2013) | Excellent five-chapter story (Cotton, Machines, People, Boxes, You), video | No full cost breakdown (only shipping ≈10¢ per shirt from Bangladesh); 2013 | Keep the story feel, add a full sourced breakdown |
| Our World in Data food footprints (Poore & Nemecek 2018) | Rigorous, CC BY 4.0, CSV API, emissions split by supply-chain stage | Environment only, no prices; data year 2010; metadata last updated 2019-10-08 | Reuse it as our environment layer, joined with the price layer |
| OEC (oec.world) | Strong trade-flow visuals by product/HS code | Full API and bulk data are paid (Pro $299/mo, Premium $1,999/mo per plans page, search result); terms page refused automated access (403) | Link out to it; do not depend on it |
| UN Comtrade / WITS | Official trade and tariff data | Comtrade needs a free key (500 calls/day per its wiki, search result); WITS API is XML/JSON, TRAINS tariffs only | Build-time only, optional |
| Open Food Facts Green-Score / Yuka | Barcode-level food data, open (ODbL) | Branded items, scores not prices, share-alike licence | Avoid ODbL data in the core dataset (licence risk, section 10) |
| Counterpoint / TechInsights / TD Cowen BOM estimates | Component-level phone costs | Paywalled; public numbers reach us second-hand; brand-specific | Cite the published headline only, labelled as a third-party estimate |
| Fairtrade / Coffee & Cocoa Barometers | Farmer-share figures, minimum prices | Advocacy framing; numbers differ by year and method | Show the ranges and explain why they differ |
| Visual Capitalist | Polished charts | No product price-breakdown series found; mostly household spending Sankeys | Editorial design with real uncertainty |

## 4. Critique of the concept and the tentative architecture

1. **"Search any product" cannot be done honestly with curated data.** Fix: archetypes plus "request this product" (section 7).
2. **Margins are mostly not public.** Factory cost, brand margin and retail margin are rarely disclosed. Many breakdowns are old (CCC 2012; Nike $100 shoe, 2014). Without labels, the site would quietly present guesses as facts.
3. **Defamation and brand risk.** Saying "Brand X makes 60% on this" invites legal trouble. Rule: objects are **generic** ("a mass-market cotton T-shirt"). A named-model figure appears only as an attributed quote of a published third-party estimate (for example, the TD Cowen iPhone 16 Pro Max BOM), never as our claim.
4. **Numbers go stale fast.** Example found in this research: India's basic customs duty on crude palm/soy/sunflower oil was cut from 20% to 10% on 30–31 May 2025, then crude palm/soy fell to 5% (effective total 16.5% → 11%) and crude sunflower to nil from 24 Sept 2026. GST was restructured on 22 Sept 2025. A number without a "checked on" date is a liability.
5. **Weak retention.** People look once. Repeat value comes from (a) classroom use, (b) a "what changed" log (duty cuts, commodity moves), (c) sliders tied to live FX and monthly commodity data.
6. **The simulator can mislead.** Pass-through is not mechanical. In the Chocolate Scorecard Milka example, cocoa cost rose 22¢ but the bar's retail price rose 50¢. The simulator must show pass-through as a labelled assumption with a range.
7. **Monetisation.** Ads would damage trust. Options for later: donations, printed classroom packs, paid workshops. Out of MVP scope.
8. **Architecture critique.** Static-first plus a versioned dataset is right. Changes: (a) validate the dataset with a schema at build time so that no number ships without source, date and label; (b) fetch external data (FX, commodities) **at build time** into JSON snapshots, so the site works when APIs are down and every number has a snapshot date; (c) GitHub Issue forms need a GitHub account, so also offer a plain email/mailto path; (d) Sankey diagrams mislead for price stacks, so make the **waterfall** the primary chart and keep the Sankey for the physical journey and flows.

## 5. Core data model: the four-way classification

Every displayed figure is a record with: `value` or `[low, high]`, `unit`, `currency`, `year_of_data`, `checked_on`, `label`, `sources[]` (URL, title, publisher, access date, exact quote or table reference), `method` (for estimates), `geography`, `notes`.

| Label | Definition | Rules to qualify |
|---|---|---|
| **VERIFIED DATA** | A figure stated directly by a named primary or reputable secondary source for the stated scope | (1) The source states the number itself; (2) scope matches (product, geography, year), or the mismatch is shown; (3) URL opened and quote or table recorded; (4) `checked_on` within 12 months for prices/taxes and 36 months for LCA; otherwise downgraded to "Verified, dated" with a visible warning. Examples: BNEF 2025 average pack price $108/kWh; India crude palm oil BCD 5% from 24 Sept 2026. |
| **CALCULATED ESTIMATE** | Derived by a shown formula from Verified inputs only | Formula and every input visible; inputs all Verified; output carries the widest input range (no false precision; round to 2 significant figures). Example: 60 kWh × $99/kWh ≈ $5,900 pack cost. The 60 kWh pack size is itself an input that must be sourced, or the result becomes Illustrative. |
| **ILLUSTRATIVE SCENARIO** | A plausible, clearly hypothetical case to teach the mechanism | Used when an input is assumed (pass-through %, pack size, margin split), when the data is old (for example, older than 5 years), or when it comes from a one-off example (CCC 2012 shirt, Nike 2014 shoe). Must say "illustrative" next to the number and in any share card. Never totals to a precise ₹ figure without a range. |
| **UNAVAILABLE INFORMATION** | No public, reusable figure was found | Show the stage with a hatched or empty bar and the reason: "not disclosed", "paywalled (Counterpoint)", or "licence forbids reuse". Never fill the gap silently. |

**Confidence** (High/Medium/Low) is a second, separate axis. It depends on how many independent sources agree, how close the scope is, and how recent the data is. A Verified number can still be Low confidence, for example Amul's self-reported farmer share.

## 6. Data methodology

1. **Pick the scope**: generic object, geography (India + one global reference), year.
2. **Build the stage list** from the archetype: raw material → processing → manufacturing → packaging → transport → import duty → wholesale → retail → tax (GST/VAT).
3. **For each stage**, search for primary sources first (government notifications, statistical agencies, company filings, peer-reviewed LCA), then reputable secondary sources (industry surveys, NGO reports, journalism).
4. **Record** the quote, URL, access date and data year. Two independent sources lead to a range. A single source gives a point value with Medium/Low confidence.
5. **Ranges**: show `[low, high]` from the source spread. Where one source gives a range (coffee farmer share 7–15%), keep it.
6. **Taxes (India)**: GST applies to the retail price. The customs computation for imported inputs follows CBIC rules: assessable value, then BCD, then cess/surcharge, then IGST. The exact formula must be confirmed from CBIC before launch. Until then it is labelled Illustrative.
7. **Currency**: store the original currency and year. Convert at display time using a dated FX snapshot (Frankfurter). Always print "USD 1 = ₹92.85 (ECB/central-bank reference, 23 Dec 2026)".
8. **Inflation**: optional adjustment with the World Bank CPI series, shown as a toggle, never by default.
9. **Review**: every object PR needs a second reviewer to re-open each source URL. A CI script checks that every figure has `label`, `sources`, `checked_on`, and fails the build if it does not.
10. **Staleness**: a figure past its freshness window shows an amber "may be out of date" stamp. A public changelog lists every changed number.

## 7. "Search any product": decision

Options weighed: (a) curated objects only, with no result for anything else; (b) AI-generated breakdowns (rejected: violates no-AI core and honesty); (c) **category archetypes plus a request queue**.

**Chosen: (c).** Search matches curated objects first. Otherwise it maps synonyms to one of about 6 archetypes: *packaged food, beverage commodity, apparel & footwear, consumer electronics, vehicle, household durable*. An archetype page shows the typical stages with every figure marked **Unavailable** or **Illustrative**. It links to the closest curated object ("shoes → see Sneakers") and has a **"Request this product"** button (pre-filled GitHub issue, plus mailto). We never show invented numbers for an unknown product.

## 8. Price-driver simulator

**Formula (shown on screen):**
`Δretail% ≈ Σ_i ( share_i × Δinput_i% × passthrough_i )`, and then taxes re-applied: `new_price = (base_pre_tax × (1 + Δretail%)) × (1 + GST)`.
- `share_i` = cost share of driver i in the retail price, which comes from the object's breakdown and keeps that breakdown's label.
- `passthrough_i` defaults to 100% and is always labelled **Illustrative**. The slider runs from 0–150% (the Milka example shows pass-through above cost can happen).
- The output is always a range (low/high shares × pass-through range) and always labelled **Illustrative scenario**.

| Driver | Free source, no key | Licence / terms | Use |
|---|---|---|---|
| USD/INR, EUR etc. | Frankfurter `api.frankfurter.dev` (v1 deprecated, v2 current); no key; CORS `*` verified; USD→INR 92.85 on 2026-12-23 | Open source; free commercial use per site; provider terms apply | Build-time snapshot plus optional live refresh |
| Cocoa, coffee, cotton, veg. oils, crude oil, copper, aluminium | World Bank Pink Sheet monthly XLS (`CMO-Historical-Data-Monthly.xlsx`, Dec 2026 edition; next update 5 Jan 2027) | World Bank datasets default CC BY 4.0 (with a mediation/arbitration term) | Build-time parse to JSON. **The page confirms crude oil, copper and aluminium. Confirm cocoa, coffee, cotton and oils inside the XLS before relying on them.** |
| Lithium | None found free and reusable | n/a | **Unavailable**; use BNEF pack price as the battery driver instead |
| Container freight | Drewry WCI public weekly figure ($4,609/40ft on 17 Dec 2026); Freightos FBX public values | Drewry: "All Rights Reserved"; FBX public values may be reproduced with credit and link (Freightos terms, search result), but Baltic Exchange restricts redistribution | Quote a few weekly figures manually with attribution. No automated scraping or redistribution |
| Inflation | World Bank Indicators API v2, no key, CORS `*` verified (India CPI 2025: 2.40%) | CC BY 4.0 default | Optional toggle |
| FRED | Requires an `api_key` | n/a | Rejected (key needed) |

## 9. Selected stack (with reasons)

| Need | Choice | Version (npm, 2026-12-24) | Licence | Why |
|---|---|---|---|---|
| Site framework | **Astro** (static output) | `astro` 7.5.3 | MIT | One page per object/archetype, zero JS by default, islands only for sliders and charts, Markdown/JSON content, easy GitHub Pages deploy |
| Build tool | Vite (bundled by Astro) | `vite` 8.4.6 | MIT | Comes with Astro |
| Charts | **D3 modules** (scale, shape, axis) for custom waterfall and journey SVG | `d3` 7.9.2 | ISC | Bespoke editorial look; uncertainty bands are easy in SVG |
| Flow view | `d3-sankey` | 0.12.3 | BSD-3-Clause | Physical journey and material flows only. Note: it depends on old `d3-array` 1–2 and `d3-shape` ^1.2, so it is old; bundle it in isolation |
| Quick exploratory charts (optional) | `@observablehq/plot` | 0.6.19 | ISC | Comparison small multiples |
| Client search | **MiniSearch** | `minisearch` 7.3.0 | MIT | Small index of objects plus synonyms → archetypes; fuzzy and prefix |
| Sanitisation | `dompurify` | 3.5.2 | MPL-2.0 OR Apache-2.0 | Only if any non-repo string is ever rendered as HTML. The MVP renders user input (search text, slider values) with `textContent` only, and slider values are clamped numbers |
| Schema validation | Astro content collections schema (build-time) | bundled | MIT | Blocks numbers that lack a label, source or date |

**Rejected:** SvelteKit static (more app machinery than needed); vanilla + Vite only (we would rebuild routing and Markdown pages ourselves); ECharts 6.1.0 (Apache-2.0, ~60 MB unpacked package, looks like a dashboard template); Fuse.js 7.5.0 (fine, but MiniSearch handles field boosting and prefix search better for this case); Pagefind 1.6.0 (excellent for full-text search over many pages, but overkill for about 15 pages; reconsider when there are more than 100); OEC API (paid for full access); UN Comtrade (key needed; owner cannot create accounts); FRED (key); Open Food Facts in the core dataset (ODbL share-alike would spread to a combined database; 15 req/min read limit); OWID live fetch from the browser (CORS not verified, so snapshot at build time).

## 10. Licensing and terms risks

- **OWID**: CC BY 4.0. Credit "Poore & Nemecek (2018), processed by Our World in Data". Some OWID CSVs return 403 when the data is non-redistributable, so check each one.
- **World Bank** (Indicators, Pink Sheet): CC BY 4.0 default. Attribute and note changes.
- **IEA Global EV Outlook 2026**: cited as CC BY 4.0 (search result). The site blocked automated fetching (403), so verify by hand.
- **BNEF**: a public press release. Quote headline figures with attribution only. Do not copy charts.
- **Drewry / Freightos / Baltic Exchange**: proprietary. Manual quotes with attribution only, no bulk storage.
- **Open Food Facts**: ODbL plus DbCL, images CC BY-SA 3.0. Keep it out of the core dataset or isolate it.
- **Brand figures** (TD Cowen iPhone BOM, Nike 2014 breakdown): attributed quotations of published estimates, labelled Illustrative or "Verified third-party estimate", never presented as our assertion. Objects stay generic.
- **Indian government notifications**: public law texts. Cite the notification number and date (for example, GST rate Notification 9/2025-Central Tax (Rate), dated 17 Sept 2025, effective 22 Sept 2025; amended by 01/2026 dated 30 Apr 2026).

## 11. Improvements (proposed → chosen / rejected)

| # | Idea | Decision | Reason |
|---|---|---|---|
| 1 | **Four-label data model with visual encoding** (solid = Verified, outlined = Calculated, hatched = Illustrative, empty = Unavailable) | **Chosen (core)** | The owner requires it; it is our main differentiator |
| 2 | **"Where your ₹100 goes" waterfall** with uncertainty bands per stage | **Chosen** | Easy for Indian users to grasp; ranges make uncertainty visible |
| 3 | **Assumption sliders / price-driver simulator** with the formula shown | **Chosen** | The owner requires it; deterministic, no AI |
| 4 | **Generic objects, not brands** | **Chosen** | Legal safety and honesty |
| 5 | **Freshness stamp per number** plus a public "what changed" log | **Chosen** | Numbers go stale (see the edible-oil duty cuts); the log gives people a reason to come back |
| 6 | **Compare mode** (two objects or two variants side by side, shared scale) | **Chosen** (one view: two waterfalls on one scale) | The owner requires it |
| 7 | **Archetype pages + "request this product"** | **Chosen** | Honest answer to "search any product" |
| 8 | **Printable classroom sheet** (print CSS, questions, sources) | **Chosen (light)** | Cheap (print stylesheet) and brings teachers back |
| 9 | Guided story mode "Why does this cost so much?" | **Chosen for 2 objects only** (T-shirt, chocolate) | High value, but costly to write; extend later |
| 10 | Shareable breakdown card image | **Deferred** | Risk: caveats get cropped. Only once the label and source can be burned into the image |
| 11 | Live Comtrade trade-flow maps | **Rejected for MVP** | Needs a key; the owner cannot create accounts |
| 12 | AI "explain this" chat | **Rejected** | Core must work without AI; risk of hallucination |
| 13 | User-submitted prices / community feed | **Rejected** | Untrusted input, moderation load, risk of fake activity |
| 14 | Barcode scanning (Open Food Facts) | **Rejected** | Brand-level, licence share-alike, scope creep |

## 12. MVP scope: launch objects and the sources found

Chosen where good public sources exist. Each object is generic and has a global reference plus an India view.

**1. Chocolate bar (100 g)**
- Environment (Verified): dark chocolate 46.65 kg CO₂e/kg. The stage split shows land use 25.8, farm 6.7, losses 12.9 (OWID / Poore & Nemecek).
- Value chain: farmers get ~6% of a bar's final value (ONE Insider, 2025, attributing Fairtrade). **Illustrative** until the primary source is opened. Ghana and Côte d'Ivoire produce >60% of cocoa but keep <6% of global industry value (Cocoa Barometer 2025, search result).
- Pass-through example (Verified): Milka 90 g bar, cocoa cost +22¢ vs retail +50¢ (Chocolate Scorecard).
- India GST: chocolate 18% → 5% from 22 Sept 2025 (PIB list via secondary sources; confirm in Notification 9/2025).
- Driver: cocoa price (Pink Sheet, to confirm).

**2. Smartphone (generic flagship)**
- Published estimate (Illustrative / third-party): iPhone 16 Pro Max 256 GB BOM ≈ $485 vs $1,199 US price; display $80 and rear camera $80 (~16% each); chip $45 (TD Cowen via AndroidHeadlines, 2 Oct 2024).
- Environment (Verified): iPhone 17 256 GB is 55 kg CO₂e lifecycle (Apple PER, Sept 2025, search result; open the PDF to confirm).
- India customs: BCD on phones cut 20% → 15% in Budget 2024‑25 (search result; current rate **to verify**); some component duties set to nil from July 2026 until 31 Mar 2029 (Digit, 9 Jul 2026).
- India GST on phones: **Unavailable**; not found in this research.
- Assembly, logistics and retail margins: **Unavailable** (not disclosed).

**3. Cotton T-shirt**
- Factory/import price (Verified): EU average import price 2025 USD 2.67; from Bangladesh USD 2.06 (Public Eye + CCC, 21 May 2026).
- Retail split (Illustrative, 2012): €29 shirt, with retailer ~60%, brand 12%, materials 12%, transport 8%, intermediaries 4%, factory 4%, overheads 1% (CCC graphic via Ethical Consumer / Statista, search result).
- India GST (Verified, secondary): apparel ≤ ₹2,500 taxed 5%, > ₹2,500 taxed 18% from 22 Sept 2025.
- Environment: LCA figures vary widely by boundary; **Unavailable** until one study is opened and its scope recorded.
- Driver: cotton price (Pink Sheet, to confirm); USD/INR.

**4. Sneakers (generic branded, $100)**
- Illustrative (2014): ~$28.50 cost to Nike, $50 wholesale, $4.50 Nike profit after SG&A and tax, implied $50 retailer share (Complex, 16 Dec 2014, from Portland Business Journal and a Nike staff presentation).
- India GST: footwear follows the ₹2,500 threshold (5%/18%) per secondary sources; **verify**.
- Environment: **Unavailable**.

**5. Electric car (battery focus)**
- Verified: 2025 average Li-ion pack price $108/kWh; BEV packs $99/kWh; LFP $81, NMC $128; China $84/kWh (BNEF, 9 Dec 2025).
- Verified (search result): global average battery prices fell 8% in 2025; GEVO 2026 is CC BY 4.0 (IEA).
- Calculated estimate: pack cost = pack kWh × $/kWh. The pack size must be sourced or labelled Illustrative.
- Share of battery in total vehicle cost: **Unavailable** (no IEA figure found).
- Lithium price: **Unavailable** (free source not found).
- Drivers: copper and aluminium (Pink Sheet), USD/INR.

**6. Cup of coffee**
- Environment (Verified): coffee 28.53 kg CO₂e/kg; losses 11.47 and farm 10.75 are the largest stages (OWID).
- Farmer share 7–15% of a cup's retail value (University of Melbourne Pursuit, search result; page refused fetch).
- Fairtrade Minimum Price for washed Arabica: $1.80/lb from 1 Aug 2023 (Fairtrade, search result).
- Farmers get ~1/6 of the Fairtrade premium (Naegele 2020, World Development, via DIW listing, search result).
- Driver: coffee price (Pink Sheet, to confirm).

**7. One litre of milk (India)**
- Farmer share: "about 80-85 per cent of the rupee spent by the consumer" (GCMMF/Amul COO Jayen Mehta, Rural Voice, 25 Jun 2022). Verified *as a claim*, **Low confidence** (self-reported, not audited). An RBI study found 28–78% across produce types (Business Standard, search result).
- GST: UHT milk to nil from 22 Sept 2025 (secondary); fresh-milk status to verify in Notification 10/2025.
- Environment: 3.15 kg CO₂e per **kg** (OWID). Converting to per litre needs a sourced density, so that figure is Calculated.

**8. One litre of cooking oil (India: palm, soybean, sunflower)**
- Duties (Verified): crude oils BCD 20% → 10% (May 2025, News On Air); then from 24 Sept 2026 crude palm/soy BCD 10% → 5% (effective 16.5% → 11%), crude sunflower nil (effective 5.5%), refined palm/soy 32.5% → 27.5%, refined sunflower 22.5% (Business Today, 24 Sept 2026; get the notification number).
- GST: edible oils at 5% (secondary; verify).
- Environment (Calculated, sum of OWID stage values): palm ≈ 7.3, soybean ≈ 6.3, sunflower ≈ 3.6 kg CO₂e/kg.
- Drivers: veg-oil prices (Pink Sheet, to confirm), USD/INR. This is the best live "duty slider" demo.

**Also in MVP:** 6 archetype pages; compare view; ₹100 waterfall; simulator; journey map (static SVG per object); sources page; methodology page; changelog; print stylesheet; GitHub Issue forms plus mailto for corrections ("evidence URL" field required).

## 13. Non-goals (MVP)

User accounts; brand-specific margin claims; live scraping; AI-generated content; paid or keyed APIs at runtime; barcode scanning; user-submitted prices; ads or tracking beyond privacy-friendly counts; covering every product; real-time freight feeds; a mobile app.

## 14. Measurable acceptance criteria

1. 100% of displayed figures have `label`, ≥1 source URL with access date, `year_of_data` and `checked_on`. CI fails otherwise.
2. 0 figures labelled Verified whose source quote is missing from the dataset record.
3. Each of the 8 objects shows all standard stages; every stage without data renders as Unavailable with a reason.
4. Every Calculated figure displays its formula and inputs; reviewers can recompute 100% of them by hand.
5. Simulator output is always a range plus the Illustrative label; the formula is visible without extra clicks.
6. Core pages work with JavaScript disabled (breakdown table and sources); sliders are progressive enhancement.
7. No runtime dependency on any keyed or paid API. With the network off after load, all object pages still render from the build snapshot.
8. FX and commodity snapshots show their date; anything past its freshness window shows the stale stamp.
9. Lighthouse (mobile): Performance ≥ 90, Accessibility ≥ 95; charts have text/table equivalents; colour is not the only carrier of the label (pattern + text).
10. Search: all 8 objects found by ≥3 synonyms each (for example, "tee", "t shirt", "cotton shirt"); unknown queries land on an archetype or the request flow, never a blank page.
11. User input (search, sliders, URL params) is never inserted as HTML; slider values are clamped.
12. Corrections: Issue form and mailto both work; the changelog records every number change with date and reason.

## 15. Sources (all accessed 2026-12-24)

Competitors and product evidence
- https://www.statista.com/chart/34514/breakdown-of-the-retail-price-of-a-t-shirt (search result)
- https://www.ethicalconsumer.org/fashion-clothing/fashion-supply-chains (search result; page timed out)
- https://cleanclothes.org/news/2026/fashions-secret-pricing-workers-suffer-as-brands-defy-inflation-for-decades
- https://www.publiceye.ch/fileadmin/img/Mode/2026_Squeezed_Dry/PE_Report_CCC-Pricing_5-26_E.pdf (search result)
- https://apps.npr.org/tshirt
- https://ourworldindata.org/grapher/ghg-per-kg-poore and `.csv`, `.metadata.json`
- https://ourworldindata.org/grapher/food-emissions-supply-chain.csv
- https://owid-docs.readthedocs.io/projects/etl/api/chart-api/
- https://oec.world/en/plans · https://oec.world/zh/subscription (search results) · https://oec.world/en/resources/terms (403)
- https://comtradewiki.azurewebsites.net/?p=78 (search result)
- https://wits.worldbank.org/witsapiintro.aspx (search result)
- https://www.androidheadlines.com/2024/10/iphone-16-pro-maxs-bom-reveals-a-manufacturing-cost-of-485.html
- https://www.counterpointresearch.com/report/bom-analysis-for-apple-iphone-16-pro-max (search result)
- https://www.apple.com/environment/pdf/products/iphone/iPhone_17_PER_Sept2025.pdf (search result)
- https://www.complex.com/sneakers/a/brendan-dunne/how-much-it-costs-nike-to-make-a-100-shoe
- https://pursuit.unimelb.edu.au/articles/how-much-of-your-$6-coffee-actually-reaches-the-farmer (search result; 403)
- https://www.fairtrade.org.uk/?p=4592 (search result)
- https://www.diw.de/de/diw_01.c.791606.de/publikationen/externe_referierte_aufsaetze/2020_0000/where_does_the_fair_trade_money_go__how_much_consumers_pay_e___ade_coffee_and_how_this_value_is_split_along_the_value_chain.html (search result)
- https://insider.one.org/p/chocolates-bitter-truth
- https://chocolatescorecard.com/state-of-cocoa
- https://www.publiceye.ch/fileadmin/doc/Schokolade/2025-Cocoa-Barometer-The-Way-Forward.pdf (search result)
- https://eng.ruralvoice.in/dairy-farmers-in-india-get-about-80-85-per-cent-of-the-rupee-spent-by-the-consumer-says-jayen-mehta
- https://www.business-standard.com/article/economy-policy/why-milk-scores-over-other-produce-in-fetching-the-farmer-a-better-price-120101401000_1.html (search result)
- https://about.bnef.com/insights/clean-transport/lithium-ion-battery-pack-prices-fall-to-108-per-kilowatt-hour
- https://iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries (search result; 403)
- https://www.visualcapitalist.com/money-spent-different-income-groups/ (search result)

India tax and duty
- https://www.pib.gov.in/PressReleasePage.aspx?PRID=2168426 (search result) · https://pib.gov.in/PressReleasePage.aspx?PRID=2164586 (403)
- https://www.business-standard.com/economy/news/new-gst-rate-cut-what-gets-cheaper-expensive-5-18-percent-125092200215_1.html (search result)
- https://www.caclubindia.com/notice_circulars/notification-no-9-2025-central-tax-rate-dated-17th-september-2025-revised-gst-rates-on-intra-state-supply-of-goods-11493.asp (search result)
- https://www.newsonair.gov.in/centre-reduces-basic-custom-duty-on-crude-palm-oil-crude-soyabean-oil-and-crude-sunflower-oil-to-10-to-bring-down-retail-prices
- https://www.businesstoday.in/latest/economy/story/govt-cuts-customs-duty-on-edible-oil-ahead-of-festive-season-557539-2026-09-24
- https://www.digit.in/news/general/your-next-smartphone-purchase-may-be-cheaper-after-governments-import-duty-cut.html
- https://telanganatoday.com/centre-cuts-customs-duty-on-mobile-phones-components-to-15-pc-industry-upbeat (search result)

Data APIs and terms
- https://frankfurter.dev/ · https://api.frankfurter.dev/v1/latest?from=USD&to=INR
- https://datahelpdesk.worldbank.org/knowledgebase/articles/889392-about-the-indicators-api-documentation
- https://api.worldbank.org/v2/country/IND/indicator/FP.CPI.TOTL.ZG?format=json&mrv=3
- https://www.worldbank.org/en/research/commodity-markets · https://datacatalog.worldbank.org/public-licenses
- https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx (link seen on page; not parsed)
- https://www.fao.org/statistics/highlights-archive/highlights-detail/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier/en (search result)
- https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/
- https://fred.stlouisfed.org/docs/api/api_key.html (search result)
- https://www.drewry.co.uk/supply-chain-advisors/supply-chain-expertise/world-container-index-assessed-by-drewry
- https://www.freightos.com/freightos-data-terms-conditions/ (search result) · https://balticexchange.com/en/site-services/data-policy.html (search result)

Libraries (npm registry "latest")
- https://registry.npmjs.org/astro/latest · /vite/latest · /d3/latest · /d3-sankey/latest · /@observablehq/plot/latest · /echarts/latest · /minisearch/latest · /fuse.js/latest · /pagefind/latest · /dompurify/latest

## 16. Open verification tasks before launch
1. Parse the Pink Sheet XLS and confirm series for cocoa, coffee, cotton, palm/soy/sunflower oil.
2. Read Notifications 9/2025 and 10/2025 (and later amendments) for the GST rates of each launch object by HSN.
3. Get the CBIC notification number for the 24 Sept 2026 edible-oil duty change, and the current BCD on phones.
4. Open the Apple PER PDF, the Cocoa Barometer 2025, the IEA GEVO battery chapter and one T-shirt LCA by hand, and record quotes.
5. Confirm CORS for OWID CSV endpoints (not verified; plan is build-time snapshot regardless).

---

## 17. Addendum (2026-12-24, later the same day): from 8 objects to any product

The owner changed the scope after this document was written. The decisions below supersede sections 7, 9 and 13 where they conflict.

1. **Live data at runtime.** Frankfurter v2 (FX) and the World Bank Indicators API (CPI) are fetched in the browser. Neither needs a key, and both send CORS `*` (checked with curl). Every value is stamped "Live" or "Snapshot · as of <date>". Committed snapshots are the fallback. A weekly GitHub Actions cron refreshes FX, CPI and the Pink Sheet.
2. **Layered estimation engine for any product.** Search accepts any product. For each stage of the price, the engine takes the best available layer:
   - (a) curated dossier figures in `data/ledger/`;
   - (b) live product data: Open Food Facts ingredients × Pink Sheet prices, Wikidata facts, and page-verified facts and India shopping prices from the AI gateway;
   - (c) industry baselines in `data/industry/`, built from India's Supply and Use Tables (MoSPI), US BEA input-output and margin tables, and US EPA USEEIO;
   - (d) Unavailable.

   The UI shows the layer for every stage. This replaces the "archetype pages with only Unavailable figures" idea in section 7. Archetype keyword lists remain as a fallback map from a query to a product group.
3. **AI is allowed where it helps.** This changes section 11 #12 and section 13. The site works fully without AI. When the shared Supabase gateway is configured, it identifies products from text, photos or barcodes. AI output is labelled "AI guess, not verified" and Illustrative. A gateway fact becomes Verified only when the gateway re-fetched the cited page and found the quote and value on it. Photos are resized in the browser, and the privacy notice says free AI tiers may use inputs to improve their services.
4. **Stack.** Astro 7 + TypeScript + Svelte 5 islands. Reasons are in `BUILD_LOG.md`.
5. **Verification outcomes for section 16** are recorded in `BUILD_LOG.md`. The notes and government texts are in `research/verification-notes/`.
6. **Editorial assumptions.** A figure that is our own stated assumption (for example "FX share of Indian milk ≈ 0%") may stand without an outside source only if it is labelled Illustrative and its notes say it is an assumption.
