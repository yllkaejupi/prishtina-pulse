"""
Prishtina Pulse - data preparation
Turns the ASKdata CSV export into data.json for the frontend:
  1. reads the CSV (Windows-1250 encoding, 2 title lines before the header)
  2. reshapes it from wide (one column per quarter+sector) to long
  3. turns ':' (not available) into null instead of 0
  4. marks the quarters whose per-sector numbers look scrambled

Usage:  python prepare_data.py <tab05.csv> [output.json]
"""
import json
import re
import sys

import pandas as pd

INPUT = sys.argv[1] if len(sys.argv) > 1 else "tab05.csv"
OUTPUT = sys.argv[2] if len(sys.argv) > 2 else "data.json"

# Short, readable names for the 19 NACE sectors (the source names are long
# and partly mistranslated, e.g. "C - Production", "F - Builder")
SECTOR_NAMES = {
    "A": "Agriculture, forestry & fishing",
    "B": "Mining & quarrying",
    "C": "Manufacturing",
    "D": "Electricity, gas & steam supply",
    "E": "Water supply & waste management",
    "F": "Construction",
    "G": "Wholesale & retail trade",
    "H": "Transport & storage",
    "I": "Accommodation & food",
    "J": "Information & communication",
    "K": "Finance & insurance",
    "L": "Real estate",
    "M": "Professional & scientific",
    "N": "Administrative & support",
    "O": "Public administration",
    "P": "Education",
    "Q": "Health & social work",
    "R": "Arts & recreation",
    "S": "Other services",
}

# Per-sector values in these quarters look misassigned in the source
# (e.g. Manufacturing ~345 -> 4, Public administration ~2 -> 166),
# while the totals per municipality stay normal. The frontend hides them.
SECTOR_UNRELIABLE = ["2023-Q1", "2023-Q2", "2023-Q3"]

# --- 1. Read ---------------------------------------------------------------
# The file is Windows-1250 (ë, ç), and starts with a title line + empty line.
# na_values=":" -> ASK's "not available" becomes NaN, not 0.
df = pd.read_csv(INPUT, encoding="cp1250", skiprows=2, na_values=":")
df = df.rename(columns={df.columns[0]: "municipality"})

# --- 2. Wide -> long ----------------------------------------------------------
# Columns look like "Q4 2023 A - Agriculture, forestry and fishing"
long = df.melt(id_vars="municipality", var_name="column", value_name="count")
parts = long["column"].str.extract(r"^Q(\d) (\d{4}) ([A-Z])")
long["quarter"] = parts[1] + "-Q" + parts[0]          # "2023-Q4" sorts correctly
long["sector"] = parts[2]

if long["quarter"].isna().any():
    sys.exit("Some columns didn't match the 'Qn YYYY X - ...' pattern")

# --- 3. Build the nested structure the frontend wants ------------------------
# values[municipality][sector] = [one number per quarter, in order]
quarters = sorted(long["quarter"].unique())
municipalities = sorted(long["municipality"].unique())   # alphabetical
sectors = sorted(long["sector"].unique())

table = long.pivot_table(index=["municipality", "sector"], columns="quarter",
                         values="count", aggfunc="first", dropna=False)
table = table.reindex(columns=quarters)

def clean(x):
    return None if pd.isna(x) else int(x)

values = {
    m: {s: [clean(x) for x in table.loc[(m, s)]] for s in sectors}
    for m in municipalities
}

output = {
    "meta": {
        "title": "Newly registered enterprises by municipality and sector",
        "source": "Kosovo Agency of Statistics (ASKdata)",
        "unit": "enterprises registered in the quarter",
        "sectorUnreliableQuarters": SECTOR_UNRELIABLE,
        "notes": [
            "null = not available (':' in the source)",
            "2020-Q2 has many missing values (COVID-19 period)",
            "2022-Q4 is unusually low and 2023-Q3 unusually high in the source data",
        ],
    },
    "quarters": quarters,
    "municipalities": municipalities,
    "sectors": [{"code": s, "name": SECTOR_NAMES[s]} for s in sectors],
    "values": values,
}

with open(OUTPUT, "w", encoding="utf-8") as f:
    json.dump(output, f, ensure_ascii=False, indent=4)

print(f"Wrote {OUTPUT}: {len(municipalities)} municipalities, "
      f"{len(sectors)} sectors, {len(quarters)} quarters")