"""Build data/tax/gst.json from the CGST rate notifications saved in research/verification-notes/gov-texts/.

Run: python -I scripts/industry/build_tax.py

Each row names a description phrase that must occur verbatim in the gazette text. The schedule (and so the
rate: CGST x 2 = GST) is read from where that phrase sits in N/N 9/2025-CT(R); phrases prefixed "N:" must occur
in the nil-rate notification N/N 10/2025-CT(R). The quote stored is the exact gazette line containing the phrase.

Label rules:
  verified     phrase found in the expected schedule and the row's HSN appears in that schedule's HSN column
  illustrative residual Schedule II entry ("Goods which are not specified in ...") - absence from other schedules
               was checked only by text search - or rows flagged by a later amendment we have not read in full
Note: the PDF-to-text extraction of N/N 9/2025 misaligns the S.No/HSN column against the description column
on many pages; locators therefore give the line numbers of both the description line and the nearest HSN line.
"""
from __future__ import annotations

import json
import os
import re
import sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
GOV = os.path.join(REPO, "research", "verification-notes", "gov-texts")
OUT = os.path.join(REPO, "data", "tax", "gst.json")
TODAY = os.environ.get("ACCESSED_DATE", date.today().isoformat())

N9 = open(os.path.join(GOV, "cgst-rate-notification-9-2025.txt"), encoding="utf-8", errors="replace").read().split(chr(10))
N10 = open(os.path.join(GOV, "cgst-rate-notification-10-2025.txt"), encoding="utf-8", errors="replace").read().split(chr(10))

SRC9 = {"title": "Notification No. 9/2025-Central Tax (Rate), G.S.R. 641(E), 17 September 2025 (CGST rate schedules, in force 22 Sep 2025)",
        "publisher": "Ministry of Finance (Department of Revenue), Government of India - Gazette of India, Extraordinary",
        "url": "https://cdn.taxo.online/wp-content/uploads/2025/09/09_2025-CTR.pdf", "year": 2025}
SRC10 = {"title": "Notification No. 10/2025-Central Tax (Rate), G.S.R. 660(E), 17 September 2025 (CGST exemptions, in force 22 Sep 2025)",
         "publisher": "Ministry of Finance (Department of Revenue), Government of India - Gazette of India, Extraordinary",
         "url": "https://taxo.online/wp-content/uploads/2025/09/NN-10-2025_CT_R.pdf", "year": 2025}

SCHED = []
for i, l in enumerate(N9):
    m = re.search(r"Schedule (I|II|III|IV|V|VI|VII)\s*\S?\s*([\d.]+)\s*%", l)
    if m and i > 55:
        SCHED.append((i, m.group(1), float(m.group(2))))
RESIDUAL = "Goods which are not specified in Schedule I, III, IV, V, VI or VII"


def sched_of(i):
    s = None
    for j, n, r in SCHED:
        if i >= j:
            s = (n, r)
    return s


def sched_range(name):
    starts = [j for j, n, _ in SCHED if n == name]
    if not starts:
        return (0, 0)
    a = starts[0]
    nxt = [j for j, _, _ in SCHED if j > a]
    return (a, nxt[0] if nxt else len(N9))


def find(lines, phrase, rng=None):
    a, b = rng or (0, len(lines))
    norm = lambda s: re.sub(r"\s+", " ", s)  # noqa: E731
    for i in range(a, b):
        if norm(phrase) in norm(lines[i]):
            return i
    return None


def hsn_line_near(i, hsn, rng, window=40):
    pat = re.compile(r"(?<![\d])" + r"\s?".join(hsn.replace(" ", "")[:4]) + r"(?![\d])")
    best = None
    for k in range(max(rng[0], i - window), min(rng[1], i + window)):
        if pat.search(N9[k]) and (best is None or abs(k - i) < abs(best - i)):
            best = k
    return best


