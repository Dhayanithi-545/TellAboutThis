# Verification notes (2026-12-24)

Working notes from opening the sources behind the launch figures. They are kept so that no verification work is lost.
- `gov-texts/` holds full text of Indian government notifications and PIB releases. These are public legal texts.
- `excerpts/` holds only keyword-context excerpts from third-party pages. Their full text is copyrighted and is not redistributed here.
- The app reads its figures from `data/ledger/`, `data/tax/` and `data/industry/`. Not from these notes.

Verdicts:
- **VERIFIED-ON-PAGE**: the number was read on the page itself.
- **SNIPPET-ONLY**: the number was seen only in a search-result summary. It must not be shown as Verified.
- **NOT-FOUND**: the number could not be found.

## India GST (CGST N/N 9/2025-Central Tax (Rate), 17 Sep 2025, in force 22 Sep 2025)
Source: the gazette text of G.S.R. 641(E), https://taxo.online/wp-content/uploads/2025/09/09_2025-CTR.pdf (full text in `gov-texts/cgst-rate-notification-9-2025.txt`).

The notification gives the CGST rate. Total GST is CGST + SGST, so CGST 2.5% means 5% total and CGST 9% means 18% total. Every row below is VERIFIED-ON-PAGE.

| Item | GST | Entry in the notification |
|---|---|---|
| 1806, chocolate and food preparations containing cocoa | 5% | Sch I S.No 116 |
| 61/62, apparel ≤ ₹2,500 per piece | 5% | Sch I S.No 388/389 |
| 61/62, apparel > ₹2,500 per piece | 18% | Sch II S.No 197/198 |
| 64, footwear ≤ ₹2,500 per pair | 5% | Sch I S.No 392 |
| 6401–6405, other footwear | 18% | Sch II S.No 202–206 |
| 8517, mobile phones ("All goods") | 18% | Sch II S.No 490 |
| 1507 soy, 1511 palm, 1512 sunflower oils | 5% | Sch I S.No 84, 88, 89 |
| 0901, roasted coffee | 5% | Sch I S.No 33 |
| 2101, coffee extracts and preparations | 5% | Sch I S.No 135 |
| Ch. 87, electrically operated vehicles | 5% | Sch I S.No 441 |
| 0401, fresh, pasteurised and UHT milk | Nil | N/N 10/2025-CT(R), S.No 15 (`gov-texts/cgst-rate-notification-10-2025.txt`) |

Later amendments do not change any row above:
- 01/2026-CT(R), 30 Apr 2026: 2202 beverages only.
- 02/2026-CT(R), 27 Oct 2026: fertilisers and tyres only.
- 03/2026-CT(R): psyllium. SNIPPET-ONLY.

## India customs duty

Edible oils, May 2025:
- Crude palm, soy and sunflower oil BCD cut from 20% to 10%.
- Primary source: PIB PRID=2135774, VERIFIED-ON-PAGE. Quote: "Centre reduces Basic Custom duty (BCD) on major imported Crude edible Oils from 20% to 10%".
- Notification: N/N 31/2025-Customs, 30 May 2025 (taxguru, secondary).

Edible oils, September 2026:
- Notification: N/N 31/2026-Customs, 23 Sep 2026, in force 24 Sep 2026. It amends N/N 45/2025-Customs.
- Sources: worldtradescanner (notification text), taxguru, and AIR/newsonair. All VERIFIED-ON-PAGE.

| Tariff item | Product | BCD before | BCD after |
|---|---|---|---|
| 1507 10 00 | Crude soy | 10% | 5% |
| 1511 10 00 | Crude palm | 10% | 5% |
| 1512 11 10 | Crude sunflower | 10% | Nil |
| 1507 90 10 | Refined soy | 32.5% | 27.5% |
| 1511 90 | Refined palm | 32.5% | 27.5% |
| 1512 19 10 | Refined sunflower | 32.5% | 22.5% |

The "effective duty 16.5% → 11%" figure is SNIPPET-ONLY. It is consistent with BCD + 5% AIDC + SWS on (BCD + AIDC), but the AIDC rate was not verified. Treat it as Illustrative.

