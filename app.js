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

  // Features
  $("#cat-btn").on("click", loadCat);
  $("#btc-btn").on("click", loadBitcoin);
  $("#weather-btn").on("click", loadWeather);
  $("#chart-btn").on("click", loadWeatherChart);
  $("#ev-btn").on("click", loadNearestStations);
  $("#plz-btn").on("click", searchStationsByPlz);
  $("#map-btn").on("click", () => showOnMap(WINT_LAT, WINT_LON, "Winterthur", 14));
  $("#place-btn").on("click", searchPlace);
  $("#horoscope-btn").on("click", showHoroscope);
  $("#panda-btn").on("click", loadFavoriteAnimal);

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

  // Sternzeichen in die Auswahlliste füllen
  fillSignSelect();

  // Highcharts im Weinrot-Look (nur wenn Highcharts geladen wurde)
  if (window.Highcharts) {
    Highcharts.setOptions({
      xAxis: { labels: { style: { color: "#7a6a6d" } }, lineColor: "#eadfd3", tickColor: "#eadfd3" },
      yAxis: { labels: { style: { color: "#7a6a6d" } }, title: { style: { color: "#7a6a6d" } }, gridLineColor: "rgba(61,12,23,0.07)" },
      legend: { itemStyle: { color: "#2b1d20" }, itemHoverStyle: { color: "#6d1a2a" } },
      tooltip: { backgroundColor: "#ffffff", borderColor: "#eadfd3", style: { color: "#2b1d20" } }
    });
  }
});


// ===================== Willkommen-Zeile =====================
function initWelcome() {
  updateClock();
  setInterval(updateClock, 1000);   // jede Sekunde aktualisieren
}

function updateClock() {
  const now = new Date();
  const date = now.toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long" });
  const time = now.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
  $("#welcome-clock").text(`${greetingByTime()} · ${date} · ${time}`);
}

function greetingByTime() {
  const hour = new Date().getHours();
  if (hour < 5) return "Gute Nacht";
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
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
    .fail(xhr => {
      showListError("#weather-output");
      console.error("Wetter heute fehlgeschlagen:", xhr.status, xhr.responseText);
    });
}


// ===================== c) Wetter-Diagramm mit Highcharts =====================
let weatherChart = null;

function loadWeatherChart() {
  if (weatherChart) {            // Altes Diagramm sauber entfernen
    weatherChart.destroy();
    weatherChart = null;
  }
  if (!window.Highcharts) {      // Falls Highcharts nicht geladen wurde
    $("#weather-chart").text("Highcharts konnte nicht geladen werden 😿");
    return;
  }
  $("#weather-chart").html(LOADING);

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
              `&hourly=temperature_2m,precipitation&forecast_days=5&timezone=Europe/Zurich`;

  $.getJSON(url)
    .done(data => {
      const h = data.hourly;
      if (!h || !h.time) {
        $("#weather-chart").text("Keine Wetterdaten erhalten 😿");
        return;
      }
      const labels = h.time.map(t => `${t.slice(8, 10)}.${t.slice(5, 7)}. ${t.slice(11, 16)}`);

      $("#weather-chart").removeClass("placeholder-box").addClass("chart-box").empty();

      try {
        weatherChart = Highcharts.chart("weather-chart", {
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
            { name: "Niederschlag", type: "column", yAxis: 1, data: h.precipitation, color: "rgba(184,147,90,0.55)", tooltip: { valueSuffix: " mm" } },
            { name: "Temperatur", type: "spline", data: h.temperature_2m, color: "#6d1a2a", lineWidth: 2.5, marker: { enabled: false }, tooltip: { valueSuffix: " °C" } }
          ]
        });
      } catch (error) {
        $("#weather-chart").addClass("placeholder-box").removeClass("chart-box").text("Diagramm konnte nicht gezeichnet werden 😿");
        console.error("Highcharts-Fehler:", error);
      }
    })
    .fail(xhr => {
      $("#weather-chart").text(`Fehler beim Laden 😿 (Status ${xhr.status})`);
      console.error("Wetterprognose fehlgeschlagen:", xhr.status, xhr.responseText);
    });
}


// ===================== d) E-Tankstellen =====================
let stationsPromise = null;   // Die Datei ist gross → nur einmal laden (auch bei Doppelklick)

function getStations() {
  if (!stationsPromise) {
    stationsPromise = loadStations().catch(error => {
      stationsPromise = null;   // Bei Fehler beim nächsten Klick nochmals versuchen
      throw error;
    });
  }
  return stationsPromise;
}

