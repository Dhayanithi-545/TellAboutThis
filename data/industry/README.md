# Industry baseline (`data/industry/`) and GST table (`data/tax/gst.json`)

These files hold a sourced fallback breakdown for any product. Every figure is labelled `calculated` and is an
**industry average, not this exact product**. Nothing here is typed in by hand. Scripts in `scripts/industry/`
download the source tables and compute every number, and each record's `locator` names the sheet, column and rows.

## Files

| File | What it holds |
|---|---|
| `<group-id>.json` (159 files) | One product group: `{id, name, parent, keywords, hsn, mapping, notes, records[]}`. `records` use the ledger `FigureSchema` (`src/lib/schema.ts`). |
| `categories.json` | Maps keywords (English, Indian English/Hinglish, brands) to groups. Also maps Open Food Facts category tags and Wikidata QIDs to groups. |
| `../tax/gst.json` | GST rate rows: `{hsn, description, gst_rate, bcd_rate, conditions, groups, source, quote, locator, notification, accessed, checked, label, notes}`. |

To rebuild, run from the repo root (Python 3.10+ with `openpyxl`, plus `curl`):

```
python -I scripts/industry/sources.py          # download raw tables to scripts/industry/.cache (gitignored)
python -I scripts/industry/build_tax.py        # data/tax/gst.json (rates feed the price model)
python -I scripts/industry/build_industry.py   # data/industry/<group>.json
python -I scripts/industry/build_categories.py # data/industry/categories.json
```

Set `ACCESSED_DATE=YYYY-MM-DD` to pin the `accessed`/`checked` stamps.

## Sources and licences

