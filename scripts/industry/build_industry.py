"""Build data/industry/<group-id>.json (ledger-schema records) from MoSPI SUT, BEA SUT/margins and EPA GHG factors.

Run (from repo root):
    python -I scripts/industry/sources.py         # download raw tables into scripts/industry/.cache
    python -I scripts/industry/build_tax.py       # writes data/tax/gst.json (GST rates feed the price model)
    python -I scripts/industry/build_industry.py  # computes and writes data/industry/*.json

No figure is typed in by hand: every value is computed from the cached source files, and each record's
locator names the sheet, column and rows it came from.

Price model (per product group, see data/industry/README.md):
    p_k   = cost share k of industry output at basic prices  (MoSPI SUT 2023-24, 2022-23; BEA 2017 detail)
    m_w, m_r, m_t = wholesale, retail, transport margins as a fraction of producer value
            scenario A: MoSPI trade+transport margin total, split in BEA PCE proportions
            scenario B: BEA 2017 PCE (household) margins
    g     = GST rate assumed for the group (data/tax/gst.json, first row listing the group)
    retail price R = (1 + m_w + m_r + m_t) * (1 + g)            [producer basic value = 1]
    share_of_retail_price(stage) = stage amount / R
    low/high = min/max over 3 cost-share sources x 2 margin scenarios; value = MoSPI 2023-24 cost shares
    with the mean of the two scenarios' margins.
"""
from __future__ import annotations

import csv
import json
import os
import sys
from datetime import date
from itertools import product as iproduct

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import warnings  # noqa: E402

warnings.filterwarnings("ignore")
import openpyxl  # noqa: E402

from industry_config import DIRECT, GROUPS, IN_IND  # noqa: E402
from sources import CACHE, SOURCES, ensure_all, path  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "data", "industry")
TAX = os.path.join(REPO, "data", "tax", "gst.json")
TODAY = os.environ.get("ACCESSED_DATE", date.today().isoformat())

COST_KEYS = ["materials", "packaging", "energy", "transport_in", "services", "net_production_taxes",
             "labour", "depreciation", "operating_surplus"]

# ---------------------------------------------------------------- India SUT
IN_ENERGY = {42, 43, 44, 85, 128, 129}            # coal, natural gas, crude, petroleum products, electricity, gas
IN_TRANSPORT = set(range(135, 141))               # rail, land, air, water, supportive transport, storage
IN_PACK = {80, 84}                                 # paper products, plastic products (packaging proxy)
IN_GOODS = set(range(1, 127))
US_ENERGY = {"211000", "212100", "221100", "221200", "324110", "324190"}
US_PACK = {"322210", "322220", "326110", "326160", "332430", "327200"}


def _num(v):
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).strip().replace(",", "")) if v is not None and str(v).strip() else 0.0
    except ValueError:
        return 0.0


def _ranges(nums):
    nums, out, start, prev = sorted(nums), [], None, None
    for n in nums + [None]:
        if start is None:
            start = prev = n
        elif n is not None and n == prev + 1:
            prev = n
        else:
            out.append(f"{start}-{prev}" if start != prev else str(start))
            start = prev = n
    return ",".join(out)


def load_india(key):
    wb = openpyxl.load_workbook(path(key), read_only=True, data_only=True)
    use_ws = [w for w in wb.worksheets if w.title.lower().startswith("use")][0]
    sup_ws = [w for w in wb.worksheets if w.title.lower().startswith("supply")][0]
    use, sup = list(use_ws.iter_rows(values_only=True)), list(sup_ws.iter_rows(values_only=True))
    T = dict(key=key, year=SOURCES[key]["year"], use_sheet=use_ws.title, sup_sheet=sup_ws.title,
             uh=[str(h).strip() if h else "" for h in use[1]], sh=[str(h).strip() if h else "" for h in sup[1]],
             products={}, special={}, sprod={})
    for i, r in enumerate(use):
        if isinstance(r[0], (int, float)) and 1 <= r[0] <= 155:
            T["products"][int(r[0])] = (i + 1, str(r[1]).strip(), r)
        elif r[1] and isinstance(r[1], str):
            T["special"][r[1].strip()] = (i + 1, r)
    for i, r in enumerate(sup):
        if isinstance(r[0], (int, float)) and 1 <= r[0] <= 155:
            T["sprod"][int(r[0])] = (i + 1, str(r[1]).strip(), r)
    return T


