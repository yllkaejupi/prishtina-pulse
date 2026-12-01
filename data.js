// ---------------------------------------------------------------------------
// data.js: loads data.json and exports the helper functions.
// main.js and insights.js both import from here, so the data is
// fetched once and the helpers live in one place.
// ---------------------------------------------------------------------------

const response = await fetch("data.json");
if (!response.ok) {
  throw new Error(`data.json not found (HTTP ${response.status}). Is it in the same folder as index.html?`);
}
export const data = await response.json();

export const FOCUS = "Prishtinë";
export const ALL_SECTORS = "ALL";

// Quarters where per-sector numbers can't be trusted (see prepare_data.py)
const badSectorQuarters = new Set(data.meta.sectorUnreliableQuarters ?? []);

// One number per quarter for a municipality + sector (or ALL_SECTORS)
export function getSeries(municipality, sector) {
  const bySector = data.values[municipality];

  if (sector !== ALL_SECTORS) {
    // Hide the scrambled quarters by turning them into gaps (null)
    return bySector[sector].map((n, i) =>
      badSectorQuarters.has(data.quarters[i]) ? null : n
    );
  }

  // All sectors: add the sectors together, quarter by quarter.
  // The raw values are fine here: the per-municipality totals look normal.
  return data.quarters.map((_, i) => {
    const numbers = Object.values(bySector)
      .map(series => series[i])
      .filter(n => n !== null);
    return numbers.length === 0 ? null : numbers.reduce((a, b) => a + b, 0);
  });
}

// Total of a series, ignoring nulls
export function sum(series) {
  return series.reduce((total, n) => total + (n ?? 0), 0);
}

// Average per quarter over the given years, ignoring nulls.
// An average, not a sum, so that windows with missing quarters stay comparable.
export function avgYears(series, years) {
  const values = series.filter((n, i) =>
    n !== null && years.includes(data.quarters[i].slice(0, 4))
  );
  return values.length === 0 ? null : sum(values) / values.length;
}

// Growth in % between two windows, or null if it can't be computed
export function growth(series, beforeYears = ["2019", "2020"], afterYears = ["2022", "2023"]) {
  const before = avgYears(series, beforeYears);
  const after = avgYears(series, afterYears);
  if (before === null || after === null || before === 0) return null;
  return (after - before) / before * 100;
}

// Kosovo-wide series = all municipalities added together, quarter by quarter
export function kosovoSeries(sector) {
  const all = data.municipalities.map(m => getSeries(m, sector));
  return data.quarters.map((_, i) => {
    const numbers = all.map(s => s[i]).filter(n => n !== null);
    return numbers.length === 0 ? null : sum(numbers);
  });
}

export function sectorName(code) {
  return code === ALL_SECTORS ? "all sectors" : data.sectors.find(s => s.code === code).name;
}

// Formatting helpers
export const fmt = n => Math.round(n).toLocaleString("en-US");
export const pct = (n, digits = 0) => `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;