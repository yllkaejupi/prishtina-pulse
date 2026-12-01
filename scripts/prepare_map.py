"""
Prishtina Pulse - map preparation
Cleans the geoBoundaries GeoJSON so the frontend can use it directly:
  1. renames municipalities to match the ASK names in data.json
  2. fixes the polygon winding order for D3
  3. rounds coordinates to make the file smaller

Usage:  python prepare_map.py <municipalities.geojson> [data.json] [output.json]
"""
import json
import sys

INPUT = sys.argv[1] if len(sys.argv) > 1 else "municipalities.geojson"
DATA = sys.argv[2] if len(sys.argv) > 2 else "data.json"
OUTPUT = sys.argv[3] if len(sys.argv) > 3 else "municipalities.json"

# --- 1. Map file names (from OpenStreetMap) -> ASK names ----------------------
# Only the names that differ are listed. Everything else matches as-is.
NAME_FIX = {
    "Pristina": "Prishtinë",
    "Drenas": "Gllogoc",               # same municipality, two names
    "North Mitrovica": "Mitrovicë Veriore",
    "Mitrovica": "Mitrovicë",
    "Han i Elezit": "Hani i Elezit",
    "Shtërpcë": "Shtërpce",
    "Kamenica": "Kamenicë",
    "Podujeva": "Podujevë",
    "Suhareka": "Suharekë",
    "Malisheva": "Malishevë",
    "Peja": "Pejë",
    "Junik": "Juniku",
    "Gjakova": "Gjakovë",
    "Zveçan": "Zveqan",
    "Klina": "Klinë",
    "Gracanica": "Graçanica",
    "Mamusha": "Mamushë",
}

# --- 2. Winding order ----------------------------------------------------------
# D3 draws on a sphere, so it uses the ring direction to tell the inside of a
# shape from the outside. It expects outer rings clockwise and holes
# counter-clockwise. This file uses the opposite (the GeoJSON standard). Left
# as-is, D3 would fill the whole world *except* each municipality.
def signed_area(ring):
    """Shoelace formula: > 0 means counter-clockwise (x = lon, y = lat)."""
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:])) / 2

def fix_polygon(rings):
    fixed = []
    for i, ring in enumerate(rings):
        is_outer = i == 0
        clockwise = signed_area(ring) < 0
        if is_outer != clockwise:          # outer must be clockwise, holes not
            ring = ring[::-1]
        fixed.append([[round(x, 4), round(y, 4)] for x, y in ring])
    return fixed

def fix_geometry(geom):
    if geom["type"] == "Polygon":
        return {"type": "Polygon", "coordinates": fix_polygon(geom["coordinates"])}
    if geom["type"] == "MultiPolygon":
        return {"type": "MultiPolygon",
                "coordinates": [fix_polygon(p) for p in geom["coordinates"]]}
    raise ValueError(f"Unexpected geometry type: {geom['type']}")

# --- 3. Build the clean file ---------------------------------------------------
with open(INPUT, encoding="utf-8") as f:
    geo = json.load(f)
with open(DATA, encoding="utf-8") as f:
    ask_names = set(json.load(f)["municipalities"])

features = []
for feature in geo["features"]:
    raw = feature["properties"]["shapeName"].removeprefix("Municipality of ").strip()
    name = NAME_FIX.get(raw, raw)
    features.append({
        "type": "Feature",
        "properties": {"name": name},
        "geometry": fix_geometry(feature["geometry"]),
    })

# Check that every map name exists in the data, and the other way round
map_names = {f["properties"]["name"] for f in features}
missing_in_data = map_names - ask_names
missing_on_map = ask_names - map_names
if missing_in_data or missing_on_map:
    sys.exit(f"Name mismatch!\n  on map but not in data: {missing_in_data}\n"
             f"  in data but not on map: {missing_on_map}")

with open(OUTPUT, "w", encoding="utf-8") as f:
    json.dump({"type": "FeatureCollection", "features": features},
              f, ensure_ascii=False, separators=(",", ":"))

print(f"Wrote {OUTPUT}: {len(features)} municipalities, all names match data.json")