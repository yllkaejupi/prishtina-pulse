# Prishtina Pulse

**Where are new businesses opening in Kosovo?** An interactive dashboard that explores new business registrations across Kosovo's 38 municipalities from 2018 to 2023, with a focus on Prishtina.

**Live demo:** https://yllkaejupi.github.io/prishtina-pulse/

**API:** [prishtina-pulse-api](https://github.com/yllkaejupi/prishtina-pulse-api), a REST API I built with Node.js and Express

![Prishtina Pulse dashboard](docs/screenshot.png)

---

## Features

- **Choropleth map** of all 38 municipalities, colored by growth in new registrations. Hover for details, or click a municipality to compare it with Prishtina.
- **Trend chart** comparing Prishtina with any other municipality, quarter by quarter.
- **Sector filter** covering 19 economic sectors (IT, retail, construction, …). The map, chart and cards all update together.
- **Summary cards**: total registrations, Prishtina's share of Kosovo, comparison ratio, and growth.
- **Top 5 ranking** of municipalities by year, loaded from my own REST API.
- **Auto-generated insights**: JavaScript rules scan the data and write plain-language findings. The wording changes when the results do.

## Key findings

- Prishtina accounts for **~30%** of all new businesses in Kosovo (17,488 between 2018 Q3 and 2023 Q4).
- But growth is **spreading beyond the capital**: Prishtina grew **+13%** (2022–23 vs 2019–20), slower than Kosovo overall (**+19%**). Its share dropped from 30.6% to 29.1%.
- **Ferizaj** is the fastest-growing larger municipality (**+39%**).
- Prishtina dominates **Information & communication**: **56%** of all new IT businesses in Kosovo register there.

## Data

| Source | What | License |
|---|---|---|
| [Kosovo Agency of Statistics (ASKdata)](https://askdata.rks-gov.net/) | *Number of registered enterprises by municipality and sector of economic activity*, quarterly, 2018 Q3 – 2023 Q4 | Reuse allowed with attribution |
| [geoBoundaries](https://www.geoboundaries.org/) (ADM2, simplified) | Municipality boundaries | CC BY-SA 2.0, © OpenStreetMap contributors |

### Data problems I found, and how I handled them

Real open data is messy. These were the main issues:

1. **Scrambled sector data in 2023 Q1–Q3.** Per-sector numbers look misassigned in the source. For example, Manufacturing drops from ~345 to 4 per quarter while Public administration jumps from ~2 to 166, yet the totals per municipality stay normal. Left as-is, this produced a fake "+1,297% growth in agriculture" insight. **Fix:** per-sector values for those quarters are hidden (shown as gaps), while all-sector totals still use the full data.
2. **Unusual quarters.** 2022 Q4 is ~64% below a typical quarter and 2023 Q3 is ~105% above it. **Fix:** growth compares *two-year windows* (2022–23 vs 2019–20), so the two anomalies cancel out. The dashboard also detects and flags these quarters automatically.
3. **Missing values.** The source uses `:` for "not available" (mostly 2020 Q2, during COVID). **Fix:** these become `null` rather than `0`, so charts show a gap instead of a fake drop, and growth uses *averages per quarter* so windows with missing data stay comparable.
4. **Small numbers.** A municipality going from 43 to 103 registrations shows "+140%". **Fix:** minimum thresholds before a municipality can top a ranking or get a color on the map.
5. **Name mismatches.** 17 of 38 municipality names differ between the map file and the statistics ("Pristina" vs "Prishtinë", and "Drenas" vs "Gllogoc" for the same municipality). **Fix:** a name mapping, plus a check that stops the script if any name doesn't match.
6. **Polygon winding order.** D3 expects outer rings drawn clockwise. The source GeoJSON uses the opposite, which would make D3 fill the whole world *except* Kosovo. **Fix:** rings are reversed during preprocessing, using the shoelace formula to detect their direction.

### Known issues I haven't fixed yet

While reviewing the project I found two more problems in the source data:

7. **2020 Q1 is an exact copy of 2019 Q3.** All 722 values (38 municipalities × 19 sectors) are identical, which can't happen naturally. It's most likely an export error in the source.
8. **Agriculture is 0 everywhere for five quarters** (2019 Q2 – 2020 Q2). These are zeros, not missing values, so agriculture growth is overstated.

## Tech stack

- **Vanilla JavaScript** (ES modules, no framework or build step)
- **[D3.js](https://d3js.org/)** for the map (projection, data join, color scale)
- **[Chart.js](https://www.chartjs.org/)** for the trend chart
- **Node.js + Express** for the [REST API](https://github.com/yllkaejupi/prishtina-pulse-api) behind the Top 5 ranking
- **Python + pandas** for one-time data cleaning and preprocessing
- **GitHub Pages** for hosting the dashboard, **Render** for hosting the API

### How the parts work together

The map, chart, cards and insights read `data.json` directly in the browser. The Top 5 card asks the API, which calculates the ranking on the server and returns JSON. If the API isn't available, only that card shows a message and the rest keeps working.

The API runs on a free plan and sleeps when nobody uses it, so the ranking can take about a minute to appear the first time.

## Project structure

```
├── index.html            Page layout
├── style.css             Styles
├── main.js               Builds the page: dropdowns, cards, chart, wiring
├── data.js               Loads data.json and exports helper functions
├── insights.js           Rules that generate the insight sentences
├── map.js                D3 map, tooltip and legend
├── top.js                Top 5 card, loaded from the API
├── data.json             Cleaned statistics (generated)
├── municipalities.json   Cleaned boundaries (generated)
├── docs/
│   └── screenshot.png    README screenshot
└── scripts/
    ├── prepare_data.py   ASK CSV → data.json
    ├── prepare_map.py    geoBoundaries GeoJSON → municipalities.json
    └── raw/              Original downloads
```

## Run locally

The page loads its data with `fetch()`, which browsers block on `file://` pages, so serve it through a local server:

```bash
python -m http.server
# then open http://localhost:8000
```

Or use the **Live Server** extension in VS Code.

## Rebuild the data

```bash
pip install pandas
python scripts/prepare_data.py scripts/raw/tab05_20261201-221141.csv data.json
python scripts/prepare_map.py scripts/raw/municipalities.geojson data.json municipalities.json
```

## What I learned

- Cleaning messy real-world data with pandas: encodings, wide-to-long reshaping, missing values
- Structuring a vanilla JS app with ES modules and small composable functions
- D3 fundamentals: projections, data joins, scales, and SVG drawing order
- Chart.js: create a chart once, then update its data
- Data storytelling: picking metrics the data can actually support, and being upfront about its flaws
- Defensive frontend code: clear error messages when a file fails to load
- Connecting a frontend to my own API with `fetch()`, including loading and error states

## Possible next steps

- Add the "closed businesses" table to show **net** growth (new minus closed)
- Make the insights react to the sector filter
- Extend the data to 2024–2025 when ASK publishes it
- Load more of the dashboard from the API
- Exclude the duplicated and partial quarters from the growth windows