Mobile phones:
- BCD on 8517 13 00 was cut to 15% in Budget 2024-25.
- Primary source: PIB PRID=2035581, 23 Jul 2024, VERIFIED-ON-PAGE. Quote: "reduce the Customs duty on mobile phone, mobile PCBA and mobile charger to 15 per cent".
- The previous rate of 20% comes from a Khaitan & Co table (secondary).
- That the rate was still 15% in Dec 2026 is SNIPPET-ONLY.

Import-duty formula:
- Source: Taxmann blog, secondary, VERIFIED-ON-PAGE.
- Steps: BCD on assessable value (AV); SWS at 10% of BCD; IGST on (AV + BCD + SWS).
- Statute (snippet only): SWS is charged on the aggregate of section 12 duties, which includes AIDC. No official CBIC page was reached.

## Value chain and environment

| Figure | Verdict | Source |
|---|---|---|
| EU average import price of a cotton T-shirt: USD 2.67 (2025); from Bangladesh USD 2.06; 61% of EU T-shirt imports sewn in Bangladesh; buying prices fell by roughly half in real terms | VERIFIED-ON-PAGE | Public Eye + Clean Clothes Campaign, *Squeezed Dry*, May 2026 (`excerpts/public-eye-squeezed-dry.txt`) |
| T-shirt retail split: retailers almost 60%, brand profit 12%, materials 12%, transport 8%, factory profit 4% | VERIFIED-ON-PAGE (the chart text). The underlying data dates from the 2012-era Clean Clothes Campaign graphic, so we label it Illustrative | Statista chart 34514, Felix Richter, 22 May 2025 |
| Shipping a men's T-shirt from Bangladesh to the US: about 10 cents | VERIFIED-ON-PAGE (2013) | NPR Planet Money T-shirt |
| $100 Nike sneaker: $28.50 cost, $50 wholesale, Nike gets back $21.50, $4.50 profit after SG&A and taxes | VERIFIED-ON-PAGE (2014). Illustrative | Complex, 16 Dec 2014 |
| iPhone 16 Pro Max BOM about $485 vs $1,199 US price; display $80, rear camera $80, chip $45, storage $25 | VERIFIED-ON-PAGE (TD Cowen estimate) | AndroidHeadlines, 2 Oct 2024 |
| iPhone 17 256 GB: 55 kg CO2e (512 GB: 61 kg) | VERIFIED-ON-PAGE | Apple Product Environmental Report, Sept 2025 |
| Li-ion pack price $108/kWh (2025, down 8%); BEV packs $99/kWh; LFP $81/kWh; NMC $128/kWh | VERIFIED-ON-PAGE | BNEF press release, 9 Dec 2025 |
| China pack price $84/kWh | NOT re-found in the saved text | BNEF, as listed in the research doc |
| Average BEV battery size, 2025: EU close to 70 kWh, China below 60 kWh, US 90 kWh | VERIFIED-ON-PAGE | IEA Global EV Outlook 2026 (CC BY 4.0) |
| Cocoa farmers get just 6% of a chocolate bar's final value | VERIFIED-ON-PAGE (secondary) | ONE Insider |
| Milka 90 g bar: cocoa cost +22 cents, retail price +50 cents | VERIFIED-ON-PAGE | Chocolate Scorecard, State of Cocoa |
| Côte d'Ivoire and Ghana together produce more than 60% of the world's cocoa | VERIFIED-ON-PAGE (secondary, reporting on the Cocoa Barometer) | MyJoyOnline |
| Dairy farmers in India get about 80–85% of the consumer's rupee | VERIFIED-ON-PAGE, as a claim. Low confidence | Rural Voice, 25 Jun 2022 |
| Fairtrade arabica minimum price: $1.80/lb from 1 Aug 2023 | VERIFIED-ON-PAGE | World Coffee Portal, 31 Mar 2023 |
| Coffee farmer share: 7–15% of a cup | NOT-FOUND (page refused fetch; snippet only). Illustrative | University of Melbourne Pursuit |
| Farmers get about 1/6 of the Fairtrade premium | SNIPPET-ONLY | Naegele 2020 (DIW listing) |
| GHG per kg (2010 data, Poore & Nemecek 2018): coffee 28.53, dark chocolate 46.65, milk 3.15 | VERIFIED (OWID CSV) | ourworldindata.org/grapher/ghg-per-kg-poore |
| Supply-chain stage values for palm, soybean and sunflower oil | VERIFIED (OWID CSV). The sums are Calculated | ourworldindata.org/grapher/food-emissions-supply-chain |