async function loadStations() {
  const data = await $.getJSON(EV_URL);
  const seen = new Set();
  const list = [];

  data.EVSEData.forEach(operator => {
    operator.EVSEDataRecord.forEach(rec => {
      const coords = rec.GeoCoordinates?.Google;   // Format: "47.49 8.72"
      if (!coords) return;

      const [lat, lon] = coords.trim().split(/[\s,]+/).map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;   // Ungültige Koordinaten überspringen

      const key = lat.toFixed(5) + "," + lon.toFixed(5);
      if (seen.has(key)) return;   // Mehrere Ladepunkte am gleichen Ort nur einmal zeigen
      seen.add(key);

      const addr = rec.Address || {};
      list.push({
        name: rec.ChargingStationNames?.[0]?.value || operator.OperatorName || "Ladestation",
        street: `${addr.Street ?? ""} ${addr.HouseNum ?? ""}`.trim(),
        plz: String(addr.PostalCode ?? "").trim(),
        city: addr.City ?? "",
        lat: lat,
        lon: lon
      });
    });
  });

  return list;
}

// 5 nächste zu Winterthur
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

// Suche nach PLZ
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

// Liste ins HTML schreiben (gleicher Ort im DOM für beide Suchen)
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
  // Karte nur beim ersten Mal erstellen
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

// Ort suchen (geo.admin.ch SearchServer)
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
      const label = attrs.label.replace(/<[^>]*>/g, "");   // HTML-Tags wie <b> entfernen
      showOnMap(attrs.lat, attrs.lon, label, 14);
    })
    .fail(() => alert("Fehler bei der Ortssuche 😿"));
}


// ===================== Horoskop =====================
const SIGNS = [
  { id: "widder",     name: "Widder",     symbol: "♈", dates: "21.03.–20.04.", element: "Feuer" },
  { id: "stier",      name: "Stier",      symbol: "♉", dates: "21.04.–20.05.", element: "Erde" },
  { id: "zwillinge",  name: "Zwillinge",  symbol: "♊", dates: "21.05.–21.06.", element: "Luft" },
  { id: "krebs",      name: "Krebs",      symbol: "♋", dates: "22.06.–22.07.", element: "Wasser" },
  { id: "loewe",      name: "Löwe",       symbol: "♌", dates: "23.07.–23.08.", element: "Feuer" },
  { id: "jungfrau",   name: "Jungfrau",   symbol: "♍", dates: "24.08.–23.09.", element: "Erde" },
  { id: "waage",      name: "Waage",      symbol: "♎", dates: "24.09.–23.10.", element: "Luft" },
  { id: "skorpion",   name: "Skorpion",   symbol: "♏", dates: "24.10.–22.11.", element: "Wasser" },
  { id: "schuetze",   name: "Schütze",    symbol: "♐", dates: "23.11.–21.12.", element: "Feuer" },
  { id: "steinbock",  name: "Steinbock",  symbol: "♑", dates: "22.12.–20.01.", element: "Erde" },
  { id: "wassermann", name: "Wassermann", symbol: "♒", dates: "21.01.–19.02.", element: "Luft" },
  { id: "fische",     name: "Fische",     symbol: "♓", dates: "20.02.–20.03.", element: "Wasser" }
];

const HORO_LOVE = [
  "Ein ehrliches Gespräch bringt dich heute jemandem näher.",
  "Kleine Gesten zählen heute mehr als grosse Worte.",
  "Jemand denkt öfter an dich, als du glaubst.",
  "Nimm dir Zeit für dich – das macht dich heute besonders anziehend.",
  "Ein alter Kontakt meldet sich vielleicht überraschend.",
  "Heute lohnt es sich, den ersten Schritt zu machen."
];

const HORO_WORK = [
  "Eine Aufgabe, die du vor dir herschiebst, geht heute leichter als gedacht.",
  "Deine Ideen kommen heute gut an – trau dich, sie zu teilen.",
  "Struktur ist heute deine Superkraft: Mach dir eine kurze To-do-Liste.",
  "Jemand im Team braucht deine Hilfe – das zahlt sich später aus.",
  "Konzentriere dich auf eine Sache statt auf zehn gleichzeitig.",
  "Ein kleiner Erfolg heute gibt dir Rückenwind für die ganze Woche."
];

const HORO_TIPS = [
  "Trink genug Wasser und mach eine kurze Pause an der frischen Luft.",
  "Hör auf dem Heimweg deine Lieblingsmusik.",
  "Schreib dir drei Dinge auf, für die du dankbar bist.",
  "Sag heute einmal bewusst Nein, wenn es zu viel wird.",
  "Probier etwas Neues aus – auch wenn es nur ein anderer Kaffee ist.",
  "Committe deinen Code früh und oft. 😉"
];

// Auswahlliste mit allen 12 Sternzeichen füllen
function fillSignSelect() {
  SIGNS.forEach(sign => {
    $("#sign-select").append(`<option value="${sign.id}">${sign.symbol} ${sign.name} (${sign.dates})</option>`);
  });
}