def india_costs(T, industry, split_packaging):
    col = T["uh"].index(industry)
    c = {k: 0.0 for k in COST_KEYS}
    groups = {"materials": [], "packaging": [], "energy": [], "transport_in": [], "services": []}
    for sl, (_r, _n, r) in T["products"].items():
        v = _num(r[col])
        if sl in IN_ENERGY:
            k = "energy"
        elif sl in IN_TRANSPORT:
            k = "transport_in"
        elif split_packaging and sl in IN_PACK:
            k = "packaging"
        elif sl in IN_GOODS:
            k = "materials"
        else:
            k = "services"
        c[k] += v
        groups[k].append(sl)
    for lab in ("CIF", "Purchases of Residents abroad", "Purchases of Non-Residents in domestic market"):
        if lab in T["special"]:
            c["services"] += _num(T["special"][lab][1][col])
    sp = T["special"]
    ic = _num(sp["Total Use"][1][col])
    c["net_production_taxes"] = _num(sp["Production Taxes less Subsidies"][1][col])
    c["depreciation"] = _num(sp["Consumption of Fixed Capital"][1][col])
    c["labour"] = _num(sp["Compensation of Employees"][1][col])
    c["operating_surplus"] = _num(sp["Operating Surplus"][1][col])
    inputs = sum(c[k] for k in ("materials", "packaging", "energy", "transport_in", "services"))
    if ic and abs(inputs - ic) / ic > 0.01:
        print(f"WARN {T['key']} {industry}: input rows {inputs:.0f} vs Total Use {ic:.0f}", file=sys.stderr)
    out = ic + c["net_production_taxes"] + c["depreciation"] + c["labour"] + c["operating_surplus"]
    shares = {k: v / out for k, v in c.items()}
    xl = openpyxl.utils.get_column_letter(col + 1)
    loc = (f"MoSPI SUT {T['year']}, sheet '{T['use_sheet']}', column {xl} '{industry}': "
           f"materials = product Sl. {_ranges(groups['materials'])}"
           + (f"; packaging = Sl. {_ranges(groups['packaging'])} (paper, plastic products)" if split_packaging else "")
           + f"; energy = Sl. {_ranges(groups['energy'])}; transport inputs = Sl. {_ranges(groups['transport_in'])}; "
           f"services = Sl. {_ranges(groups['services'])} + CIF/purchases rows; labour = 'Compensation of Employees' (row {sp['Compensation of Employees'][0]}); "
           f"operating surplus = 'Operating Surplus' (row {sp['Operating Surplus'][0]}); depreciation = 'Consumption of Fixed Capital' (row {sp['Consumption of Fixed Capital'][0]}); "
           f"net production taxes = row {sp['Production Taxes less Subsidies'][0]}; output = 'Total Use' (row {sp['Total Use'][0]}) + GVA income rows "
           f"= Rs {out:,.0f} crore")
    return shares, loc


