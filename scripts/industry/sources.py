"""Raw source registry + downloader for the industry baseline.

Run:  python -I scripts/industry/sources.py      (downloads anything missing into scripts/industry/.cache/)

Raw files are cached locally and are NOT committed (see scripts/industry/.gitignore).
curl is used (with --ssl-no-revoke on Windows) because some government hosts fail
Python's default TLS revocation checks behind corporate proxies.
"""
from __future__ import annotations

import os
import subprocess
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")

SOURCES = {
    "india_sut_2023_24": {
        "file": "sut_2023-24.xlsx",
        "url": "https://www.mospi.gov.in/uploads/publications_reports/publications_reports1788173315135_8fb39764-d999-48c2-a479-67aee1e91051_Supply_Use_table_2023-24_(1).xlsx",
        "title": "Supply and Use Table 2023-24 (current prices, Rs crore; 155 products x 67 industries)",
        "publisher": "National Statistics Office, Ministry of Statistics and Programme Implementation (MoSPI), Government of India",
        "landing": "https://www.mospi.gov.in/supply-use-tables",
        "year": "2023-24",
        "licence": "MoSPI website copyright policy (GIGW): material may be reproduced free of charge with source acknowledged, accurately and not in a misleading context; data.gov.in republications fall under GODL-India",
    },
    "india_sut_2022_23": {
        "file": "sut_2022-23.xlsx",
        "url": "https://www.mospi.gov.in/uploads/publications_reports/publications_reports1788173286808_21cfcaa3-bdab-4e6a-9d0e-fda61f69f2ad_Supply_Use_table_2022-23_(1).xlsx",
        "title": "Supply and Use Table 2022-23 (current prices, Rs crore; 155 products x 67 industries)",
        "publisher": "National Statistics Office, Ministry of Statistics and Programme Implementation (MoSPI), Government of India",
        "landing": "https://www.mospi.gov.in/supply-use-tables",
        "year": "2022-23",
        "licence": "MoSPI website copyright policy (GIGW): material may be reproduced free of charge with source acknowledged, accurately and not in a misleading context; data.gov.in republications fall under GODL-India",
    },
    "bea_sup_zip": {
        "file": "bea_sup.zip",
        "url": "https://apps.bea.gov/industry/iTables%20Static%20Files/AllTablesSUP.zip",
        "title": "Supply-Use tables (AllTablesSUP.zip): Use_SUT_Framework_2017_DET.xlsx, Supply_2017_DET.xlsx",
        "publisher": "U.S. Bureau of Economic Analysis (BEA)",
        "landing": "https://www.bea.gov/industry/input-output-accounts-data",
        "year": "2017 (detail benchmark, 402 industries)",
        "licence": "U.S. federal government work - public domain (BEA asks for citation)",
    },
    "bea_margins_2017": {
        "file": "bea/Margins_Before_Redefinitions_2017_DET.xlsx",
        "url": "https://apps.bea.gov/industry/xls/underlying-estimates/Margins_Before_Redefinitions_2017_DET.xlsx",
        "title": "Margins, Before Redefinitions, 2017 (detail)",
        "publisher": "U.S. Bureau of Economic Analysis (BEA)",
        "landing": "https://www.bea.gov/industry/input-output-accounts-data",
        "year": "2017",
        "licence": "U.S. federal government work - public domain (BEA asks for citation)",
    },
    "epa_ghg_v13": {
        "file": "ghg.csv",
        "url": "https://pasteur.epa.gov/uploads/10.23719/1531143/SupplyChainGHGEmissionFactors_v1.3.0_NAICS_CO2e_USD2022.csv",
        "title": "Supply Chain Greenhouse Gas Emission Factors v1.3 by NAICS-6 (USEEIO v2.0-based), kg CO2e per 2022 USD purchaser price",
        "publisher": "U.S. Environmental Protection Agency (EPA), Office of Research and Development",
        "landing": "https://catalog.data.gov/dataset/supply-chain-greenhouse-gas-emission-factors-v1-3-by-naics-6",
        "year": "2024 release (2022 USD basis; GHG data year 2022)",
        "doi": "10.23719/1531143",
        "licence": "U.S. federal government work - public domain (no copyright in the US); cite EPA and the DOI",
    },
}


def path(key: str) -> str:
    return os.path.join(CACHE, SOURCES[key]["file"])


def download(key: str) -> str:
    p = path(key)
    if os.path.exists(p) and os.path.getsize(p) > 10000:
        return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    cmd = ["curl", "-sS", "-L", "-A", "Mozilla/5.0", "-o", p, SOURCES[key]["url"]]
    if os.name == "nt":
        cmd.insert(1, "--ssl-no-revoke")
    print("download", key, file=sys.stderr)
    subprocess.run(cmd, check=True)
    return p


def ensure_all() -> None:
    for k in SOURCES:
        download(k)
    z = path("bea_sup_zip")
    out = os.path.join(CACHE, "bea")
    for n in ("Use_SUT_Framework_2017_DET.xlsx", "Supply_2017_DET.xlsx"):
        if not os.path.exists(os.path.join(out, n)):
            zipfile.ZipFile(z).extract(n, out)


if __name__ == "__main__":
    ensure_all()
    print("ok")
