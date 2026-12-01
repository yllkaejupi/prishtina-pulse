// ---------------------------------------------------------------------------
// insights.js: rules that scan the data and produce sentences.
// Each rule returns { title, text }, or null if it has nothing to say.
// ---------------------------------------------------------------------------
import {
  data, FOCUS, ALL_SECTORS,
  getSeries, sum, avgYears, growth, kosovoSeries, fmt, pct,
} from "./data.js";

const BEFORE = ["2019", "2020"];
const AFTER = ["2022", "2023"];

// Helper: the item with the highest score (items with a null score are skipped)
function maxBy(items, score) {
  return items
    .map(item => ({ item, value: score(item) }))
    .filter(x => x.value !== null)
    .reduce((best, x) => (best === null || x.value > best.value ? x : best), null);
}

// Rule 1: is the capital growing faster or slower than Kosovo as a whole?
function capitalVsCountry() {
  const city = getSeries(FOCUS, ALL_SECTORS);
  const kosovo = kosovoSeries(ALL_SECTORS);
  const cityGrowth = growth(city);
  const kosovoGrowth = growth(kosovo);

  const shareBefore = avgYears(city, BEFORE) / avgYears(kosovo, BEFORE) * 100;
  const shareAfter = avgYears(city, AFTER) / avgYears(kosovo, AFTER) * 100;

  const faster = cityGrowth > kosovoGrowth;
  return {
    title: faster ? "The capital is pulling ahead" : "Growth is spreading beyond the capital",
    text: `New registrations in ${FOCUS} grew ${pct(cityGrowth)} (2022–23 vs 2019–20), ` +
          `${faster ? "faster" : "slower"} than Kosovo overall (${pct(kosovoGrowth)}). ` +
          `Its share of Kosovo went from ${shareBefore.toFixed(1)}% to ${shareAfter.toFixed(1)}%.`,
  };
}

// Rule 2: fastest-growing municipality (only ones big enough to be meaningful)
function fastestMunicipality() {
  const MIN_PER_QUARTER = 25;   // ~200 registrations in 2019–20; avoids "+140%" from 43 → 103

  const best = maxBy(data.municipalities, m => {
    const series = getSeries(m, ALL_SECTORS);
    return avgYears(series, BEFORE) >= MIN_PER_QUARTER ? growth(series) : null;
  });
  if (!best) return null;

  const series = getSeries(best.item, ALL_SECTORS);
  return {
    title: "Fastest-growing municipality",
    text: `${best.item}: ${pct(best.value)}, from about ${fmt(avgYears(series, BEFORE))} ` +
          `to ${fmt(avgYears(series, AFTER))} new businesses per quarter ` +
          `(among municipalities with at least ${MIN_PER_QUARTER} per quarter).`,
  };
}

// Rule 3: the sector where Prishtinë has the biggest share of Kosovo
function whereCapitalDominates() {
  const MIN_KOSOVO_TOTAL = 300;

  const best = maxBy(data.sectors, s => {
    const kosovoTotal = sum(kosovoSeries(s.code));
    if (kosovoTotal < MIN_KOSOVO_TOTAL) return null;
    return sum(getSeries(FOCUS, s.code)) / kosovoTotal * 100;
  });
  if (!best) return null;

  return {
    title: `Where ${FOCUS} leads`,
    text: `${best.value.toFixed(0)}% of all new ${best.item.name} businesses in Kosovo ` +
          `are registered in ${FOCUS}, its highest share of any sector.`,
  };
}

// Rule 4: Prishtinë's biggest sector
function biggestSector() {
  const totals = data.sectors.map(s => ({ ...s, total: sum(getSeries(FOCUS, s.code)) }));
  const grandTotal = sum(totals.map(s => s.total));
  const top = maxBy(totals, s => s.total);

  return {
    title: `${FOCUS}'s biggest sector`,
    text: `${top.item.name}: ${fmt(top.value)} new businesses, ` +
          `${(top.value / grandTotal * 100).toFixed(0)}% of the city's total.`,
  };
}

// Rule 5: quarters that look unusual compared to the median
function unusualQuarters() {
  const THRESHOLD = 40;   // flag quarters more than 40% away from the median

  const series = kosovoSeries(ALL_SECTORS);
  const sorted = series.filter(n => n !== null).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];

  const flagged = data.quarters
    .map((q, i) => ({ q, diff: (series[i] - median) / median * 100 }))
    .filter(x => Math.abs(x.diff) > THRESHOLD);

  if (flagged.length === 0) return null;
  const list = flagged.map(x => `${x.q} (${pct(x.diff)})`).join(", ");
  return {
    title: "Unusual quarters",
    text: `Compared with a typical quarter, these stand out: ${list}. ` +
          `Treat them with caution: they may reflect how registrations were recorded, not real changes.`,
  };
}

const RULES = [capitalVsCountry, fastestMunicipality, whereCapitalDominates, biggestSector, unusualQuarters];

export function getInsights() {
  return RULES.map(rule => rule()).filter(insight => insight !== null);
}