# Tell About This: the Price of Everything

An interactive atlas of the hidden economics behind everyday products. Search or photograph a product and follow its money from raw material to your hands: who earns what at each stage, what moves the price (commodities, the rupee, fuel, supply shocks), its environmental footprint, and what nobody discloses.

**Live demo:** https://dhayanithi-545.github.io/TellAboutThis/ (deploys from `main` via GitHub Pages)

## The problem

Price breakdowns online are usually a single, decade-old infographic. Or they quietly present guesses as facts. Factory costs and brand margins are almost never public. This site shows what is public, calculates what can be calculated from public inputs, and says plainly what is unknown.

## The data model: four labels on every figure

| Label | Meaning | Drawn as |
|---|---|---|
| **Verified data** | A named source states the number for this scope. We opened the page and recorded the exact quote. | solid |
| **Calculated estimate** | Derived by a formula, shown on the page, from other recorded figures | outline |
| **Illustrative scenario** | A plausible, dated or hypothetical case that teaches the mechanism | hatched |
| **Unavailable information** | No public, reusable figure exists. The gap is shown along with the reason | dashed, empty |

Each record carries:

- value or range, unit and currency
- label and confidence
- source (title, publisher, URL)
- the quote or table locator
- access date, checked date and notes

The build fails if any of these is missing. Labels are never shown by colour alone.

## Three layers, best first

1. **Curated dossiers** (`data/ledger/`): 8 launch objects with 262 hand-checked figures.
   - Objects: chocolate bar, smartphone, cotton T-shirt, sneakers, electric car, cup of coffee, litre of milk (India), litre of cooking oil (India).
2. **Product data**, fetched live in the browser:
   - Open Food Facts: ingredients and net weight, costed against World Bank commodity prices.
   - Wikidata: manufacturer, mass, battery.
   - Optional AI gateway: identification, facts and India shopping prices.
     - A gateway fact counts as Verified only when its quote was found on the re-fetched page.
     - Everything else from the gateway is labelled "AI guess, not verified".
3. **Industry baselines** (`data/industry/`): 159 product groups.
   - Stage shares come from India's Supply and Use Tables (MoSPI), US BEA input-output and margin tables, and US EPA USEEIO emission factors.
   - GST comes from the CGST rate notifications (`data/tax/gst.json`).
   - These are always labelled "industry average, not this exact product".

Each stage uses the best layer available. Every breakdown says where its stages came from, for example "6 stages from our curated dossier, 3 unavailable".

## Features

- A "Where your ₹100 goes" waterfall with:
  - uncertainty bands
  - label patterns
  - a layer badge and a source drawer per stage
  - scaling to the price you paid
- Scrollytelling journey from raw material to customer, showing the value added at each stop.
- Price-driver simulator.
  - Formula: `Δretail% ≈ Σ share × Δinput% × pass-through`, then GST is re-applied.
  - The output is always a range and always labelled Illustrative.
  - Defaults come from real data: the 12-month Pink Sheet commodity change and the USD/INR change.
- Compare any two dossiers or product groups on one scale.
- Explore any product by text or photo, with a category picker and a "request this product" option.
- Story mode for the T-shirt and the chocolate bar. Every number in the text is pulled from the ledger by id.
- Price-drivers page: five years of commodity prices, USD/INR history, and live inflation (World Bank).
- Live FX via Frankfurter, with a "Live / Snapshot · as of" stamp. The currency switcher offers INR, USD and EUR.
- Sources, Methodology and Changelog pages, and a print stylesheet.
- Core pages work with JavaScript off. The layout is mobile-first and has no horizontal scroll at 360 px.

## Stack

- Astro 7 (static output) with TypeScript.
- Svelte 5 islands for the interactive parts: waterfall, journey, story, simulator, compare, explorer, search.
- d3-scale and d3-shape for the SVG charts.
- MiniSearch for search.
- Zod for dataset validation.
- Self-hosted fonts: Fraunces, Instrument Sans, IBM Plex Mono.
- No runtime keys. The AI gateway is optional and uses a public publishable key.

## Run, build, test (fresh clone)

```bash
npm ci
npm run dev            # http://localhost:4321/TellAboutThis/
npm run validate       # dataset schema check (fails on any incomplete figure)
npm test               # unit tests (vitest)
npm run build          # static site in dist/
PW_CHANNEL=msedge npm run test:e2e   # Playwright against the built site (any installed Chromium channel)
```

Node 22+ is required (24 recommended). Optional build-time env (see `.env.example`):

- `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY`: enable the AI gateway. Without them, photo search and live prices are hidden.
- `PUBLIC_CONTACT_EMAIL`: adds an email route for requests and corrections.

## Refreshing data snapshots

```bash
npm run snapshot       # Frankfurter FX, World Bank CPI, World Bank Pink Sheet -> data/snapshots/*.json
```

- `.github/workflows/refresh-data.yml` runs this every Monday, commits any changes and redeploys.
- The site always renders from the committed snapshots.
- Browsers upgrade FX and inflation to live values when the APIs answer.

## Corrections

Use the issue forms:

- **Correction**: an evidence URL and an exact quote are required.
- **Request a product**

Accepted changes are logged on the public Changelog page with date and reason.

## Data credits and licences

- **World Bank**: Commodity Price Data (Pink Sheet) and World Development Indicators. CC BY 4.0.
- **Our World in Data**: Poore & Nemecek (2018) food footprints. CC BY 4.0.
- **IEA**: Global EV Outlook 2026. CC BY 4.0.
- **Frankfurter**: open-source API serving ECB and central-bank reference rates.
- **MoSPI** Supply and Use Tables: reproduced with acknowledgement under the GIGW policy. **US BEA** and **US EPA USEEIO** are US government works.
- **Indian government**: CGST rate notifications 9/2025 and 10/2025 and customs notifications. Public legal texts.
- **Open Food Facts**: ODbL. Queried live and not stored in our dataset. **Wikidata**: CC0.
- Third-party research and news figures appear as short, attributed quotations. Examples: FAO/BASIC, Public Eye/Clean Clothes Campaign, BNEF, TD Cowen via AndroidHeadlines, Complex.

Licences for this project:

- **Code**: MIT (see `LICENSE`).
- **Dataset** (our ledgers, labels and notes): CC BY 4.0. It is compatible with the CC BY sources above. Third-party quotations remain under their owners' terms.

## Limits

- Coverage:
  - 8 curated dossiers.
  - Other products get industry averages, which can differ a lot from a specific brand.
  - Indian coverage in Open Food Facts and Wikidata is partial.
- Staleness:
  - Taxes and prices change. Every figure shows its checked date.
  - Snapshots refresh weekly. The Pink Sheet itself is monthly.
- Proxies and dated sources:
  - US margin and emission factors are used as proxies where India publishes none, and this is stated on each figure.
  - Some value-chain splits come from single, dated studies, so they are labelled Illustrative.
- The phone basic customs duty of 15% (Budget 2024) is unconfirmed for today on a primary page.

## Next steps

- More curated dossiers, starting with the most-requested products.
- India mandi and WPI series as additional drivers.
- A shareable breakdown card that burns in the label and source.
- Lighthouse budget checks in CI.

See `BUILD_LOG.md` for decisions, test results and history, and `RESEARCH_AND_PRODUCT_DECISIONS.md` for the research.
