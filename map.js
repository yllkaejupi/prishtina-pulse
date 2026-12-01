// ---------------------------------------------------------------------------
// map.js: municipality map coloured by growth, drawn with D3
// ---------------------------------------------------------------------------
import { data, FOCUS, getSeries, avgYears, growth, fmt, pct } from "./data.js";

if (typeof d3 === "undefined") {
  throw new Error("D3 didn't load. Check the <script> tag for d3 in index.html and your internet connection.");
}

const geoResponse = await fetch("municipalities.json");
if (!geoResponse.ok) {
  throw new Error(`municipalities.json not found (HTTP ${geoResponse.status}). Is it in the same folder as index.html?`);
}
const geo = await geoResponse.json();

const WIDTH = 600;
const HEIGHT = 680;
const BEFORE = ["2019", "2020"];
const AFTER = ["2022", "2023"];
const MIN_PER_QUARTER = 3;   // below this, a growth % is mostly noise, so we grey it out
const NO_DATA_COLOR = "#d9dce3";

// Diverging scale: -50% → red, 0 → yellow, +50% → green.
// clamp(true) makes anything beyond ±50% use the end colours.
const color = d3.scaleDiverging([-50, 0, 50], d3.interpolateRdYlGn).clamp(true);

export function createMap({ onSelect }) {
  // --- Projection: turns longitude/latitude into x/y pixels -------------------
  // fitSize scales and centres the projection so Kosovo fills the box
  const projection = d3.geoMercator().fitSize([WIDTH, HEIGHT], geo);
  const path = d3.geoPath(projection);   // turns a GeoJSON feature into an SVG path string

  const svg = d3.select("#map")
    .append("svg")
    .attr("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);   // viewBox = scales with its container

  // --- One <path> per municipality (D3's data join) ---------------------------
  const shapes = svg.selectAll("path")
    .data(geo.features)
    .join("path")
    .attr("d", path)
    .attr("class", "municipality")
    .attr("fill", NO_DATA_COLOR)
    .classed("focus", d => d.properties.name === FOCUS);

  // --- Tooltip ----------------------------------------------------------------
  const wrapper = document.querySelector("#map-wrapper");
  const tooltip = document.querySelector("#map-tooltip");
  let stats = new Map();   // filled in by update()

  shapes
    .on("mousemove", (event, d) => {
      const name = d.properties.name;
      const s = stats.get(name);

      tooltip.querySelector(".tt-name").textContent = name;
      tooltip.querySelector(".tt-growth").textContent =
        s.growth === null ? "Too few registrations to compare" : `${pct(s.growth)} growth`;
      tooltip.querySelector(".tt-detail").textContent = s.before === null || s.after === null
        ? ""
        : `~${fmt(s.before)} → ~${fmt(s.after)} new businesses per quarter`;

      // d3.pointer gives the mouse position relative to the wrapper element
      const [x, y] = d3.pointer(event, wrapper);
      tooltip.style.left = `${x + 14}px`;
      tooltip.style.top = `${y + 14}px`;
      tooltip.hidden = false;
    })
    .on("mouseleave", () => {
      tooltip.hidden = true;
    })
    .on("click", (event, d) => {
      // Prishtinë is always shown, so clicking it doesn't change the comparison
      if (d.properties.name !== FOCUS) onSelect(d.properties.name);
    });

  // --- Recolour when the sector or selection changes ---------------------------
  function update(sector, selected) {
    stats = new Map(data.municipalities.map(m => {
      const series = getSeries(m, sector);
      const before = avgYears(series, BEFORE);
      const after = avgYears(series, AFTER);
      const enough = before !== null && before >= MIN_PER_QUARTER;
      return [m, { before, after, growth: enough ? growth(series) : null }];
    }));

    shapes
      .classed("selected", d => d.properties.name === selected)
      .transition()
      .duration(400)
      .attr("fill", d => {
        const g = stats.get(d.properties.name).growth;
        return g === null ? NO_DATA_COLOR : color(g);
      });

    // SVG has no z-index: later elements are drawn on top. raise() moves the
    // outlined shapes to the end so their borders aren't covered by neighbours.
    shapes.filter(".focus").raise();
    shapes.filter(".selected").raise();
  }

  // --- Legend: a CSS gradient built from the same colour scale ----------------
  const stops = [-50, -25, 0, 25, 50].map(v => color(v)).join(", ");
  document.querySelector("#legend-bar").style.background = `linear-gradient(to right, ${stops})`;
  document.querySelector("#legend-nodata").style.background = NO_DATA_COLOR;

  return { update };
}