def india_margin(T, sls):
    idx = {h.strip().lower(): i for i, h in enumerate(T["sh"])}
    ci = {k: idx[n] for k, n in dict(bp="supply at bp", imp="imports after cif adjustment", ttm="trade and transport margins",
                                     duty="import duty", tax="product taxes", sub="subsidy on products").items()}
    tot = {k: 0.0 for k in ci}
    rows = []
    for sl in sls:
        rown, name, r = T["sprod"][sl]
        rows.append(f"row {rown} Sl.{sl} '{name}'")
        for k, i in ci.items():
            tot[k] += _num(r[i])
    base = tot["bp"] + tot["imp"]
    loc = (f"MoSPI SUT {T['year']}, sheet '{T['sup_sheet']}', {'; '.join(rows)}: 'Trade and Transport Margins' / "
           f"('Supply at BP' + 'Imports after cif adjustment') = {tot['ttm']:,.0f} / {base:,.0f} Rs crore")
    return tot["ttm"] / base, (tot["duty"] + tot["tax"] + tot["sub"]) / base, loc


# ---------------------------------------------------------------- BEA
def us_cat(code, split_packaging):
    c = str(code).strip()
    if c in US_ENERGY:
        return "energy"
    if c[:2] in ("48", "49"):
        return "transport_in"
    if split_packaging and c in US_PACK:
        return "packaging"
    if c[:1] in ("1", "3") or c[:2] == "21" or c in ("S00401", "S00402"):
        return "materials"
    return "services"


def load_bea_use():
    wb = openpyxl.load_workbook(os.path.join(CACHE, "bea", "Use_SUT_Framework_2017_DET.xlsx"), read_only=True, data_only=True)
    rows = list(wb["2017"].iter_rows(values_only=True))
    body = {str(r[0]).strip(): (i, r) for i, r in enumerate(rows[6:], start=7) if r[0] is not None}
    return dict(codes=[str(c).strip() if c is not None else "" for c in rows[5]], names=list(rows[4]), body=body)


def bea_costs(B, inds, split_packaging):
    cols = [B["codes"].index(c) for c in inds]
    c = {k: 0.0 for k in COST_KEYS}
    stop = B["body"]["T005"][0]
    for code, (rown, r) in B["body"].items():
        if rown < stop:
            c[us_cat(code, split_packaging)] += sum(_num(r[i]) for i in cols)
    g = lambda k: sum(_num(B["body"][k][1][i]) for i in cols)  # noqa: E731
    c["labour"], c["net_production_taxes"], c["operating_surplus"] = g("V00100"), g("T00OTOP"), g("V00300")
    out = g("T018")
    names = [f"{x} '{B['names'][B['codes'].index(x)]}'" for x in inds]
    loc = (f"BEA Use_SUT_Framework_2017_DET.xlsx, sheet '2017', industry column(s) {', '.join(names)}: commodity rows above T005 grouped "
           f"(energy {sorted(US_ENERGY)}; transport 48xxxx/49xxxx" + (f"; packaging {sorted(US_PACK)}" if split_packaging else "")
           + f"; materials 1xxxxx/21xxxx/3xxxxx/scrap/used; services = rest); labour V00100; taxes T00OTOP; gross operating surplus V00300 "
           f"(incl. depreciation); output T018 = USD {out:,.0f} million")
    return {k: v / out for k, v in c.items()}, loc


def load_bea_margins():
    wb = openpyxl.load_workbook(path("bea_margins_2017"), read_only=True, data_only=True)
    pce, allu = {}, {}
    for i, r in enumerate(wb["2017"].iter_rows(min_row=6, values_only=True), start=6):
        if r[2] is None or r[0] is None:
            continue
        cc = str(r[2]).strip()
        vals = [_num(x) for x in r[4:9]]
        a = allu.setdefault(cc, [0.0] * 5)
        for j in range(5):
            a[j] += vals[j]
        if r[0] == "F01000":
            pce[cc] = (i, vals, r[3])
    return pce, allu


