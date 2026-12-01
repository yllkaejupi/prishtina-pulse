// ---------------------------------------------------------------------------
// main.js: builds the page (dropdowns, cards, chart, insights)
// ---------------------------------------------------------------------------
import {
  data, FOCUS, ALL_SECTORS,
  getSeries, sum, growth, kosovoSeries, sectorName, fmt, pct,
} from "./data.js";
import { getInsights } from "./insights.js";
// map.js is imported further down with a dynamic import(), so if the map
// fails to load, the rest of the dashboard still works.

// ---------------------------------------------------------------------------
// 1. Fill the dropdowns
// ---------------------------------------------------------------------------
const municipalitySelect = document.querySelector("#municipality-select");
const sectorSelect = document.querySelector("#sector-select");

function addOption(select, value, label) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  select.append(option);
}

data.municipalities
  .filter(m => m !== FOCUS)
  .forEach(m => addOption(municipalitySelect, m, m));
municipalitySelect.value = "Prizren";

addOption(sectorSelect, ALL_SECTORS, "All sectors");
data.sectors.forEach(s => addOption(sectorSelect, s.code, s.name));

// ---------------------------------------------------------------------------
// 2. Create the chart (once)
// ---------------------------------------------------------------------------
const chart = new Chart(document.querySelector("#trend-chart"), {
  type: "line",
  data: {
    labels: data.quarters,
    datasets: [
      { label: FOCUS, data: [], borderColor: "#2563eb", backgroundColor: "#2563eb" },
      { label: "", data: [], borderColor: "#f97316", backgroundColor: "#f97316" },
    ],
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    spanGaps: false,
    interaction: { mode: "index", intersect: false },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: "New registrations" } },
    },
  },
});

// ---------------------------------------------------------------------------
// 3. Summary cards
// ---------------------------------------------------------------------------
function setStat(id, text, trend = null) {
  const el = document.querySelector(id);
  el.textContent = text;
  el.classList.remove("up", "down");
  if (trend) el.classList.add(trend);
}

function updateStats(other, sector) {
  const focusSeries = getSeries(FOCUS, sector);
  const focusTotal = sum(focusSeries);

  setStat("#stat-total", fmt(focusTotal));

  const kosovo = sum(kosovoSeries(sector));
  setStat("#stat-share", kosovo === 0 ? "–" : `${(focusTotal / kosovo * 100).toFixed(1)}%`);

  const otherTotal = sum(getSeries(other, sector));
  document.querySelector("#stat-compare-label").textContent = `Compared with ${other}`;
  setStat("#stat-compare", otherTotal === 0 ? "–" : `${(focusTotal / otherTotal).toFixed(1)}×`);

  const g = growth(focusSeries);
  if (g === null) {
    setStat("#stat-growth", "–");
  } else {
    setStat("#stat-growth", pct(g), g >= 0 ? "up" : "down");
  }
}

// ---------------------------------------------------------------------------
// 4. Chart update
// ---------------------------------------------------------------------------
function updateChart(other, sector) {
  chart.data.datasets[0].data = getSeries(FOCUS, sector);
  chart.data.datasets[1].data = getSeries(other, sector);
  chart.data.datasets[1].label = other;
  chart.update();

  document.querySelector("#chart-title").textContent =
    `New registrations per quarter: ${FOCUS} vs ${other} (${sectorName(sector)})`;

  // Explain the gap in 2023 when a single sector is shown
  document.querySelector("#sector-warning").hidden = sector === ALL_SECTORS;
}

// ---------------------------------------------------------------------------
// 5. Insights (rendered once, they don't depend on the dropdowns)
// ---------------------------------------------------------------------------
function renderInsights() {
  const list = document.querySelector("#insights-list");

  getInsights().forEach(({ title, text }) => {
    const item = document.createElement("li");
    item.className = "insight";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const body = document.createElement("p");
    body.textContent = text;

    item.append(heading, body);
    list.append(item);
  });
}

// ---------------------------------------------------------------------------
// 6. Wire everything up
// ---------------------------------------------------------------------------
// Clicking a municipality on the map = choosing it in the dropdown
let map = null;
try {
  const { createMap } = await import("./map.js");
  map = createMap({
    onSelect: name => {
      municipalitySelect.value = name;
      updateDashboard();
    },
  });
} catch (err) {
  console.error("Map failed to load:", err);
  const box = document.querySelector("#map");
  box.className = "load-error";
  box.textContent = `The map couldn't load: ${err.message}`;
}

function updateDashboard() {
  const other = municipalitySelect.value;
  const sector = sectorSelect.value;
  updateStats(other, sector);
  updateChart(other, sector);
  map?.update(sector, other);   // ?. = only call it if the map loaded
  document.querySelector("#map-title").textContent =
    `Growth by municipality (${sectorName(sector)})`;
}

municipalitySelect.addEventListener("change", updateDashboard);
sectorSelect.addEventListener("change", updateDashboard);

updateDashboard();
renderInsights();

window.dashboardReady = true;   // tells the check in index.html that everything loaded