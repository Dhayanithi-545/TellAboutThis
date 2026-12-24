# Figure ledger (`data/ledger/`)

One JSON file per launch object. Each file is an array of **figure records**. Every number shown for an object comes from a record here, and every record carries its source, the exact quote, the date it was checked and one of four labels.

All sources were opened on 2026-12-24 (`accessed` and `checked`).

## Record format

```json
{
  "id": "choc-farmer-share-barometer",
  "object": "chocolate-bar",
  "stage": "raw-materials | processing | manufacturing | packaging | transport | taxes | wholesale | retail | brand | environment | driver | context",
  "metric": "share_of_retail_price | gst_rate | vat_rate | cost_share_commodity | cost_share_fx | cost_share_freight | cost_share_disruption | typical_retail_price | <plain-English description>",
  "value": 5.5, "low": 5, "high": 6,
  "unit": "% | USD per kg | kg CO2e per kg | INR per litre | ...",
  "currency": "INR | USD | EUR | none",
  "label": "verified | calculated | illustrative | unavailable",
  "confidence": "high | medium | low",
  "source": { "title": "", "publisher": "", "url": "", "year": 2025 },
  "quote": "exact sentence from the source containing the number",
  "locator": "page / table / section",
  "accessed": "2026-12-24",
  "checked": "2026-12-24",
  "formula": "{record-id} * {other-id}   (calculated records only)",
  "series": "Pink Sheet series name (driver records, optional)",
  "geography": "India | global | France | ...",
  "year_of_data": 2025,
  "industry": "chocolate-confectionery | phones | apparel | footwear | motor-vehicles-ev | coffee | dairy | edible-oils",
  "notes": "Industry map: <industry>. Scope caveats, why a figure was downgraded, why data is unavailable."
}
```

Conventions the app relies on:
- **Waterfall:** `metric: "share_of_retail_price"`, `unit: "%"`, one record per stage. A stage with no record, or with an `unavailable` record, renders as Unavailable. Component records that should not be stacked use other metrics (for example `share_of_retail_price_component`, `share_of_retail_price_incl_vat`).
- **Taxes:** `metric: "gst_rate"` (India) or `"vat_rate"` (comparison country). `gst_rate_above_threshold` holds the 18% rate for apparel and footwear above Rs 2,500. Authoritative rates live in `data/tax/`. The ledger keeps them for the dossier view, with the notification quote.
- **Drivers:** `stage: "driver"`, `metric: cost_share_*`, `unit: "% of pre-tax price"`, optional `series`. Commodity price records (Pink Sheet, Nov 2026) are also `stage: "driver"`, with descriptive metrics.
- **Calculated:** `formula` uses `{record-id}` references and plain numbers only, so it can be recomputed. Every value was checked against its formula (within 2%) by the build script.
- **Range-only figures:** "more than 60%" is stored as `low: 60`. "Less than 6%" is stored as `high: 6`.
- `typical_retail_price` gives one price anchor per object for scaling (`unavailable` for the electric car; see its notes).

## Label rules

| Label | Rule used here |
|---|---|
| **verified** | The number appears on a page or document that was opened during this pass, and `quote` holds the sentence (or table row) containing it. Secondary reporting (a newspaper quoting a study) is allowed, but the record says so and confidence is lowered. Third-party estimates (e.g. a TD Cowen BOM) are verified *as that party's estimate*, not as our claim. |
| **calculated** | Derived by `formula` only from other records in the same file. It inherits the weakest confidence of its inputs. |
| **illustrative** | The number is real but should not be presented as current fact. Reasons: the data is more than 5 years old (CCC 2012 T-shirt, Nike 2014 sneaker, FAO/BASIC 2018 chocolate, NPR 2013 shipping); it is a one-off example (Squeezed Dry FOB costing); it was seen only in a search snippet (Unimelb 7-15% coffee, RBI 28-78% milk); the label-to-value mapping is uncertain (Apple PER pie chart); or one input is an explicit assumption (0.92 kg/L oil density, all components priced in USD). The reason is in `notes`. |
| **unavailable** | `value`, `low` and `high` are null. `notes` explain why: not disclosed (factory, assembly, distributor and retail margins), paywalled (teardown reports), not separated in any public study (packaging), or blocked from fetching with no alternative source. |

Confidence is a separate axis. For example, Amul's 80-85% farmer share is verified as a quote but has low confidence because it is self-reported.

## Shared sources