def bea_margin(M, comms):
    pce, allu = M
    tot, rows, basis = [0.0] * 5, [], "PCE"
    have = [c for c in comms if c in pce and pce[c][1][0] > 0]
    if have and sum(pce[c][1][1] + pce[c][1][2] + pce[c][1][3] for c in have) <= 0:
        have = []
    # households must be a material buyer (>=10% of purchaser value) for PCE margins to be representative
    if have and sum(pce[c][1][4] for c in have) < 0.10 * sum(allu[c][4] for c in comms if c in allu):
        have = []
    if have:
        for c in have:
            i, v, nm = pce[c]
            rows.append(f"row {i} ({c} '{nm}')")
            tot = [a + b for a, b in zip(tot, v)]
    else:
        basis = "all uses"
        for c in comms:
            if c in allu:
                tot = [a + b for a, b in zip(tot, allu[c])]
                rows.append(f"all rows with Commodity Code {c}")
    if not tot[0]:
        return None
    p, t, w, r, _ = tot
    loc = (f"BEA Margins_Before_Redefinitions_2017_DET.xlsx, sheet '2017', "
           + (f"Industry Code F01000 (Personal consumption expenditures) {'; '.join(rows)}" if basis == "PCE" else '; '.join(rows))
           + f": producers' value {p:,.0f}, transportation {t:,.0f}, wholesale {w:,.0f}, retail {r:,.0f} (USD million)")
    return dict(w=w / p, r=r / p, t=t / p, basis=basis, loc=loc)


def load_ghg():
    with open(path("epa_ghg_v13"), encoding="utf-8-sig") as f:
        text = f.read().splitlines()
    rows = list(csv.DictReader(text))
    by = {}
    for line, r in zip(text[1:], rows):
        by.setdefault(r["Reference USEEIO Code"], []).append((line, r))
    return by


def load_gst():
    if not os.path.exists(TAX):
        return {}
    rates = {}
    for row in json.load(open(TAX, encoding="utf-8")):
        for g in row.get("groups") or []:
            rates.setdefault(g, row)
    return rates


# ---------------------------------------------------------------- records
def S(key):
    s = SOURCES[key]
    return {"title": s["title"], "publisher": s["publisher"], "url": s["url"], "year": s["year"]}


def rec(gid, rid, stage, metric, unit, label, confidence, source, locator, notes, value=None, low=None, high=None,
        formula=None, quote="", currency="none", **extra):
    r = {"id": f"{gid}-{rid}", "object": gid, "stage": stage, "metric": metric,
         "value": None if value is None else round(value, 3), "low": None if low is None else round(low, 3),
         "high": None if high is None else round(high, 3), "unit": unit, "currency": currency, "label": label,
         "confidence": confidence, "source": source, "quote": quote, "locator": locator, "accessed": TODAY,
         "checked": TODAY, "formula": formula, "notes": notes, "industry": gid, "geography": "India (with US comparison)"}
    r.update(extra)
    return r


def retail_shares(cost, m, g):
    R = (1 + m["w"] + m["r"] + m["t"]) * (1 + g)
    return {
        "raw-materials": cost["materials"] / R,
        "packaging": cost["packaging"] / R,
        "manufacturing": (cost["labour"] + cost["energy"] + cost["services"] + cost["net_production_taxes"] + cost["depreciation"]) / R,
        "brand": cost["operating_surplus"] / R,
        "transport": (cost["transport_in"] + m["t"]) / R,
        "wholesale": m["w"] / R,
        "retail": m["r"] / R,
        "taxes": g / (1 + g),
    }


STAGE_EXPLAIN = {
    "raw-materials": "Goods bought by the producer (agricultural, mineral and manufactured inputs, incl. imported components), at purchasers' prices.",
    "packaging": "Proxy: the producer's purchases of paper and plastic products (BEA: paperboard containers, plastic packaging/bottles, metal cans, glass).",
    "manufacturing": "Conversion cost at the producer: wages and salaries, energy (fuel, electricity), purchased services (repairs, rent, finance, advertising, business services), net production taxes and depreciation.",
    "brand": "Producer's operating surplus: profit, brand/IP rents and, in India, mixed income of self-employed producers (part of which is really owners' labour). For the US source it is gross (incl. depreciation).",
    "transport": "Freight bought by the producer plus transport margins on the way to the shop.",
    "wholesale": "Wholesale trade margin.",
    "retail": "Retail trade margin (the shop's gross margin: staff, rent, profit).",
    "taxes": "GST at the rate assumed for this group (the app should prefer the exact statutory rate from data/tax/gst.json).",
}