# (hsn, description, groups, phrase["@Sched" | "N:" prefix], conditions, notes, extra)
ROWS = [
    # ---- food
    ("1806", "Chocolate and other food preparations containing cocoa", ["chocolate-confectionery"], "Chocolates and other food preparations containing cocoa@I", None, "", {}),
    ("1704", "Sugar confectionery (not containing cocoa)", ["chocolate-confectionery"], "sugar boiled confectionary@I", None, "", {}),
    ("1701", "Cane or beet sugar", ["sugar-jaggery"], "Cane or beet sugar@I", None, "", {}),
    ("1701", "Jaggery of all types (gur)", ["sugar-jaggery"], "N:Jaggery of all types", None, "Nil (exempt).", {}),
    ("1905", "Bread (branded or otherwise), pizza bread, roti, chapathi, khakhra", ["bread-bakery"], "N:Khakhra; Bread (branded or otherwise)", None, "Nil (exempt). Cakes and pastries fall in the 5% entry for 1905.", {}),
    ("1905", "Pastry, cakes, biscuits and other bakers' wares", ["biscuits-cookies", "bread-bakery"], "Pastry, cakes, biscuits@I", None, "", {}),
    ("1902", "Pasta, noodles, vermicelli", ["noodles-pasta"], "Seviyan (vermicelli); Pasta@I", None, "", {}),
    ("1904", "Prepared foods by swelling or roasting of cereals (cornflakes etc.)", ["breakfast-cereals"], "All goods i.e. Corn flakes@I", None, "", {}),
    ("2106", "Namkeens, bhujia, mixture, chabena and similar edible preparations", ["snacks-namkeen"], "Namkeens, bhujia@I", None, "", {}),
    ("2005", "Other vegetables prepared or preserved (incl. potato chips)", ["snacks-namkeen"], "Other vegetables prepared or preserved@I", None, "", {}),
    ("0904", "Pepper and capsicum (dried, crushed or ground)", ["spices-masala"], "Pepper of the genus Piper@I", None, "", {}),
    ("0910", "Ginger (processed), saffron, turmeric (processed), curry and other spices", ["spices-masala"], "Ginger other than fresh ginger, saffron, turmeric@I", None, "", {}),
    ("2501", "Salt (incl. table salt)", ["salt"], "N:Salt (including table salt and denatured salt)", None, "Nil (exempt).", {}),
    ("2103", "Sauces and preparations; mixed condiments; mayonnaise", ["sauces-pickles-jams"], "All goods, including sauces and preparations therefor@I", None, "", {}),
    ("2001", "Vegetables, fruit, nuts prepared or preserved by vinegar (pickles)", ["sauces-pickles-jams"], "Vegetables, fruit, nuts and other edible parts of plants, prepared or@I", None, "", {}),
    ("2007", "Jams, fruit jellies, marmalades", ["sauces-pickles-jams"], "Jams, fruit jellies, marmalades@I", None, "", {}),
    ("2004", "Other vegetables prepared or preserved, frozen", ["frozen-ready-meals"], "Other vegetables prepared or preserved otherwise than by vinegar or@I", None, "", {}),
    ("2105", "Ice cream and other edible ice", ["ice-cream"], "Ice cream and other edible ice@I", None, "", {}),
    ("0401", "Fresh milk, pasteurised milk and UHT milk", ["packaged-milk", "raw-milk"], "N:Fresh milk and pasteurised milk", None, "Nil (exempt); entry includes UHT milk.", {}),
    ("0403", "Curd, lassi, buttermilk, pre-packaged and labelled", ["curd-yogurt"], "5. 0403@I", "pre-packaged and labelled", "Locator line is the 0403 entry; loose curd/lassi/buttermilk is nil (N/N 10/2025 S.No 16).", {"hsn_line_hint": "0403"}),
    ("0405", "Butter, ghee, butter oil", ["butter-ghee-cheese"], "Butter and other fats and oils derived from milk", None, "", {"sched": "I"}),
    ("0406", "Cheese", ["butter-ghee-cheese"], "Cheese@I", None, "", {}),
    ("0406", "Chena or paneer", ["butter-ghee-cheese"], "N:Chena or paneer", None, "Nil (exempt), whether or not pre-packaged.", {}),
    ("0402", "Milk and cream, concentrated or containing added sugar (milk powder, condensed milk)", ["milk-powder-malt-drinks"], "Milk and cream, concentrated or containing added sugar@I", None, "", {}),
    ("1901", "Malt extract; food preparations of flour, malt extract or milk (malt drinks, infant food)", ["milk-powder-malt-drinks"], "Malt extract, food@I", None, "", {}),
    ("1507", "Soya-bean oil and its fractions", ["edible-oils"], "Soya-bean oil and its fractions@I", None, "", {"bcd_rate": 5, "bcd_note": "Crude soy (1507 10 00) BCD 5% from 24 Sep 2026 (N/N 31/2026-Customs); refined soy (1507 90 10) 27.5%."}),
    ("1511", "Palm oil and its fractions", ["edible-oils"], "Palm oil and its fractions@I", None, "", {"bcd_rate": 5, "bcd_note": "Crude palm (1511 10 00) BCD 5% from 24 Sep 2026 (N/N 31/2026-Customs); refined palm (1511 90) 27.5%."}),
    ("1512", "Sunflower-seed, safflower or cotton-seed oil", ["edible-oils"], "Sunflower-seed, safflower or cotton-seed oil@I", None, "", {"bcd_rate": 0, "bcd_note": "Crude sunflower (1512 11 10) BCD nil from 24 Sep 2026 (N/N 31/2026-Customs); refined sunflower (1512 19 10) 22.5%."}),
    ("1508", "Ground-nut oil", ["edible-oils"], "Ground-nut oil and its fractions@I", None, "", {}),
    ("1514", "Rape, colza or mustard oil", ["edible-oils"], "Rape, colza or mustard oil@I", None, "", {}),
    ("1513", "Coconut (copra), palm kernel or babassu oil", ["edible-oils"], "Coconut (copra), palm kernel or babassu oil@I", None, "", {}),
    ("1516", "Vanaspati, hydrogenated vegetable oils", ["vanaspati-margarine"], "hydrogenated, inter-esterified, re-esterified or elaidinised@I", None, "", {}),
    ("1517", "Margarine; edible mixtures of fats", ["vanaspati-margarine"], "Margarine@I", None, "", {}),
    ("1006", "Rice, pre-packaged and labelled", ["rice"], "Rice, pre-packaged and labelled@I", "pre-packaged and labelled", "Loose rice is nil (N/N 10/2025 S.No 67).", {}),
    ("1101", "Wheat or meslin flour (atta), pre-packaged and labelled", ["atta-flour"], "Wheat or meslin flour, pre-packaged and labelled@I", "pre-packaged and labelled", "Loose atta is nil (N/N 10/2025 S.No 70).", {}),
    ("0713", "Dried leguminous vegetables (pulses), pre-packaged and labelled", ["pulses-dal"], "Dried leguminous vegetables@I", "pre-packaged and labelled", "Loose pulses are nil (N/N 10/2025 S.No 39).", {}),
    ("0902", "Tea, whether or not flavoured", ["tea"], "Tea, whether or not flavoured@I", None, "", {}),
    ("0901", "Coffee, roasted", ["coffee"], "Coffee roasted@I", None, "", {}),
    ("2101", "Extracts, essences and concentrates of coffee (instant coffee)", ["coffee"], "Extracts, essences and concentrates of coffee, and preparations with@I", None, "", {}),
    ("0207", "Meat and edible offal of poultry, other than fresh or chilled, pre-packaged and labelled", ["chicken-meat", "mutton-meat"], "All goods, other than fresh or chilled, pre-packaged and labelled@I", "frozen/processed, pre-packaged and labelled", "Fresh or chilled meat is nil (N/N 10/2025).", {"hsn_line_hint": "0207"}),
    ("0201", "Meat of bovine animals, fresh or chilled", ["mutton-meat"], "N:Meat of bovine animals, fresh or chilled", None, "Nil (exempt).", {}),
    ("0302", "Fish, fresh or chilled", ["fish-seafood"], "N:Fish, fresh or chilled", None, "Nil (exempt). Frozen, pre-packaged fish is 5% (Sch I).", {}),
    ("0407", "Birds' eggs, in shell", ["eggs"], "N:Birds' eggs, in shell", None, "Nil (exempt).", {}),
    ("0701", "Potatoes, fresh or chilled", ["fresh-vegetables"], "N:Potatoes, fresh or chilled", None, "Nil (exempt); other fresh vegetables 0702-0709 are also nil.", {}),
    ("0803", "Bananas, fresh or dried", ["fresh-fruits"], "N:Bananas, including plantains", None, "Nil (exempt); other fresh fruits 0804-0810 are also nil.", {}),
    ("0802", "Other nuts, dried (almonds, walnuts, pistachios)", ["dry-fruits-nuts"], "Other nuts, dried@I", None, "", {}),
    ("0801", "Cashew nuts, dried", ["dry-fruits-nuts"], "Cashew nuts@I", None, "", {}),
    ("0409", "Natural honey, pre-packaged and labelled", ["honey"], "Natural honey, pre-packaged and labelled@I", "pre-packaged and labelled", "Loose honey is nil (N/N 10/2025 S.No 19).", {}),
    ("2309", "Preparations of a kind used in animal feeding (incl. dog and cat food)", ["pet-food"], "161. 2309@I", None, "Cattle/poultry/aquatic feed is nil (N/N 10/2025 S.No 105).", {}),
    # ---- beverages, tobacco
    ("2202", "Aerated waters and beverages containing added sugar or flavoured", ["soft-drinks"], "containing added sugar or other@III", None, "40% (Sch III).", {}),
    ("2202", "Caffeinated beverages", ["energy-sports-drinks"], "Caffeinated Beverages@III", None, "40% (Sch III). N/N 01/2026-CT(R) amended 2202 beverages; not reviewed here.", {"label": "illustrative"}),
    ("2201", "Waters incl. mineral waters and aerated waters, not containing sugar", ["packaged-water"], "Waters, including natural or artificial mineral waters@I", None, "", {}),
    ("2009", "Fruit and vegetable juices", ["fruit-juices"], "Fruit or nut juices (including grape must) and vegetable juices@I", None, "Carbonated fruit drinks are 40% (Sch III S.No 4).", {}),
    ("2402", "Cigarettes, cigars, cheroots", ["tobacco-products"], "Cigars, cheroots, cigarillos and cigarettes@VII", None, "Sch VII (28%) plus compensation cess (not modelled).", {}),
    # ---- apparel & footwear
    ("61", "Knitted apparel, sale value not exceeding Rs 2,500 per piece", ["t-shirts-knitwear", "innerwear-socks", "kids-babywear", "womens-ethnic-wear"], "Article of apparel and clothing accessories, knitted or crocheted, of@I", "<= Rs 2,500 per piece", "", {}),
    ("62", "Woven apparel, sale value not exceeding Rs 2,500 per piece", ["shirts-trousers-jeans", "womens-ethnic-wear", "kids-babywear"], "Articles of apparel and clothing accessories, not knitted or crocheted,@I", "<= Rs 2,500 per piece", "", {}),
    ("61", "Knitted apparel, sale value exceeding Rs 2,500 per piece", ["t-shirts-knitwear", "innerwear-socks"], "value exceeding Rs. 2500 per piece@II", "> Rs 2,500 per piece", "", {}),
    ("62", "Woven apparel, sale value exceeding Rs 2,500 per piece", ["shirts-trousers-jeans", "womens-ethnic-wear"], "sale value exceeding Rs. 2500 per piece@II", "> Rs 2,500 per piece", "", {}),
    ("63", "Other made up textile articles (bedsheets, towels, curtains), sale value not exceeding Rs 2,500 per piece", ["home-textiles"], "Other made up textile articles, sets, of sale value not exceeding Rs.@I", "<= Rs 2,500 per piece", "", {}),
    ("5208", "Woven fabrics of cotton", ["sarees-fabrics"], "Woven fabrics of cotton@I", None, "", {}),
    ("5007", "Woven fabrics of silk", ["sarees-fabrics"], "Woven fabrics of silk@I", None, "", {}),
    ("5701", "Carpets and other textile floor coverings", ["carpets-rugs"], "Carpets and other textile floor coverings, knotted@I", None, "", {}),
    ("5205", "Cotton yarn (other than sewing thread)", ["yarn-thread"], "Cotton yarn [other than khadi yarn]@I", None, "", {}),
    ("64", "Footwear of sale value not exceeding Rs 2,500 per pair", ["leather-footwear", "sports-shoes", "slippers-sandals"], "Footwear of sale value not exceeding Rs.2500 per pair@I", "<= Rs 2,500 per pair", "", {}),
    ("6403", "Footwear with leather uppers (above Rs 2,500 per pair)", ["leather-footwear"], "204. 6403@II", "> Rs 2,500 per pair", "", {}),
    ("6404", "Footwear with textile uppers (above Rs 2,500 per pair)", ["sports-shoes"], "uppers of textile materials@II", "> Rs 2,500 per pair", "", {}),
    ("4202", "Trunks, suitcases, handbags, wallets and similar containers", ["bags-luggage"], "Trunks, suit-cases, vanity-cases@II", None, "Handbags/shopping bags of jute or cotton are 5% (Sch I).", {}),
    # ---- furniture & home
    ("9403", "Other furniture and parts thereof", ["wooden-furniture", "metal-furniture", "plastic-furniture", "modular-kitchen"], "612. 9403@II", None, "Bamboo, cane and rattan furniture is 5% (Sch I).", {}),
    ("9401", "Seats (sofas, chairs), other than of bamboo/cane", ["sofas-upholstered"], "Seats (other than those of heading 9402)@II", None, "", {}),
    ("9404", "Mattress supports; mattresses, quilts, pillows", ["mattresses"], "Mattress supports; articles of bedding@II", None, "", {}),
    ("8418", "Refrigerators, freezers and other refrigerating equipment", ["refrigerators"], "Refrigerators, freezers and other refrigerating or freezing equipment@II", None, "", {}),
    ("8450", "Household or laundry-type washing machines", ["washing-machines"], "Household or laundry-type washing machines@II", None, "", {}),
    ("8415", "Air-conditioning machines", ["air-conditioners"], "Air-conditioning machines@II", None, "", {}),
    ("8414", "Fans, air or vacuum pumps and compressors", ["fans-coolers", "power-tools"], "Air or vacuum pumps, air or other gas compressors and fans@II", None, "", {}),
    ("8479", "Air coolers (machines having individual functions)", ["fans-coolers"], "Machines and mechanical appliances having individual functions@II", None, "", {}),
    ("8509", "Electro-mechanical domestic appliances (mixer grinders, juicers)", ["mixer-grinders"], "Electro-mechanical domestic appliances@II", None, "", {}),
    ("8516", "Electric water heaters, hair dryers, irons, microwave ovens, cookers", ["water-heaters", "kitchen-electric-appliances"], "Electric instantaneous or storage water heaters@II", None, "", {}),
    ("8421", "Filtering or purifying machinery for liquids (water purifiers)", ["water-purifiers"], "filtering or purifying@II", None, "", {}),
    ("8508", "Vacuum cleaners", ["vacuum-cleaners"], "Vacuum cleaners@II", None, "", {}),
    ("7321", "Stoves, ranges, cookers (LPG stoves), non-electric", ["gas-stoves-chimneys"], "Stoves, ranges, grates, cookers@II", None, "Kerosene stoves are 5% (Sch I).", {}),
    ("8452", "Sewing machines", ["sewing-machines"], "Sewing machines, other than book-sewing machine@I", None, "", {}),
    ("7323", "Table, kitchen or other household articles of iron and steel; utensils", ["cookware-utensils"], "Table, kitchen or other household articles of iron & steel; Utensils@I", None, "", {}),
    ("7615", "Table, kitchen or other household articles of aluminium; utensils", ["cookware-utensils"], "Table, kitchen or other household articles of aluminium; Utensils@I", None, "", {}),
    ("8301", "Padlocks and locks, of base metal", ["locks-hardware"], "Padlocks and locks@II", None, "", {}),
    ("8205", "Hand tools (not elsewhere specified)", ["hand-tools"], "Hand tools (including glaziers' diamonds)@II", None, "Manually operated agricultural implements (8201) are nil.", {}),
    ("3924", "Tableware, kitchenware, other household articles of plastics", ["plastic-houseware"], "Tableware, kitchenware, other household articles@II", None, "", {}),
    ("3925", "Builders' ware of plastics (incl. tanks over 300 litres)", ["water-tanks"], "Builders' ware of plastics@II", None, "", {}),
    ("7013", "Glassware of a kind used for table, kitchen", ["glassware-crockery"], "Glassware of a kind used for table, kitchen@II", None, "", {}),
    ("6911", "Tableware and kitchenware of porcelain or china", ["glassware-crockery"], "Tableware, kitchenware, other household articles and toilet articles,@I", None, "", {}),
    ("8539", "Electric filament or discharge lamps; LED lamps", ["lighting-led"], "511. 8539@II", None, "", {}),
    ("9405", "Luminaires and lighting fittings", ["lighting-led"], "Luminaires and lighting fittings@II", None, "", {}),
    ("8507", "Electric accumulators (incl. lithium-ion and lead-acid batteries)", ["batteries"], "Electric accumulators@II", None, "", {}),
    ("8506", "Primary cells and primary batteries", ["batteries"], "Primary cells and primary batteries@II", None, "", {}),
    ("8504", "Static converters (inverters, UPS, chargers); transformers", ["inverters-ups-stabilizers"], "Electrical transformers, static converters@II", None, "", {}),
    ("8544", "Insulated wire and cable", ["wires-cables"], "Insulated (including enamelled or anodised) wire, cable@II", None, "", {}),
    ("8536", "Switches, sockets, plugs, fuses (<= 1000 V)", ["switches-mcb"], "Electrical apparatus for switching or protecting electrical circuits@II", None, "", {}),
    ("8541", "Photovoltaic cells, assembled in modules or panels (solar power devices)", ["solar-panels"], "Photo voltaic cells, whether or not assembled in modules or made@I", None, "Entry covers renewable-energy devices and parts for their manufacture.", {}),
    ("8413", "Pumps for liquids (power-driven water pumps, submersible pumps)", ["pumps-motors"], "primarily designed for handling water, namely, centrifugal pumps@II", None, "Hand pumps are 5% (Sch I); solar water pumps fall in the 5% renewable-device entry.", {}),
    ("8501", "Electric motors and generators", ["electric-motors-generators"], "Electric motors and generators@II", None, "", {}),
    ("8502", "Electric generating sets (DG sets)", ["electric-motors-generators"], "Electric generating sets and rotary converters@II", None, "", {}),
    ("8467", "Tools for working in the hand, with self-contained motor (power tools)", ["power-tools"], "Tools for working in the hand@II", None, "", {}),
    # ---- electronics
    ("8517", "Telephone sets incl. smartphones; other apparatus for transmission of voice/data", ["smartphones", "networking-settop", "smartwatches-wearables"], "490. 8517@II", None, "BCD on mobile phones (8517 13 00) 15% since Budget 2024-25 (PIB PRID 2035581).", {"bcd_rate": 15}),
    ("8471", "Automatic data processing machines (laptops, desktops, tablets)", ["laptops-computers", "computer-peripherals"], "Automatic data processing machines@II", None, "", {}),
    ("8443", "Printers, copying machines", ["computer-peripherals"], "Printing machinery used for printing@II", None, "", {}),
    ("8528", "Monitors, projectors, television receivers, set-top boxes", ["televisions", "networking-settop", "computer-peripherals"], "Television set (including LCD or LED television), Computer Monitors,@II", None, "", {}),
    ("8518", "Microphones, loudspeakers, headphones and earphones", ["audio-headphones"], "Microphones and stands therefore; loudspeakers@II", None, "", {}),
    ("8525", "Television cameras, digital cameras, video recorders (incl. CCTV)", ["cameras-cctv"], "cameras, digital cameras and video camera recorders@II", None, "", {}),
    ("9102", "Wrist-watches, pocket-watches", ["watches-clocks", "smartwatches-wearables"], "Wrist-watches, pocket-watches@II", None, "", {}),
    ("9504", "Video game consoles and machines", ["gaming-consoles"], "Video game consoles and machines, articles of funfair@II", None, "", {}),
    # ---- vehicles
    ("8703", "Petrol/LPG/CNG cars <= 1200 cc and <= 4000 mm; diesel cars <= 1500 cc and <= 4000 mm", ["cars", "three-wheelers-erickshaw"], "Diesel driven motor vehicles of engine capacity not exceeding 1500 cc@II", "engine and length limits of Sch II S.No 533-539", "Larger cars are 40% (next row).", {}),
    ("8703", "Other motor cars (above the small-car limits)", ["cars"], "Motor cars and other motor vehicles principally designed for the@III", "above the small-car limits", "40% (Sch III).", {}),
    ("87", "Electrically operated vehicles (incl. two and three wheelers, e-bicycles)", ["electric-cars", "electric-two-wheelers", "three-wheelers-erickshaw"], "Electrically operated vehicles, including two and three wheeled@I", None, "", {}),
    ("8711", "Motorcycles and scooters (engine capacity <= 350 cc)", ["motorcycles", "scooters"], "Motorcycles (including mopeds) and cycles fitted with an auxiliary@II", "<= 350 cc", "Motorcycles above 350 cc are 40% (Sch III S.No 8).", {}),
    ("8711", "Motorcycles of engine capacity exceeding 350 cc", ["motorcycles"], "Motorcycles of engine capacity exceeding 350 cc@III", "> 350 cc", "", {}),
    ("8712", "Bicycles and other cycles, not motorised", ["bicycles"], "Bicycles and other cycles (including delivery tricycles)@I", None, "", {}),
    ("8704", "Motor vehicles for the transport of goods", ["trucks-buses"], "Motor vehicles for the transport of goods@II", None, "", {}),
    ("8701", "Tractors (except road tractors > 1800 cc)", ["tractors-farm-machinery"], "Tractors (except road tractors for semi-trailers@I", None, "", {}),
    ("8432", "Agricultural machinery for soil preparation or cultivation", ["tractors-farm-machinery"], "Agricultural, horticultural or forestry machinery for soil preparation@I", None, "", {}),
    ("4011", "New pneumatic tyres, of rubber", ["tyres"], "New pneumatic tyres, of rubber@II", None, "N/N 02/2026-CT(R) (27 Oct 2026) amended tyre entries; not reviewed here.", {"label": "illustrative"}),
    ("8708", "Parts and accessories of motor vehicles", ["auto-parts"], RESIDUAL + "@II", None, "Assumed to fall in the residual Sch II entry; tractor parts are 5% (Sch I).", {}),
    ("8714", "Parts and accessories of bicycles", ["bicycles"], "Parts and accessories of bicycles@I", None, "", {}),
    ("6506", "Safety headgear (helmets)", ["helmets"], "212. 6506@II", None, "", {}),
    ("2710", "Lubricating oils and greases (petroleum)", ["lubricants"], "Petroleum oils and oils obtained from bituminous minerals@II", None, "Petrol, diesel and ATF remain outside GST.", {}),
    ("2711", "LPG supplied for domestic use", ["lpg"], "Liquefied Butane and Liquefied Petroleum Gases (LPG) for supply@I", "domestic household supply", "Non-domestic LPG is 18% (Sch II).", {}),
    # ---- construction & materials
    ("2523", "Portland cement, aluminous cement, slag cement", ["cement", "ready-mix-concrete"], "Portland cement, aluminous cement@II", None, "", {}),
    ("6810", "Paving blocks, bricks and articles of cement or concrete", ["bricks-blocks"], "Paving blocks, slabs, bricks, squares, tiles and other articles of pressed@II", None, "Clay bricks may be under a special composition rate notified separately; not reviewed.", {"label": "illustrative"}),
    ("3824", "Ready-mix concrete; prepared binders", ["ready-mix-concrete"], "Prepared binders for foundry moulds or cores@II", None, "", {}),
    ("6907", "Ceramic flags and paving, hearth or wall tiles", ["tiles-sanitaryware"], "Ceramic flags and paving, hearth or wall tiles@II", None, "", {}),
    ("6910", "Ceramic sinks, wash basins, water closet pans", ["tiles-sanitaryware"], "Ceramic sinks, wash basins@II", None, "", {}),
    ("8481", "Taps, cocks, valves", ["taps-bath-fittings"], "Taps, cocks, valves and similar appliances@II", None, "", {}),
    ("3917", "Tubes, pipes and hoses of plastics", ["pvc-pipes"], "Tubes, pipes and hoses, and fittings therefor@II", None, "", {}),
    ("7214", "Bars and rods of iron or non-alloy steel (incl. TMT)", ["steel-tmt-bars"], "All bars and rods, of iron or non-alloy steel@II", None, "", {}),
    ("7208", "Flat-rolled products of iron or non-alloy steel", ["steel-sheets-sections"], "All flat-rolled products of iron or non-alloy steel@II", None, "", {}),
    ("7306", "Other tubes, pipes and hollow profiles of iron or steel", ["steel-pipes-tubes"], "Other tubes, pipes and hollow profiles@II", None, "", {}),
    ("7604", "Aluminium bars, rods and profiles", ["aluminium-products"], "Aluminium bars, rods and profiles@II", None, "", {}),
    ("7407", "Copper bars, rods and profiles", ["copper-brass-products"], "Copper bars, rods and profiles@II", None, "", {}),
    ("4412", "Plywood, veneered panels and similar laminated wood", ["plywood-boards"], "Plywood, veneered panels and similar laminated wood@II", None, "", {}),
    ("4418", "Builders' joinery and carpentry of wood (doors, windows)", ["doors-windows-wood"], "Builders' joinery and carpentry of wood@II", None, "", {}),
    ("4407", "Wood sawn or chipped lengthwise", ["timber"], "Wood sawn or chipped@II", None, "", {}),
    ("7005", "Float glass and surface ground or polished glass, in sheets", ["glass-sheets"], "Float glass and surface ground or polished glass@II", None, "", {}),
    ("6802", "Worked monumental or building stone (granite, marble slabs)", ["stone-granite-marble"], "Worked monumental or building stone@II", None, "", {}),
    ("2505", "Natural sands of all kinds", ["sand-aggregates"], "Natural sands of all kinds@I", None, "", {}),
    ("2517", "Pebbles, gravel, broken or crushed stone", ["sand-aggregates"], "Pebbles, gravel, broken or crushed stone@I", None, "", {}),
    ("2520", "Gypsum; anhydrite; plasters", ["gypsum-pop"], "Gypsum; anhydrite; plasters@I", None, "", {}),
    ("6811", "Articles of asbestos-cement, of cellulose fibre-cement", ["fibre-cement-sheets"], "Articles of asbestos-cement@II", None, "", {}),
    ("3209", "Paints and varnishes (water-based)", ["paints"], "Paints and varnishes (including enamels and lacquers) based on@II", None, "", {}),
    ("3506", "Prepared glues and adhesives", ["adhesives"], "Prepared glues and other prepared adhesives@II", None, "", {}),
    # ---- personal care, health
    ("3401", "Toilet soap (bars, cakes, moulded pieces)", ["soaps"], "Toilet Soap (other than industrial soap)@I", None, "", {}),
    ("3402", "Washing and cleaning preparations, detergents", ["detergents-cleaners"], "Organic surface-active agents@II", None, "", {}),
    ("3305", "Preparations for use on the hair (shampoo, hair oil)", ["shampoo-haircare"], "Hair oil, shampoo@I", None, "", {}),
    ("3306", "Preparations for oral or dental hygiene (toothpaste)", ["oral-care"], "Toothpaste@I", None, "", {}),
    ("9603", "Toothbrushes", ["oral-care"], "Tooth brush@I", None, "", {}),
    ("3304", "Beauty or make-up preparations, skin-care preparations", ["skin-care-cosmetics"], "Beauty or make-up preparations and preparations for the care of the skin@II", None, "Talcum and face powder are 5% (Sch I).", {}),
    ("3303", "Perfumes and toilet waters", ["perfumes-deodorants"], "Perfumes and toilet waters@II", None, "", {}),
    ("3307", "Agarbatti, lobhan, dhoop batti, dhoop, sambhrani", ["incense-pooja"], "Agarbatti@I", None, "", {}),
    ("9619", "Diapers, napkin liners (sanitary pads are nil)", ["diapers-sanitary"], "9619 00 30, 9619 00 40, or@I", None, "Entry printed as '9619 00 30, 9619 00 40, or 9619 00 90'. Sanitary towels/napkins/tampons are nil (N/N 10/2025 S.No 165).", {"hsn_line_hint": "9619"}),
    ("3004", "Medicaments (mixed or unmixed) put up in measured doses", ["medicines", "ayurvedic-herbal"], "Medicaments (excluding goods of heading 3002, 3005 or 3006)@I", None, "Some life-saving drugs are nil (N/N 10/2025).", {}),
    ("3002", "Vaccines, antisera, blood fractions", ["vaccines-biologics"], "Animal or Human Blood Vaccines@I", None, "", {"hsn_line_hint": "3002"}),
    ("9018", "Instruments and appliances used in medical, surgical, dental or veterinary sciences", ["medical-devices"], "Instruments and appliances used in medical, surgical, dental or@I", None, "", {}),
    ("9004", "Spectacles, corrective", ["spectacles-optical"], "Spectacles, corrective@I", None, "Sunglasses (9004 10) are 18% (Sch II).", {}),
    ("3102", "Mineral or chemical fertilisers, nitrogenous", ["fertilizers"], "Mineral or chemical fertilisers, nitrogenous@I", None, "N/N 02/2026-CT(R) (27 Oct 2026) amended fertiliser entries; not reviewed here.", {"label": "illustrative"}),
    ("3808", "Insecticides, mosquito repellents, disinfectants", ["pesticides-repellents", "detergents-cleaners"], "Insecticides, rodenticides, fungicides@II", None, "Specified bio-pesticides are 5% (Sch I).", {}),
    # ---- paper, stationery, misc
    ("4820", "Exercise books, graph books, notebooks", ["notebooks-paper"], "N:Exercise book, graph book, laboratory note book and notebooks", None, "Nil (exempt).", {}),
    ("4802", "Uncoated paper for writing or printing (copier paper)", ["notebooks-paper"], "Uncoated paper and paperboard, of a kind used for writing@II", None, "", {}),
    ("9608", "Ball point pens, felt tipped pens, markers", ["pens-stationery"], "Ball point pens; felt tipped@II", None, "Pencils and crayons are nil (N/N 10/2025 S.No 163).", {}),
    ("4901", "Printed books", ["books"], "N:Printed books, including Braille books", None, "Nil (exempt).", {}),
    ("4819", "Cartons, boxes and cases of corrugated paper or paperboard", ["paper-packaging"], "Cartons, boxes and cases of, -@I", None, "", {}),
    ("3923", "Articles for the conveyance or packing of goods, of plastics", ["plastic-packaging"], "Articles for the conveyance or packing of goods, of plastics@II", None, "", {}),
    ("9503", "Tricycles, scooters, dolls, toys, puzzles", ["toys"], "Toys like tricycles, scooters, pedal cars etc.@I", None, "Electronic toys may be in the 18% entry.", {}),
    ("9506", "Sports goods (other than general exercise equipment)", ["sports-fitness"], "Sports goods other than articles and equipment for general physical@I", None, "Gym and general physical exercise equipment is 18% (Sch II).", {}),
    ("9202", "String musical instruments (guitars, violins)", ["musical-instruments"], "Other string musical instruments@II", None, "", {}),
    ("6601", "Umbrellas and sun umbrellas", ["umbrellas-misc"], "Umbrellas and sun umbrellas@I", None, "", {}),
    ("7113", "Articles of jewellery of precious metal", ["gold-jewellery", "silver-jewellery"], "Articles of jewellery and parts thereof, of precious metal@IV", None, "3% (Sch IV, 1.5% CGST). Making charges billed as a job-work service are taxed separately.", {}),
    ("7117", "Imitation jewellery", ["imitation-jewellery"], "Imitation jewellery [other than bangles of lac/shellac]@IV", None, "3% (Sch IV).", {}),
]