| Source | Year | Used for | Licence |
|---|---|---|---|
| MoSPI (NSO) **Supply and Use Tables 2023-24 and 2022-23**: 155 products × 67 industries, current prices, ₹ crore ([landing](https://www.mospi.gov.in/supply-use-tables)) | 2023-24, 2022-23 | India cost structure by industry (Use table); trade & transport margins and product taxes by product (Supply table) | MoSPI website copyright policy: reproduction allowed free of charge with the source acknowledged and no misleading use. Data republished on data.gov.in falls under GODL-India. |
| US BEA **Use table (Supply-Use framework), 2017 detail** (402 industries) and **Supply table 2017** (`AllTablesSUP.zip`) | 2017 | US comparison cost structure (range) | US federal work, public domain; please cite BEA |
| US BEA **Margins, Before Redefinitions, 2017 detail** | 2017 | Wholesale / retail / transport margin split, using household (PCE, `F01000`) purchases | public domain |
| US EPA **Supply Chain GHG Emission Factors v1.3 by NAICS-6** (USEEIO v2.0 based; DOI 10.23719/1531143) | 2024 release; kg CO2e per 2022 USD | `co2e_per_usd` | public domain (US federal work) |
| CGST **N/N 9/2025-CT(R)** (rate schedules) and **N/N 10/2025-CT(R)** (nil rates), 17 Sep 2025, in force 22 Sep 2025. Full text in `research/verification-notes/gov-texts/` | 2025 | GST rates | Government of India legal text (public) |
| Open Food Facts categories taxonomy | live | OFF tag → group | ODbL 1.0 |
| Wikidata (wbsearchentities) | live | QID → group | CC0 |

EXIOBASE 3 was considered but not used. It is CC BY-SA 4.0, so derived data would have to be re-licensed share-alike, and its raw downloads are several GB. The MoSPI SUT already gives an India-specific table.
OECD ICIO was not needed, since MoSPI covers India and BEA covers the detail split.

## How stage shares are derived

1. **Producer cost structure** (records `cost-*`, stage `context`): for the group's MoSPI industry column we take each
   input row and each value-added row as a share of industry output at **basic prices**. Output = intermediate use + GVA (income approach).
   - materials = goods inputs: product Sl. 1-41, 45-126, excluding energy. For food, beverage, soap/cosmetics and pharma groups, paper (Sl. 80) and plastic (Sl. 84) products are split out as a *packaging proxy*.
   - energy = coal, crude, natural gas, petroleum products, electricity, gas (Sl. 42-44, 85, 128, 129).
   - transport inputs = Sl. 135-140. services = all other service rows plus CIF/purchase adjustment rows.
   - labour = compensation of employees. depreciation = consumption of fixed capital. net production taxes = production taxes less subsidies.
   - operating surplus = operating surplus / mixed income. **In India this includes the income of self-employed producers**, part of which is really their own labour.
   - The same split is computed from the BEA 2017 detail Use table. BEA's gross operating surplus includes depreciation.
   - Inputs in both tables are valued at purchasers' prices, so they include the taxes and margins paid on inputs.
2. **Margins on the way to the shop**:
   - Scenario A: the MoSPI Supply table's *Trade and Transport Margins* / (supply at basic prices + imports). This is an average over **all** buyers of the product, so it is low for consumer goods. It is split into wholesale/retail/transport in the BEA PCE proportions.
   - Scenario B: BEA 2017 household (PCE) margins for the matching commodities: wholesale, retail and transport as % of producers' value. If households buy less than 10% of the commodity (cement, steel, motors, pumps), all-use margins are used instead. `mapping.bea_margin_basis` says which.
3. **Retail price** with producer basic value = 1: `R = (1 + m_w + m_r + m_t) × (1 + g)`, where `g` is the GST rate of the first `gst.json` row that lists the group.
   - `share_of_retail_price` for each stage:
     - raw-materials = materials / R
     - packaging = packaging / R
     - manufacturing = (labour + energy + services + net production taxes + depreciation) / R
     - brand = operating surplus / R
     - transport = (transport inputs + m_t) / R
     - wholesale = m_w / R
     - retail = m_r / R
     - taxes = g / (1 + g)
   - `low`/`high` = min/max over 3 cost sources (MoSPI 2023-24, MoSPI 2022-23, BEA 2017) × 2 margin scenarios.
   - `value` = MoSPI 2023-24 costs with the mean of the two scenarios' margins.
   - Stage `value`s sum to about 100%. Low/high bounds do not.
4. **Carbon**: `co2e_per_usd` is EPA's "Supply Chain Emission Factors with Margins" for the USEEIO code(s) of the group's BEA industries. A single code is labelled `verified` and quotes the CSV row; several codes give their mean, labelled `calculated`. Apply it to a USD price. It reflects US supply chains: Indian goods made on a coal-heavy grid are likely more carbon-intensive. Use-phase emissions (fuel, electricity) are excluded.

### Basic vs purchaser price, and combining with GST

- *Basic price* is what the producer receives, excluding product taxes.
- *Producer price* adds product taxes invoiced by the producer.
- *Purchaser (shelf) price* adds trade and transport margins and any non-deductible taxes.
- GST is charged on the transaction value at each stage, but input tax credit means the consumer bears GST once, on the final price. So the tax share of a GST-inclusive price is `rate / (100 + rate)`.
- The shares above already assume the group's GST rate, stored in each record's `assumed_gst_rate`. If the app applies a different statutory rate (for example apparel above ₹2,500 at 18%), rescale the non-tax stages by `(1 + g_assumed) / (1 + g_actual)` and recompute taxes.
- Cess (tobacco, some cars), state excise/VAT (alcohol, petrol, diesel, ATF) and customs duty are not modelled in the shares.

## GST table rules

- The rate comes from which schedule of N/N 9/2025 holds the quoted description line: CGST rate × 2 = GST (Sch I 5%, II 18%, III 40%, IV 3%, VII 28%). Rows marked `N:` are nil rates under N/N 10/2025.
- `quote` is the exact gazette line, and `locator` gives the line number in the saved text.
- Caveat: the PDF-to-text extraction of N/N 9/2025 misaligns the S.No/HSN column against the description column on many pages. Where the quote is an S.No/HSN line, `notes` says so.
- `label: illustrative` marks:
  - the residual Schedule II entry (auto parts 8708)
  - rows touched by later amendments not reviewed in full: N/N 01/2026 (2202 beverages), N/N 02/2026 (fertilisers, tyres)
  - rows whose HSN could not be matched in that schedule's HSN column.
- Customs: `bcd_rate` is filled only where verified:
  - crude edible oils, N/N 31/2026-Customs: soy 5%, palm 5%, sunflower nil
  - mobile phones 15% (PIB PRID 2035581).
- Effective import duty also needs AIDC/SWS (see `research/verification-notes/README.md`).

## Key caveats

- **Granularity**: MoSPI industries are broad. For example, "other food products" covers chocolate, sugar, bakery, tea/coffee processing and snacks, and one transport-equipment industry covers cars, two-wheelers and bicycles. `mapping.india_fit = "broader"` marks these, and they get `confidence: low`. No table separates EVs from ICE vehicles, or electric from petrol two-wheelers.
- **Brand/IP rents** are booked wherever the brand owner records them. For phones and laptops much of the brand margin sits outside the Indian assembly industry.
- **Jewellery**: gold/diamond value dominates real prices, but MoSPI's "Other Manufacturing" mixes in toys and sports goods, so raw-materials is understated.
- **Margins**: MoSPI's margin is an all-buyer average. BEA PCE margins are US retail structures. The truth for an Indian shop is usually between the two, which is why ranges are wide.
- Data years: MoSPI 2022-23 and 2023-24, BEA 2017, EPA 2022 USD.
