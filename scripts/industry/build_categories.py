"""Build data/industry/categories.json: keyword -> product-group map, plus Open Food Facts category tags
and Wikidata items mapped to groups.

Run: python -I scripts/industry/build_categories.py

- keywords come from scripts/industry/industry_config.py (curated; English, Indian English/Hinglish, brands)
- Open Food Facts tags: a group keyword is mapped to an OFF category tag only when it equals the tag's English
  name or synonym in the official taxonomy (static.openfoodfacts.org/data/taxonomies/categories.json, ODbL)
- Wikidata: each group's generic terms are looked up with wbsearchentities; an item is kept only when its English
  label equals the term exactly (case-insensitive). The QID, label and description are stored as returned.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from industry_config import GROUPS  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(HERE, ".cache")
OUT = os.path.join(REPO, "data", "industry", "categories.json")
TODAY = os.environ.get("ACCESSED_DATE", date.today().isoformat())
OFF_URL = "https://static.openfoodfacts.org/data/taxonomies/categories.json"


def curl_json(url, dest):
    if not os.path.exists(dest):
        cmd = ["curl", "-sS", "-L", "--max-time", "20", "--retry", "2", "-A", "TellAboutThis-data-build/1.0", "-o", dest, url]
        if os.name == "nt":
            cmd.insert(1, "--ssl-no-revoke")
        subprocess.run(cmd, check=True)
        time.sleep(0.1)
    try:
        with open(dest, encoding="utf-8") as f:
            return json.load(f)
    except ValueError:
        os.remove(dest)
        return curl_json(url, dest)


def norm(s):
    return re.sub(r"\s+", " ", s.strip().lower())


def generic_terms(g):
    gid, name, *_rest = g
    kws = g[7]
    terms = []
    for part in re.split(r",| & | and ", name):
        part = re.sub(r"\(.*?\)", "", part).strip().lower()
        if part and len(part) > 2:
            terms.append(part)
    for k in kws[:3]:
        if k not in terms and not any(ch.isdigit() for ch in k):
            terms.append(k)
    return terms[:3]


def main():
    off = curl_json(OFF_URL, os.path.join(CACHE, "off_categories.json"))
    off_names = {}
    for tag, node in off.items():
        names = []
        if isinstance(node.get("name"), dict) and node["name"].get("en"):
            names.append(node["name"]["en"])
        syn = node.get("synonyms", {})
        if isinstance(syn, dict):
            names += syn.get("en", []) or []
        for n in names:
            off_names.setdefault(norm(n), tag)
    keyword_map, off_map, wd_map, groups = {}, {}, {}, []
    wd_dir = os.path.join(CACHE, "wikidata")
    os.makedirs(wd_dir, exist_ok=True)
    for g in GROUPS:
        gid, name, parent, *_ = g
        kws = sorted(set(norm(k) for k in g[7]))
        groups.append({"id": gid, "name": name, "parent": parent, "hsn": g[6]})
        for k in kws + [norm(name)]:
            keyword_map.setdefault(k, [])
            if gid not in keyword_map[k]:
                keyword_map[k].append(gid)
        if parent in ("packaged-food", "beverage-commodity"):
            for k in kws + [norm(name)]:
                for cand in (k, k + "s", k + "es"):
                    if cand in off_names:
                        off_map.setdefault(off_names[cand], [])
                        if gid not in off_map[off_names[cand]]:
                            off_map[off_names[cand]].append(gid)
                        break
        for term in generic_terms(g):
            fn = os.path.join(wd_dir, re.sub(r"[^a-z0-9]+", "_", term) + ".json")
            url = ("https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=5&search="
                   + urllib.parse.quote(term))
            try:
                res = curl_json(url, fn)
            except Exception as e:  # network hiccup: skip term
                print("wikidata fail", term, e, file=sys.stderr)
                continue
            for hit in res.get("search", []):
                if norm(hit.get("label", "")) == norm(term):
                    q = hit["id"]
                    e = wd_map.setdefault(q, {"label": hit.get("label"), "description": hit.get("description", ""), "groups": []})
                    if gid not in e["groups"]:
                        e["groups"].append(gid)
                    break
    doc = {
        "generated_by": "scripts/industry/build_categories.py",
        "accessed": TODAY,
        "matching": ("Lower-case the query, then try the longest keyword that occurs as a whole phrase in it (so 'dairy milk silk' "
                     "hits 'dairy milk' -> chocolate-confectionery before 'milk' -> packaged-milk). When a keyword maps to several groups, "
                     "prefer the one whose other keywords also occur in the query, else the first listed."),
        "groups": groups,
        "keywords": dict(sorted(keyword_map.items())),
        "openFoodFactsCategories": {
            "source": {"title": "Open Food Facts categories taxonomy", "publisher": "Open Food Facts", "url": OFF_URL, "licence": "ODbL 1.0 (database), CC BY-SA (contents)"},
            "method": "group keyword equals the tag's English name or synonym (also tried with -s/-es plural)",
            "tags": dict(sorted(off_map.items())),
        },
        "wikidataItems": {
            "source": {"title": "Wikidata (wbsearchentities API)", "publisher": "Wikimedia Foundation", "url": "https://www.wikidata.org/w/api.php", "licence": "CC0 1.0"},
            "method": "search each group's generic terms; keep the hit whose English label equals the term exactly; map an item whose 'instance of'/'subclass of' chain reaches one of these QIDs to the listed groups",
            "items": dict(sorted(wd_map.items(), key=lambda kv: int(kv[0][1:]))),
        },
    }
    with open(OUT, "w", encoding="utf-8", newline=chr(10)) as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"groups {len(groups)}, keywords {len(keyword_map)}, OFF tags {len(off_map)}, Wikidata items {len(wd_map)}")


if __name__ == "__main__":
    main()