function showHoroscope() {
  const sign = SIGNS.find(s => s.id === $("#sign-select").val());

  if (!sign) {
    $("#horoscope-output").text("Bitte zuerst ein Sternzeichen wählen ✨");
    return;
  }

  // Gleiches Sternzeichen + gleicher Tag = immer gleiches Horoskop
  const today = new Date().toLocaleDateString("de-CH");
  const seed = hashText(sign.id + today);

  // Eigener Hash pro Kategorie → Texte unabhängig voneinander (216 statt 6 Kombinationen)
  const love = pickFrom(HORO_LOVE, hashText(sign.id + today + "love"));
  const work = pickFrom(HORO_WORK, hashText(sign.id + today + "work"));
  const tip = pickFrom(HORO_TIPS, hashText(sign.id + today + "tip"));
  const energy = (seed % 5) + 1;                        // 1 bis 5
  const lucky = (Math.floor(seed / 7) % 49) + 1;        // 1 bis 49
  const stars = "★".repeat(energy) + "☆".repeat(5 - energy);

  $("#horoscope-output").removeClass("placeholder-box").html(`
    <div class="w-100">
      <div class="d-flex align-items-center gap-3 mb-3">
        <div class="sign-symbol">${sign.symbol}</div>
        <div>
          <h3 class="h4 mb-0 chrome-text">${sign.name}</h3>
          <small class="text-body-secondary">${sign.dates} · Element ${sign.element} · ${today}</small>
        </div>
      </div>
      <div class="row g-3">
        <div class="col-md-6">
          <div class="horo-box"><div class="horo-label"><i class="bi bi-heart"></i> Liebe</div>${love}</div>
        </div>
        <div class="col-md-6">
          <div class="horo-box"><div class="horo-label"><i class="bi bi-briefcase"></i> Beruf & Schule</div>${work}</div>
        </div>
        <div class="col-6 col-md-3">
          <div class="horo-box"><div class="horo-label"><i class="bi bi-lightning-charge"></i> Energie</div><span class="stars">${stars}</span></div>
        </div>
        <div class="col-6 col-md-3">
          <div class="horo-box"><div class="horo-label"><i class="bi bi-dice-5"></i> Glückszahl</div><span class="lucky">${lucky}</span></div>
        </div>
        <div class="col-md-6">
          <div class="horo-box"><div class="horo-label"><i class="bi bi-lightbulb"></i> Tipp für dich</div>${tip}</div>
        </div>
      </div>
    </div>`);
}

// Macht aus einem Text eine Zahl (immer gleich für gleichen Text)
function hashText(text) {
  let hash = 0;
  for (const char of text) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  // Gut durchmischen, damit ähnliche Texte ganz andere Zahlen ergeben
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function pickFrom(list, seed) {
  return list[seed % list.length];
}


// ===================== Mein Lieblingstier =====================
const ANIMAL_API = "https://de.wikipedia.org/api/rest_v1/page/summary/Westlicher_Kleiner_Panda";
const ANIMAL_MORE_URL = "https://www.google.com/search?q=roter+panda&udm=2";

function loadFavoriteAnimal() {
  $("#panda-output").html(LOADING);

  $.getJSON(ANIMAL_API)
    .done(data => {
      const img = data.thumbnail?.source || data.originalimage?.source;
      $("#panda-output").removeClass("placeholder-box").html(`
        <div class="w-100">
          ${img ? `<img src="${img}" alt="Roter Panda" class="img-fluid mb-3">` : ""}
          <h4 class="h6 fw-semibold">Roter Panda</h4>
          <p>${escapeHtml(data.extract)}</p>
          <a href="${ANIMAL_MORE_URL}" target="_blank" rel="noopener" class="btn btn-outline-primary btn-sm">
            Mehr Bilder <i class="bi bi-box-arrow-up-right"></i>
          </a>
        </div>`);
    })
    .fail(() => $("#panda-output").text("Fehler beim Laden 😿"));
}


// ===================== Hilfsfunktionen =====================
function listRow(label, value) {
  return `<li class="list-group-item d-flex justify-content-between">${label} <span class="fw-bold">${value}</span></li>`;
}

function showListError(selector) {
  $(selector).html(`<li class="list-group-item">Fehler beim Laden 😿</li>`);
}

function formatCurrency(value, currency) {
  return value.toLocaleString("de-CH", { style: "currency", currency: currency });
}

// Distanz zwischen zwei Koordinaten in Metern (Haversine-Formel)
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = deg => deg * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function formatDistance(meters) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

// Sonderzeichen sicher ins HTML schreiben (auch in Attribute wie data-name="...")
function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


