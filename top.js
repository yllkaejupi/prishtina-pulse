const API_URL = "https://prishtina-pulse-api.onrender.com";

const yearSelect = document.querySelector("#top-year");
const list = document.querySelector("#top-list");
const status = document.querySelector("#top-status");

async function loadTop() {
  list.replaceChildren();              // empty the old list
  status.textContent = "Loading… the first request can take about a minute.";

  try {
    const response = await fetch(`${API_URL}/api/stats/top?year=${yearSelect.value}&limit=5`);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);

    body.results.forEach(({ municipality, registrations }) => {
      const item = document.createElement("li");
      item.textContent = `${municipality}: ${registrations.toLocaleString("en-US")}`;
      list.append(item);
    });
    status.textContent = "";
  } catch (err) {
    console.error("Top 5 failed to load:", err);
    status.textContent = "The ranking isn't available right now.";
  }
}

yearSelect.addEventListener("change", loadTop);
loadTop();