- **World Bank Pink Sheet**, `CMO-Historical-Data-Monthly.xlsx`, updated 2 Dec 2026. Parsed directly, latest month 2026M11. Confirmed series: Cocoa, Coffee Arabica, Coffee Robusta, Cotton A Index, Palm oil, Soybean oil, Sunflower oil, Crude oil average, Copper, Aluminum, Nickel, Rubber RSS3, Sugar (closes research-doc check 16.1).
- **OWID / Poore & Nemecek (2018)**, `ghg-per-kg-poore.csv` and `food-emissions-supply-chain.csv`, CC BY 4.0. Data year 2010.
- **India GST**: N/N 9/2025-CT(R) and 10/2025-CT(R) (CBIC taxinformation links from the PIB FAQ). Amendments 01/2026 and 02/2026 were checked and do not affect these entries (check 16.2).
- **Edible-oil BCD**: N/N 31/2026-Customs, 23 Sep 2026 (check 16.3). Phone BCD 15%: PIB 2035581 (Budget 2024-25). That the rate was still 15% in Dec 2026 is not confirmed (check 16.3, partly open).
- **Apple iPhone 17 PER**, **Cocoa Barometer 2025**, **IEA GEVO 2026 battery chapter**, and a **T-shirt LCA** (Forfora et al. 2026, MDPI Sustainability) were opened and quoted (check 16.4).
- **FX**: Frankfurter, USD 1 = INR 92.85 (2026-12-23).

## Per-object summary

| Object | Records | Verified | Calculated | Illustrative | Unavailable |
|---|---|---|---|---|---|
| `chocolate-bar` | 43 | 20 | 2 | 16 | 5 |
| `cotton-tshirt` | 35 | 16 | 2 | 13 | 4 |
| `smartphone` | 31 | 18 | 2 | 3 | 8 |
| `sneakers` | 27 | 11 | 1 | 9 | 6 |
| `electric-car` | 36 | 22 | 3 | 0 | 11 |
| `cup-of-coffee` | 28 | 21 | 1 | 2 | 4 |
| `litre-of-milk` | 26 | 16 | 2 | 2 | 6 |
| `cooking-oil` | 36 | 22 | 5 | 2 | 7 |
| **Total** | **262** | **146** | **18** | **47** | **51** |

Notes by object:
- **chocolate-bar**: The waterfall comes from FAO/BASIC 2018 (France, milk chocolate), which is illustrative for age. Farmer share is verified at 5-6% (Cocoa Barometer 2025) and 6% (ONE). Milka pass-through (cocoa +22c vs retail +50c) is verified. India GST is 5%. Packaging, wholesale and brand are unavailable separately.
- **cotton-tshirt**: Factory-gate prices are verified from Squeezed Dry 2026 (EU import USD 2.67, Bangladesh USD 2.06, 61% from Bangladesh). The retail waterfall is CCC 2012 via Statista (illustrative). The LCA is verified (14.1 kg CO2e/kg cradle-to-gate, about 2.3 kg per 165 g shirt, calculated).
- **smartphone**: The BOM is a third-party estimate (USD 485 vs USD 1,199) quoted as such. India ASP is USD 282 (IDC 2025). GST is 18%. Assembly, logistics, distribution and retail margins are unavailable (not disclosed). Apple PER total is verified at 55 kg, but the stage split is illustrative.
- **sneakers**: The only public price split is from 2014 (illustrative). GST is 5%/18% at Rs 2,500. The environment figures are one brand's self-reported LCA plus the 2012 MIT estimate (illustrative).
- **electric-car**: BNEF pack prices and IEA pack sizes are verified, so pack cost per car is calculated. The battery share of the car price, all margins and an India average EV price are unavailable.
- **cup-of-coffee**: The waterfall is for packaged coffee in Germany (Grounds for Sharing 2024, via Fresh Cup). The cafe-cup split is not public, and the 7-15% cup farmer share is illustrative (page blocked).
- **litre-of-milk**: Farmer share of 80-85% is verified but low confidence (self-reported). Everything downstream is only available as one combined share. GST is nil.
- **cooking-oil**: Notification-level duties are verified. Retail price is from one local market (low confidence). The commodity cost share (about 85%) is illustrative because it assumes an oil density.

## Rebuilding

The records were generated from per-object spec files with a validator. The validator enforces quote and URL for verified, null values for unavailable, formula for calculated, unique ids and resolvable formula references, and it recomputes formulas. To add a figure, add a record by hand that follows the format above, and re-open its source.