def main():
    out, fails = [], []
    for hsn, desc, groups, phrase, cond, notes, extra in ROWS:
        nil = phrase.startswith("N:")
        ph = phrase[2:] if nil else phrase
        want = None
        if "@" in ph:
            ph, want = ph.rsplit("@", 1)
        want = want or extra.get("sched")
        if nil:
            i = find(N10, ph)
            if i is None:
                fails.append(f"{hsn} {desc}: phrase not in N/N 10/2025: {ph!r}")
                continue
            sno = re.match(r"\s*(\d+)\.", N10[i])
            rate, src, quote = 0, SRC10, N10[i].strip()
            loc = f"N/N 10/2025-CT(R) Schedule S.No {sno.group(1) if sno else '?'} (gov-texts/cgst-rate-notification-10-2025.txt line {i + 1})"
            notif, label = "10/2025-CT(R)", extra.get("label", "verified")
        else:
            rng = sched_range(want) if want else (0, len(N9))
            i = find(N9, ph, rng)
            if i is None:
                fails.append(f"{hsn} {desc}: phrase not in Sch {want}: {ph!r}")
                continue
            sname, crate = sched_of(i)
            rate = round(crate * 2, 2)
            rate = int(rate) if rate == int(rate) else rate
            hl = hsn_line_near(i, extra.get("hsn_line_hint", hsn), sched_range(sname))
            residual = ph == RESIDUAL
            label = extra.get("label") or ("illustrative" if residual or hl is None else "verified")
            quote, src, notif = N9[i].strip(), SRC9, "9/2025-CT(R)"
            hl_txt = f"; nearest HSN-column line {hl + 1}: '{N9[hl].strip()[:60]}'" if hl is not None else "; HSN not found in this schedule's HSN column"
            loc = f"N/N 9/2025-CT(R) Schedule {sname} ({crate}% CGST): description line {i + 1}{'' if residual else hl_txt} (gov-texts/cgst-rate-notification-9-2025.txt)"
        if not nil and re.match(r"^\d+\.\s+\d", ph.strip()):
            notes = (notes + " Quote is the S.No/HSN line: on this page the PDF text extraction misaligns the description column, so the words printed beside it belong to a neighbouring entry.").strip()
        row = {"hsn": hsn, "description": desc, "gst_rate": rate, "bcd_rate": extra.get("bcd_rate"), "conditions": cond,
               "groups": groups, "source": src, "quote": quote, "locator": loc, "notification": notif,
               "accessed": TODAY, "checked": TODAY, "label": label,
               "notes": " ".join(x for x in [notes, extra.get("bcd_note", "")] if x).strip()}
        out.append(row)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline=chr(10)) as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
    for x in fails:
        print("FAIL", x, file=sys.stderr)
    print(f"wrote {len(out)} rows, {len(fails)} failures")


if __name__ == "__main__":
    main()
