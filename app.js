// ===================== Konstanten =====================
const LAT = 47.3769;        // Zürich
const LON = 8.5417;
const WINT_LAT = 47.4988;   // Winterthur
const WINT_LON = 8.7237;

const EV_URL = "https://data.geo.admin.ch/ch.bfe.ladestellen-elektromobilitaet/data/ch.bfe.ladestellen-elektromobilitaet.json";

const LOADING = `<div class="spinner-border spinner-border-sm me-2" role="status"></div>Lädt...`;


// ===================== Start: Buttons verbinden =====================
$(function () {
  // Willkommen-Seite (zuerst, damit sie sicher funktioniert)
  initWelcome();
  $("#name-input").on("input", updateGreeting);
  $("#name-input").on("keydown", e => { if (e.key === "Enter") enterDashboard(); });
  $("#enter-btn").on("click", enterDashboard);
  $("#home-btn").on("click", backToWelcome);

  // Features
  $("#cat-btn").on("click", loadCat);
  $("#btc-btn").on("click", loadBitcoin);
  $("#weather-btn").on("click", loadWeather);
  $("#chart-btn").on("click", loadWeatherChart);
  $("#ev-btn").on("click", loadNearestStations);
  $("#plz-btn").on("click", searchStationsByPlz);
  $("#map-btn").on("click", () => showOnMap(WINT_LAT, WINT_LON, "Winterthur", 14));
  $("#place-btn").on("click", searchPlace);

  // Enter-Taste in den Eingabefeldern
  $("#plz-input").on("keydown", e => { if (e.key === "Enter") searchStationsByPlz(); });
  $("#place-input").on("keydown", e => { if (e.key === "Enter") searchPlace(); });

  // Advanced: Klick auf Tankstelle → Karte zentrieren
  $("#ev-output").on("click", "li[data-lat]", function () {
    const lat = Number($(this).attr("data-lat"));
    const lon = Number($(this).attr("data-lon"));
    const name = $(this).attr("data-name");
    showOnMap(lat, lon, name, 17);
    document.getElementById("map-output").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // Horoskop
  fillSignSelect();
  $("#horoscope-btn").on("click", showHoroscope);

  // Highcharts im Chrome-Look (nur wenn Highcharts geladen wurde)
  if (window.Highcharts) {
    Highcharts.setOptions({
      xAxis: { labels: { style: { color: "#aeb6c0" } }, lineColor: "#3a4049", tickColor: "#3a4049" },
      yAxis: { labels: { style: { color: "#aeb6c0" } }, title: { style: { color: "#aeb6c0" } }, gridLineColor: "rgba(255,255,255,0.08)" },
      legend: { itemStyle: { color: "#d7dce2" }, itemHoverStyle: { color: "#ffffff" } },
      tooltip: { backgroundColor: "#1b1f24", style: { color: "#e9edf2" } }
    });
  }
});


// ===================== Willkommen-Seite =====================
function initWelcome() {
  $("#name-input").val(loadName());
  updateGreeting();
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  const date = now.toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long" });
  const time = now.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
  $("#welcome-clock").text(`${date} · ${time}`);
}

function greetingByTime() {
  const hour = new Date().getHours();
  if (hour < 5) return "Gute Nacht";
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

function updateGreeting() {
  const name = $("#name-input").val().trim();
  $("#welcome-greeting").text(name ? `${greetingByTime()}, ${name}` : greetingByTime());
}

function enterDashboard() {
  const name = $("#name-input").val().trim();
  saveName(name);
  $("#dashboard-title").text(name ? `Hallo ${name} 👋` : "Mein API Dashboard");

  $("#welcome").fadeOut(400, () => {
    $("#dashboard").removeClass("d-none").hide().fadeIn(400);
    window.scrollTo(0, 0);
  });
}

function backToWelcome() {
  $("#dashboard").fadeOut(400, () => {
    updateGreeting();
    $("#welcome").fadeIn(400);
    window.scrollTo(0, 0);
  });
}

function saveName(name) {
  try { localStorage.setItem("dashboardName", name); } catch (e) { /* Speichern nicht möglich */ }
}

function loadName() {
  try { return localStorage.getItem("dashboardName") || ""; } catch (e) { return ""; }
}


// ===================== a) Katzenbild =====================
function loadCat() {
  $("#cat-output").html(LOADING);

  $.getJSON("https://api.thecatapi.com/v1/images/search")
    .done(data => {
      $("#cat-output").html(`<img src="${data[0].url}" alt="Zufällige Katze" class="img-fluid">`);
    })
    .fail(() => $("#cat-output").text("Fehler beim Laden 😿"));
}


// ===================== b) Bitcoin =====================
function loadBitcoin() {
  $("#btc-output").html(`<li class="list-group-item">${LOADING}</li>`);

  $.getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,chf")
    .done(data => {
      $("#btc-output").html(
        listRow("USD", formatCurrency(data.bitcoin.usd, "USD")) +
        listRow("CHF", formatCurrency(data.bitcoin.chf, "CHF"))
      );
    })
    .fail(() => showListError("#btc-output"));
}


// ===================== c) Wetter heute =====================
function loadWeather() {
  $("#weather-output").html(`<li class="list-group-item">${LOADING}</li>`);

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
              `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=1&timezone=Europe/Zurich`;

  $.getJSON(url)
    .done(data => {
      const d = data.daily;
      $("#weather-output").html(
        listRow("Max. Temperatur", `${d.temperature_2m_max[0]} °C`) +
        listRow("Min. Temperatur", `${d.temperature_2m_min[0]} °C`) +
        listRow("Niederschlag", `${d.precipitation_sum[0]} mm`)
      );
    })
    .fail(() => showListError("#weather-output"));
}


// ===================== c) Wetter-Diagramm mit Highcharts =====================
function loadWeatherChart() {
  $("#weather-chart").html(LOADING);

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
              `&hourly=temperature_2m,precipitation&forecast_days=5&timezone=Europe/Zurich`;

  $.getJSON(url)
    .done(data => {
      const h = data.hourly;
      const labels = h.time.map(t => `${t.slice(8, 10)}.${t.slice(5, 7)}. ${t.slice(11, 16)}`);

      $("#weather-chart").removeClass("placeholder-box").addClass("chart-box").empty();

      Highcharts.chart("weather-chart", {
        chart: { backgroundColor: "transparent", style: { fontFamily: "Inter, sans-serif" } },
        title: { text: null },
        credits: { enabled: false },
        xAxis: { categories: labels, tickInterval: 12 },
        yAxis: [
          { title: { text: "Temperatur (°C)" }, labels: { format: "{value}°" } },
          { title: { text: "Niederschlag (mm)" }, opposite: true, min: 0 }
        ],
        tooltip: { shared: true },
        series: [
          { name: "Niederschlag", type: "column", yAxis: 1, data: h.precipitation, color: "#6b7785", tooltip: { valueSuffix: " mm" } },
          { name: "Temperatur", type: "spline", data: h.temperature_2m, color: "#e9edf2", marker: { enabled: false }, tooltip: { valueSuffix: " °C" } }
        ]
      });
    })
    .fail(() => $("#weather-chart").text("Fehler beim Laden 😿"));
}


// ===================== d) E-Tankstellen =====================
let stationsCache = null;

async function getStations() {
  if (stationsCache) return stationsCache;

  const data = await $.getJSON(EV_URL);
  const seen = new Set();
  const list = [];

  data.EVSEData.forEach(operator => {
    operator.EVSEDataRecord.forEach(rec => {
      const coords = rec.GeoCoordinates?.Google;
      if (!coords) return;

      const [lat, lon] = coords.split(/[\s,]+/).map(Number);
      const key = lat.toFixed(5) + "," + lon.toFixed(5);
      if (seen.has(key)) return;
      seen.add(key);

      const addr = rec.Address || {};
      list.push({
        name: rec.ChargingStationNames?.[0]?.value || operator.OperatorName || "Ladestation",
        street: `${addr.Street ?? ""} ${addr.HouseNum ?? ""}`.trim(),
        plz: String(addr.PostalCode ?? ""),
        city: addr.City ?? "",
        lat: lat,
        lon: lon
      });
    });
  });

  stationsCache = list;
  return list;
}

async function loadNearestStations() {
  $("#ev-output").html(`<li class="list-group-item">${LOADING} (grosse Datei, beim ersten Mal etwas Geduld)</li>`);
  try {
    const stations = await getStations();
    const nearest = stations
      .map(s => ({ ...s, distance: getDistance(WINT_LAT, WINT_LON, s.lat, s.lon) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5);
    renderStations(nearest);
  } catch (error) {
    showListError("#ev-output");
    console.error(error);
  }
}

async function searchStationsByPlz() {
  const plz = $("#plz-input").val().trim();

  if (!/^\d{4}$/.test(plz)) {
    $("#ev-output").html(`<li class="list-group-item">Bitte eine 4-stellige PLZ eingeben</li>`);
    return;
  }

  $("#ev-output").html(`<li class="list-group-item">${LOADING}</li>`);
  try {
    const stations = await getStations();
    const results = stations.filter(s => s.plz === plz).slice(0, 10);

    if (results.length === 0) {
      $("#ev-output").html(`<li class="list-group-item">Keine Ladestationen in ${plz} gefunden</li>`);
      return;
    }
    renderStations(results);
  } catch (error) {
    showListError("#ev-output");
    console.error(error);
  }
}

function renderStations(stations) {
  const html = stations.map(s => `
    <li class="list-group-item list-group-item-action d-flex justify-content-between align-items-start"
        data-lat="${s.lat}" data-lon="${s.lon}" data-name="${escapeHtml(s.name)}">
      <div class="ms-2 me-auto">
        <div class="fw-semibold">${escapeHtml(s.name)}</div>
        <small class="text-body-secondary">${escapeHtml(s.street)}, ${escapeHtml(s.plz)} ${escapeHtml(s.city)}</small>
      </div>
      ${s.distance !== undefined ? `<span class="badge rounded-pill text-bg-light">${formatDistance(s.distance)}</span>` : ""}
    </li>`).join("");

  $("#ev-output").html(html);
}


// ===================== e) Karte mit Leaflet =====================
let map = null;
let marker = null;

function showOnMap(lat, lon, label, zoom) {
  if (!map) {
    $("#map-output").removeClass("placeholder-box").addClass("leaflet-map").empty();
    map = L.map("map-output");
    L.tileLayer("https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.swisstopo.admin.ch/">swisstopo</a>'
    }).addTo(map);
  }

  map.setView([lat, lon], zoom);

  if (marker) marker.remove();
  marker = L.marker([lat, lon]).addTo(map).bindPopup(escapeHtml(label)).openPopup();
}

function searchPlace() {
  const query = $("#place-input").val().trim();
  if (!query) return;

  $.getJSON("https://api3.geo.admin.ch/rest/services/api/SearchServer", {
    searchText: query,
    type: "locations",
    limit: 1,
    sr: 4326
  })
    .done(data => {
      if (data.results.length === 0) {
        alert("Ort nicht gefunden");
        return;
      }
      const attrs = data.results[0].attrs;
      const label = attrs.label.replace(/<[^>]*>/g, "");
      showOnMap(attrs.lat, attrs.lon, label, 14);
    })
    .fail(() => alert("Fehler bei der Ortssuche 😿"));
}


// ===================== Horoskop =====================
const SIGNS = [
  { id: "widder",     name: "Widder",     symbol: "♈", dates: "21.03.–20.04.", element: "Feuer" },