def main():
    ensure_all()
    IN = [load_india("india_sut_2023_24"), load_india("india_sut_2022_23")]
    B, M, G, GST = load_bea_use(), load_bea_margins(), load_ghg(), load_gst()
    os.makedirs(OUT, exist_ok=True)
    index, problems = [], []
    for gdef in GROUPS:
        gid, name, parent, ikey, sls, bea, hsn, kws, notes = gdef[:9]
        opt = gdef[9] if len(gdef) > 9 else {}
        comms = opt.get("comm", bea)
        fit = opt.get("fit", "direct" if ikey in DIRECT else "broader")
        conf = "medium" if fit == "direct" else "low"
        pack = parent in ("packaged-food", "beverage-commodity") or (ikey in ("CHEM", "PHARMA") and 93 in sls or 92 in sls)
        missing = [c for c in bea if c not in B["codes"]]
        if missing:
            problems.append(f"{gid}: BEA codes not in Use table {missing}")
            continue
        industry = IN_IND[ikey]
        costs = [(f"MoSPI SUT {T['year']}",) + india_costs(T, industry, pack) for T in IN]
        costs.append(("BEA 2017",) + bea_costs(B, bea, pack))
        inm = [india_margin(T, sls) for T in IN]
        usm = bea_margin(M, comms)
        if not usm:
            problems.append(f"{gid}: no BEA margins for {comms}")
            continue
        split_total = usm["w"] + usm["r"] + usm["t"]
        if split_total <= 0:
            problems.append(f"{gid}: BEA margins are zero; India margin assigned to transport")
            scen_a = {"w": 0.0, "r": 0.0, "t": inm[0][0]}
        else:
            scen_a = {k: inm[0][0] * usm[k] / split_total for k in ("w", "r", "t")}
        scen_b = {k: usm[k] for k in ("w", "r", "t")}
        scen_mid = {k: (scen_a[k] + scen_b[k]) / 2 for k in ("w", "r", "t")}
        taxrow = GST.get(gid)
        g = (taxrow["gst_rate"] / 100.0) if taxrow else 0.0
        g_note = (f"GST {taxrow['gst_rate']}% assumed (data/tax/gst.json HSN {taxrow['hsn']}"
                  + (f", {taxrow['conditions']}" if taxrow.get("conditions") else "") + ")") if taxrow else \
            "No GST row for this group: shares are of the pre-tax price (non-GST goods carry state excise/VAT not modelled here)"
        combos = [retail_shares(c[1], m, g) for c, m in iproduct(costs, (scen_a, scen_b))]
        central = retail_shares(costs[0][1], scen_mid, g)
        records = []
        common_loc = " | ".join([c[2] for c in costs] + [inm[0][2], usm["loc"]])
        formula = ("share = stage amount / ((1 + m_w + m_r + m_t) * (1 + g)), producer basic value = 1; "
                   "production stages from cost shares of industry output, margins from MoSPI trade and transport margins split in BEA PCE "
                   "proportions (scenario A) or BEA 2017 PCE margins (scenario B); low/high = min/max over 3 cost sources x 2 scenarios; "
                   f"value = MoSPI 2023-24 costs with mean margins; g = {g * 100:g}%")
        for st in ["raw-materials", "packaging", "manufacturing", "transport", "brand", "wholesale", "retail", "taxes"]:
            if st == "packaging" and not pack:
                records.append(rec(gid, "share-packaging", st, "share_of_retail_price", "%", "unavailable", "low", None, "",
                                   "Packaging is not separated for this group in input-output tables; it is included in raw-materials."))
                continue
            if st == "taxes" and not taxrow:
                records.append(rec(gid, "share-taxes", st, "share_of_retail_price", "%", "unavailable", "low", None, "",
                                   "Not a GST good, or no verified GST row yet; state excise/VAT not modelled."))
                continue
            vals = [c[st] * 100 for c in combos]
            records.append(rec(
                gid, f"share-{st}", st, "share_of_retail_price", "%", "calculated", conf, S("india_sut_2023_24"),
                common_loc, f"{STAGE_EXPLAIN[st]} Industry average, not this exact product. {g_note}.",
                value=central[st] * 100, low=min(vals), high=max(vals), formula=formula, assumed_gst_rate=g * 100))
        records.append(rec(gid, "share-processing", "processing", "share_of_retail_price", "%", "unavailable", "low", None, "",
                           "Input-output tables record one producing industry; first-stage processing is inside raw-materials (bought inputs) and manufacturing."))
        # context: cost structure of producer output
        for k, lab in [("materials", "share_materials"), ("labour", "share_labour"), ("energy", "share_energy"),
                       ("transport_in", "share_transport_inputs"), ("services", "share_services"),
                       ("depreciation", "share_depreciation"), ("operating_surplus", "share_operating_surplus"),
                       ("net_production_taxes", "share_net_production_taxes")] + ([("packaging", "share_packaging")] if pack else []):
            by = {c[0]: round(c[1][k] * 100, 2) for c in costs}
            iv = [costs[0][1][k] * 100, costs[1][1][k] * 100]
            us_note = " BEA has no depreciation split (it is inside gross operating surplus)." if k in ("depreciation", "operating_surplus") else ""
            records.append(rec(
                gid, f"cost-{k.replace('_', '-')}", "context", lab, "% of producer output at basic prices", "calculated", conf,
                S("india_sut_2023_24"), costs[0][2] + " | " + costs[1][2],
                f"Cost structure of the India industry '{industry}' (value = 2023-24; low/high = 2022-23..2023-24). US 2017 comparison: {by['BEA 2017']}%.{us_note}",
                value=iv[0], low=min(iv), high=max(iv), formula=f"{k} / industry output at basic prices", by_source=by))
        # context: margins
        records.append(rec(
            gid, "margin-trade-transport-india", "context", "trade_transport_margin", "% of basic-price supply", "calculated", "medium",
            S("india_sut_2023_24"), inm[0][2] + " | " + inm[1][2],
            "Average over ALL buyers of the product (businesses and households); household retail margins are usually higher. Value = 2023-24; low/high = 2022-23..2023-24.",
            value=inm[0][0] * 100, low=min(m[0] for m in inm) * 100, high=max(m[0] for m in inm) * 100,
            formula="Trade and Transport Margins / (Supply at BP + Imports after cif adjustment)"))
        for k, lab, nm in [("w", "wholesale_margin_us_pce", "wholesale"), ("r", "retail_margin_us_pce", "retail"), ("t", "transport_margin_us_pce", "transport")]:
            records.append(rec(
                gid, f"margin-{nm}-us", "context", lab, "% of producer value", "calculated", "medium", S("bea_margins_2017"), usm["loc"],
                f"US 2017 {nm} margin on {'household (PCE) purchases' if usm['basis'] == 'PCE' else 'all purchases (no household rows for this commodity)'}; used for the wholesale/retail/transport split.",
                value=usm[k] * 100, formula=f"{nm} margin / producers' value"))
        records.append(rec(
            gid, "net-product-tax-india", "context", "effective_net_product_tax", "% of basic-price supply", "calculated", "low",
            S("india_sut_2023_24"), inm[0][2].replace("'Trade and Transport Margins'", "('Import Duty' + 'Product taxes' + 'Subsidy on Products')"),
            "Economy-wide average of taxes on the product net of subsidies (includes GST later credited to businesses, and exempt sales). Cross-check only; use statutory rates for shelf prices.",
            value=inm[0][1] * 100, formula="(Import Duty + Product taxes + Subsidy on Products) / (Supply at BP + Imports after cif adjustment)"))
        # environment
        ef = []
        for code in bea:
            hits = G.get(code) or []
            if hits:
                ef.append((code, hits[0]))
        if ef:
            vals = [float(h[1]["Supply Chain Emission Factors with Margins"]) for _, h in ef]
            src = S("epa_ghg_v13")
            env_note = ("Cradle-to-shelf supply-chain GHG intensity of US production (EPA USEEIO v2.0-based factors, all GHGs, AR5 GWP). "
                        "Multiply by a USD purchaser price. Indian supply chains are usually more carbon-intensive (coal-heavy grid), so this is likely a lower bound for Indian-made goods. Excludes use-phase emissions.")
            if len(ef) == 1:
                line, r = ef[0][1]
                records.append(rec(gid, "co2e-per-usd", "environment", "co2e_per_usd", "kg CO2e per USD (2022, purchaser price)", "verified", "medium",
                                   src, f"SupplyChainGHGEmissionFactors_v1.3.0_NAICS_CO2e_USD2022.csv, row NAICS {r['2017 NAICS Code']} (Reference USEEIO Code {ef[0][0]}), column 'Supply Chain Emission Factors with Margins'",
                                   env_note, value=vals[0], quote=line))
            else:
                quotes = " || ".join(h[0] for _, h in ef)
                records.append(rec(gid, "co2e-per-usd", "environment", "co2e_per_usd", "kg CO2e per USD (2022, purchaser price)", "calculated", "medium",
                                   src, "SupplyChainGHGEmissionFactors_v1.3.0_NAICS_CO2e_USD2022.csv, rows " + ", ".join(f"NAICS {h[1]['2017 NAICS Code']} (USEEIO {c})" for c, h in ef) + ", column 'Supply Chain Emission Factors with Margins'",
                                   env_note + " Value = mean of the listed factors.", value=sum(vals) / len(vals), low=min(vals), high=max(vals),
                                   formula="mean of the listed EPA factors", quote=quotes))
        else:
            records.append(rec(gid, "co2e-per-usd", "environment", "co2e_per_usd", "kg CO2e per USD (2022, purchaser price)", "unavailable", "low", None, "",
                               f"No EPA factor row for USEEIO code(s) {bea}."))
        doc = {"id": gid, "name": name, "parent": parent, "keywords": sorted(set(k.lower() for k in kws)), "hsn": hsn,
               "label": "calculated", "disclaimer": "Industry average, not this exact product.",
               "mapping": {"india_sut_industry": industry, "india_fit": fit,
                           "india_sut_products": [f"Sl.{s} {IN[0]['sprod'][s][1]}" for s in sls],
                           "bea_industries": bea, "bea_margin_commodities": comms, "bea_margin_basis": usm["basis"]},
               "notes": notes, "generated_by": "scripts/industry/build_industry.py", "records": records}
        with open(os.path.join(OUT, f"{gid}.json"), "w", encoding="utf-8", newline=chr(10)) as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
        index.append({"id": gid, "name": name, "parent": parent, "hsn": hsn})
        print(f"{gid:30s} " + " ".join(f"{k[:4]}={central[k] * 100:5.1f}" for k in central), file=sys.stderr)
    with open(os.path.join(HERE, ".cache", "industry_index.json"), "w", encoding="utf-8", newline=chr(10)) as f:
        json.dump({"generated_by": "scripts/industry/build_industry.py", "accessed": TODAY, "count": len(index), "groups": index}, f, indent=1)
        f.write("\n")
    for p in problems:
        print("PROBLEM", p, file=sys.stderr)
    print(f"wrote {len(index)} groups; {len(problems)} problems")


if __name__ == "__main__":
    main()
