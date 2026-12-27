/* Okayama & Naoshima trip map: day plan, route, sights, and stays from Jalan, Rakuten Travel and Trip.com (pins, clusters, hover card, side panel, filters).
   Data: window.STAYS (stays.js, built by work/pipeline/build_data.py), window.PLAN / ROUTES / PLACES / HUBS (trip.js). */
(() => {
  const DATA = window.STAYS || [];
  const STATIONS = window.HUBS || [];
  const IMG_BASE = window.IMG_BASE || "";
  // Naoshima stays found on Google Hotels and Trip.com (naoshima.js). Ones also on Jalan are attached to the Jalan stay as r.ext,
  // except when Jalan is full on every night: then the other-sites pin replaces the Jalan pin (r.byNao), since it may have rooms.
  const NAO = window.NAO || [];
  for (const n of NAO) { const r = n.jalan && DATA.find((x) => x.id === n.jalan && x.lat != null); if (r) { if (r.full) r.byNao = n; else r.ext = n; } }
  const NAO_PINS = NAO.filter((n) => n.lat != null && !DATA.some((x) => x.ext === n));
  const byId = (id) => DATA.find((x) => x.id === id) || NAO.find((x) => x.id === id);
  // p.avg: [27+28 two-night average, Sun 27, Mon 28, Tue 29] (null when not available).
  const NIGHTS = ["Sun 27", "Mon 28", "Tue 29"];
  const DAYS = [27, 28, 29];
  // "any" includes the 2-night price: Rakuten Travel and Trip.com were checked for 27-29 only (no single nights).
  const RANGE_IDX = { full: [0], any: [0, 1, 2, 3], 0: [1], 1: [2], 2: [3] };
  const TYPES = { hotel: "Hotel", ryokan: "Ryokan", guesthouse: "Guesthouse", hostel: "Hostel", apartment: "Apartment", machiya: "Machiya" };
  const BANDS = [[10000, "var(--p1)", "≤ ¥10k"], [18000, "var(--p2)", "¥10-18k"], [30000, "var(--p3)", "¥18-30k"], [Infinity, "var(--p4)", "> ¥30k"]];
  const SCORES = [["room", "Room"], ["bath", "Bath"], ["breakfast", "Breakfast"], ["dinner", "Dinner"], ["service", "Service"], ["clean", "Clean"]];
  const BUDGET_MAX = 100000, DIST_MAX = 3000;
  const AREAS = ["Okayama", "Kurashiki", "Uno port", "Naoshima"];
  const BREAKFAST_MEALS = new Set(["Breakfast only", "Breakfast & dinner"]);
  const TOUCH = window.matchMedia("(hover: none)").matches;
  const DEFAULTS = { budget: BUDGET_MAX, rating: 3, range: "any", dist: DIST_MAX, breakfast: false, privBath: false, pubBath: false,
    cities: AREAS, types: Object.keys(TYPES), area: "", q: "", colorBy: "type" };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const yen = (v) => (v == null ? "—" : "¥" + Math.round(v).toLocaleString("en-US"));
  const yenK = (v) => "¥" + Math.round(v / 1000) + "k";
  // Jalan serves the same photo at several widths: pictL 300px, pict2L 600px, pict4L 1200px.
  const SIZE_RE = /^pict\d?[LMS]\//;
  const photo = (u, size = "pictL") => (/^https?:/.test(u) ? u : IMG_BASE + u.replace(SIZE_RE, size + "/"));
  const photoKey = (u) => u.replace(SIZE_RE, "");
  const thumb = (r, u, size) => `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(photo(u, size))}" alt="" data-rid="${esc(r.id)}" data-ph="${esc(photoKey(u))}">`;
  const eur = (v) => (v == null ? "—" : "€" + Math.round(v).toLocaleString("en-US"));
  const jalanUrl = (r) => `https://www.jalan.net/yad${r.id}/`;
  // Stays added from Rakuten Travel / Trip.com (20 Dec) have no Jalan page: r.src is "rk" or "tr", r.rkUrl their Rakuten page.
  const OTA_LABEL = { rk: "Rakuten Travel", tr: "Trip.com" };
  const calUrl = (r, p) => `https://www.jalan.net/uw/uwp3200/uww3201init.do?yadNo=${r.id}&planCd=${p.planCd}&roomTypeCd=${p.roomCd}` +
    "&calYear=2026&calMonth=12&dateUndecided=1&roomCount=1&adultNum=2#price_cal";
  const bookUrl = (r, p, day, nights) => `https://www.jalan.net/uw/uwp3200/uww3201init.do?yadNo=${r.id}&planCd=${p.planCd}&roomTypeCd=${p.roomCd}` +
    `&stayYear=2026&stayMonth=12&stayDay=${day}&stayCount=${nights}&roomCount=1&adultNum=2&roomCrack=200000&dateUndecided=0`;
  // Walking time from straight-line distance: streets add ~30%, 80 m per minute.
  const walkMin = (m) => Math.max(1, Math.round((m * 1.3) / 80));
  const stnText = (r) => (r.stn ? `${r.stnM.toLocaleString("en-US")} m to ${r.stn} (≈ ${walkMin(r.stnM)} min walk)` : "");

  for (const r of DATA) for (const p of r.plans || []) {
    const pr = p.prices || [null, null, null];
    // "two": Jalan's own price for the 2-night stay 27-29 Dec (false: this plan cannot be booked for both nights).
    const both = "two" in p ? (p.two ? p.two / 2 : null) : pr[0] != null && pr[1] != null ? (pr[0] + pr[1]) / 2 : null;
    p.avg = [both != null ? Math.round(both) : null, pr[0], pr[1], pr[2]];
  }

  const state = { ...DEFAULTS, cities: new Set(DEFAULTS.cities), types: new Set(DEFAULTS.types) };
  const budget = () => (state.budget >= BUDGET_MAX ? Infinity : state.budget);
  const rangeIdx = () => RANGE_IDX[state.range];

  // Cheapest in-budget price for one plan over the selected nights (budget Infinity: at any price).
  function planPrice(p, idx = rangeIdx(), b = budget()) {
    let best = null;
    for (const i of idx) { const a = p.avg[i]; if (a != null && a <= b && (best == null || a < best)) best = a; }
    return best;
  }
  const planOk = (p) => (!state.breakfast || BREAKFAST_MEALS.has(p.meals)) && (!state.privBath || p.bathroom !== "shared");
  function qualifyingPlans(r, b = budget()) {
    return (r.plans || []).filter(planOk).map((p) => ({ p, price: planPrice(p, rangeIdx(), b) }))
      .filter((x) => x.price != null).sort((a, b2) => a.price - b2.price);
  }
  function cheapestFor(r, i, b = budget()) {
    let best = null;
    for (const p of r.plans || []) {
      if (!planOk(p)) continue;
      const a = p.avg[i];
      if (a != null && a <= b && (best == null || a < best)) best = a;
    }
    return best;
  }
  // Nights (0-2) with a matching plan within budget. A room for the 2-night stay 27-29 counts for nights 27 and 28.
  const nightsAvail = (r, b = budget()) => { const two = cheapestFor(r, 0, b) != null; return [0, 1, 2].filter((i) => cheapestFor(r, i + 1, b) != null || (two && i < 2)); };
  function passes(r) {
    if (!state.cities.has(r.city)) return false;
    if (!state.types.has(r.type)) return false;
    if (state.area && r.area !== state.area) return false;
    if (state.rating > 3 && (r.rating || 0) < state.rating - 1e-9) return false; // "any" keeps unrated stays
    if (state.dist < DIST_MAX && !(r.stnM <= state.dist)) return false;
    if (state.pubBath && !r.pub) return false;
    if (state.q) {
      const hay = `${r.name} ${r.nameJp} ${r.area} ${r.areaJp} ${r.stn} ${r.loc}`.toLowerCase();
      if (!hay.includes(state.q.toLowerCase())) return false;
    }
    return true;
  }
  const typeColor = (t) => `var(--${TYPES[t] ? t : "hotel"})`;
  const pinColor = (r, price) => (state.colorBy === "price" ? BANDS.find(([max]) => price <= max)[1] : typeColor(r.type));

  // Map
  const map = (window.stayMap = L.map("map", { zoomControl: false, maxZoom: 19 }).setView([34.56, 133.88], 10));
  L.control.zoom({ position: "bottomright" }).addTo(map);
  map.createPane("stations").style.zIndex = 620;
  map.createPane("trip").style.zIndex = 610;
  map.createPane("routes").style.zIndex = 390;
  // Base maps. Default: the English vector map. Also OpenTopoMap (raster, local-language labels). "Topo": GSI's English topographic tiles (Japan, zoom 5-11), handing over to the
  // OpenFreeMap vector map (MapLibre GL, labels switched to English) outside that zoom range.
  // tile.openstreetmap.org refuses requests without a Referer (what a file:// page sends), so from disk the
  // raster fallback for the vector map is the OSM France-hosted Humanitarian (HOT) style.
  const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  const OFM_STYLE = "https://tiles.openfreemap.org/styles/liberty";
  const EN_NAME = ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ["get", "name"]];
  const GSI_MIN = 5, GSI_MAX = 11;
  const gsi = L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/english/{z}/{x}/{y}.png", {
    minNativeZoom: GSI_MIN, maxNativeZoom: GSI_MAX, maxZoom: 19, bounds: [[20, 122], [46.5, 154]],
    attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">GSI Tiles (地理院タイル)</a>' });
  const rasters = {
    otm: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { subdomains: "abc", maxNativeZoom: 17, maxZoom: 19,
      attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, ' +
        '<a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> ' +
        '(<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)' }),
    osm: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: OSM_ATTR }),
    hot: L.tileLayer("https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", { maxZoom: 19, subdomains: "abc",
      attribution: `${OSM_ATTR}, tiles style by <a href="https://www.hotosm.org/">HOT</a> hosted by <a href="https://openstreetmap.fr/">OSM France</a>` }),
  };
  const fallbackRaster = rasters[location.protocol === "file:" ? "hot" : "osm"];
  const BASES = [["otm", "OpenTopoMap"], ["topo", "Topo (GSI English)"], ["vector", "English (vector)"], ["osm", "OpenStreetMap"],
    ["hot", "OpenStreetMap HOT"], ["gsi", `GSI English (z${GSI_MIN}-${GSI_MAX} only)`]];
  const DEFAULT_BASE = "vector";
  // The layer switcher only holds empty marker layers; syncBase() decides which real layer is shown.
  const baseTokens = Object.fromEntries(BASES.map(([k]) => [k, Object.assign(L.layerGroup(), { baseKey: k })]));
  const stations = L.layerGroup().addTo(map);
  const trip = L.layerGroup().addTo(map);
  // Shopping (shops.js, checked 23 Dec): Kapital's stores and shops selling used Kapital (Vector group, other brand resale),
  // other second-hand and vintage shops, and the Kojima Jeans Street denim district.
  const kapLayer = L.layerGroup().addTo(map);
  const shopLayer = L.layerGroup().addTo(map);
  const denimLayer = L.layerGroup().addTo(map);
  // Stays by Uno port (uno.js, checked 23 Dec) for Tue 29 and Mon 28 -> Wed 30. While it is on, it replaces the older Uno port stay pins.
  const UNO = window.UNO || [];
  const unoLayer = L.layerGroup();
  if (UNO.length) unoLayer.addTo(map);
  // Hot-spring stays (onsen.js, Jalan, checked 24 Dec) within 4 km of Okayama and Kojima stations, Sun 27 -> Wed 30 Dec.
  // While it is on, it replaces the older pins of the same stays.
  const ONSEN = window.ONSEN || { centres: [], stays: [] };
  const onsenLayer = L.layerGroup();
  if (ONSEN.stays.length) onsenLayer.addTo(map);
  const ONSEN_IDS = new Set(ONSEN.stays.map((x) => x.id));
  const naoLayer = L.markerClusterGroup({ maxClusterRadius: 34, showCoverageOnHover: false, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 16,
    iconCreateFunction: (c) => L.divIcon({ className: "cl-wrap", iconSize: [36, 36],
      html: ((f) => `<div class="cl nao-cl${f ? "" : " none"}"><b>${c.getChildCount()}</b><span>${f ? f + " free" : "full"}</span></div>`)(c.getAllChildMarkers().filter((m) => naoAvail(m.nao) === "yes").length) }) }).addTo(map);
  L.control.layers(Object.fromEntries(BASES.map(([k, label]) => [label, baseTokens[k]])),
    { '<span class="lg-trip"></span>Route &amp; sights': trip, '<span class="lg-stn"></span>Stations &amp; ports': stations,
      '<span class="lg-nao"></span>Naoshima on other booking sites (28–29 Dec)': naoLayer,
      ...(UNO.length ? { '<span class="lg-uno"></span>Stays by Uno port: Tue 29 &amp; Mon 28–Wed 30 (23 Dec)': unoLayer } : {}),
      ...(ONSEN.stays.length ? { '<span class="lg-onsen"></span>Hot springs near Okayama &amp; Kojima stations: Sun 27–Wed 30 (24 Dec)': onsenLayer } : {}),
      '<span class="lg-kap"></span>Kapital stores &amp; shops with used Kapital': kapLayer,
      '<span class="lg-shop"></span>Other second-hand &amp; vintage clothing': shopLayer,
      '<span class="lg-denim"></span>Kojima Jeans Street (denim district)': denimLayer },
    { position: "bottomright" }).addTo(map);
  let baseKey = DEFAULT_BASE, shownBase = null, vector = null, vectorState = "pending", vectorOk = false, vectorWatch = 0;
  baseTokens[baseKey].addTo(map);

  // The vector map, or the raster fallback once it has failed; null while the style is still loading.
  const closeUp = () => (vectorState === "ready" ? vector : vectorState === "failed" ? fallbackRaster : null);
  function wantedBase() {
    const z = map.getZoom();
    if (baseKey === "topo") return z >= GSI_MIN && z <= GSI_MAX ? gsi : closeUp();
    if (baseKey === "vector") return closeUp();
    if (baseKey === "otm" && otmFailed) return fallbackRaster;
    return baseKey === "gsi" ? gsi : rasters[baseKey];
  }
  // OpenTopoMap is a small volunteer server: if its tiles keep failing before any has loaded, use the OSM fallback.
  let otmFailed = false, otmErrors = 0, otmLoaded = false;
  rasters.otm.on("tileload", () => { otmLoaded = true; });
  rasters.otm.on("tileerror", () => {
    if (otmLoaded || otmFailed || ++otmErrors < 8) return;
    otmFailed = true;
    console.warn("OpenTopoMap tiles failed to load; using OpenStreetMap tiles instead.");
    syncBase();
  });
  // Calls `cb` once `layer` has drawn. The vector map waits for MapLibre's "idle" with at least one tile loaded
  // (if that never happens, watchVector gives up on it); tile layers also give up after a few seconds.
  function whenDrawn(layer, cb) {
    let done = false;
    const once = () => { if (!done) { done = true; cb(); } };
    if (layer === vector) {
      const gl = vector.getMaplibreMap();
      const check = () => { if (vectorOk) once(); else if (vectorState === "ready" && map.hasLayer(vector)) gl.once("idle", check); };
      if (vectorOk && gl.loaded()) once(); else gl.once("idle", check);
      return;
    }
    setTimeout(once, 4000);
    if (!layer.isLoading()) once(); else layer.once("load", once);
  }
  // Show the wanted base layer. The previous ones stay underneath until the new one has drawn, so switching
  // between GSI and vector at the zoom boundary doesn't flash an empty map.
  const allBases = () => [gsi, vector, ...Object.values(rasters)].filter(Boolean);
  function syncBase() {
    const want = wantedBase();
    if (!want || want === shownBase) return;
    shownBase = want;
    map.addLayer(want);
    if (want === vector) watchVector();
    whenDrawn(want, () => {
      if (shownBase === want) for (const l of allBases()) if (l !== want && map.hasLayer(l)) map.removeLayer(l);
    });
  }
  function setBase(key) {
    if (!baseTokens[key] || key === baseKey) return;
    map.removeLayer(baseTokens[baseKey]);
    baseKey = key;
    baseTokens[key].addTo(map);
    syncBase();
  }
  function vectorFailed(why) {
    console.warn(`English vector map unavailable (${why}); using raster tiles with local-language labels.`);
    vectorState = "failed";
    if (vector && map.hasLayer(vector)) map.removeLayer(vector);
    if (shownBase === vector) shownBase = null;
    syncBase();
  }
  // Give up on the vector map if no tile has loaded after 3 errors or 10 s of the page being visible (blocked
  // tiles, GL failure). Hidden tabs don't render, so time spent hidden doesn't count.
  function watchVector() {
    if (vectorOk || vectorWatch) return;
    const gl = vector.getMaplibreMap();
    let errors = 0, visibleMs = 0;
    gl.on("data", (e) => { if (e.dataType === "source" && e.tile) vectorOk = true; });
    gl.on("error", () => { errors++; });
    vectorWatch = setInterval(() => {
      if (vectorOk || !map.hasLayer(vector)) { clearInterval(vectorWatch); vectorWatch = 0; return; }
      if (document.visibilityState === "visible") visibleMs += 500;
      if (errors < 3 && visibleMs < 10000) return;
      clearInterval(vectorWatch); vectorWatch = 0;
      vectorFailed(errors ? "tiles failed to load" : "did not load");
    }, 500);
  }
  map.on("baselayerchange", (e) => {
    if (!e.layer.baseKey || e.layer.baseKey === baseKey) return;
    baseKey = e.layer.baseKey;
    syncBase();
    scheduleHash();
  });
  map.on("zoomend", syncBase);
  syncBase();

  // maplibre-gl-leaflet 0.1.4 finishes a zoom in a requestAnimationFrame callback that throws if the layer was
  // removed in the meantime, which the GSI/vector handover does at zoomend. Same code, with a guard.
  const SafeMaplibreGL = L.MaplibreGL ? L.MaplibreGL.extend({
    _transitionEnd() {
      L.Util.requestAnimFrame(function () {
        if (!this._map || !this._glMap) return;
        const zoom = this._map.getZoom(), center = this._map.getCenter();
        const offset = this._map.latLngToContainerPoint(this._map.getBounds().getNorthWest());
        this._resizeContainer();
        L.DomUtil.setTransform(this._glMap._actualCanvas, offset, 1);
        this._glMap.once("moveend", () => { if (this._map) this._zoomEnd(); });
        this._glMap.jumpTo({ center, zoom: zoom - 1 });
      }, this);
    },
  }) : null;
  const webgl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();
  if (!webgl || !SafeMaplibreGL) vectorFailed(webgl ? "MapLibre not loaded" : "no WebGL");
  else {
    const ctl = new AbortController();
    const abort = setTimeout(() => ctl.abort(), 8000);
    fetch(OFM_STYLE, { signal: ctl.signal }).then((res) => { if (!res.ok) throw new Error(`style HTTP ${res.status}`); return res.json(); })
      .then((style) => {
        clearTimeout(abort);
        for (const l of style.layers) {
          if (l.type === "symbol" && l.layout && JSON.stringify(l.layout["text-field"] || "").includes('"name')) l.layout["text-field"] = EN_NAME;
        }
        // Liberty draws no mountain names; add peaks (with elevation) below the place labels:
        // only each tile's top-ranked peaks when zoomed out, all of them from (GL) zoom 10.
        const at = style.layers.findIndex((l) => l.id === "label_other");
        const peaks = (id, minzoom, maxzoom, rankMax) => ({
          id, type: "symbol", source: "openmaptiles", "source-layer": "mountain_peak", minzoom, maxzoom,
          filter: ["all", ["has", "name"], ["in", ["get", "class"], ["literal", ["peak", "volcano"]]], ["<=", ["coalesce", ["get", "rank"], 99], rankMax]],
          layout: {
            "icon-image": ["match", ["get", "class"], "volcano", "volcano_11", "mountain_11"], "icon-size": 0.8,
            "text-field": ["concat", EN_NAME, ["case", ["has", "ele"], ["concat", "\n", ["to-string", ["get", "ele"]], " m"], ""]],
            "text-font": ["Noto Sans Italic"], "text-size": 11, "text-anchor": "top", "text-offset": [0, 0.7],
          },
          paint: { "text-color": "#6b4f2a", "text-halo-color": "#fff", "text-halo-width": 1.2 },
        });
        style.layers.splice(at < 0 ? style.layers.length : at, 0, peaks("peak_major", 6, 10, 1), peaks("peak_all", 10, 24, 99));
        // A fixed attribution (customAttribution) so it is removed cleanly when the layer is swapped out;
        // otherwise the plugin re-adds the style's own attribution on load and it stays behind.
        vector = new SafeMaplibreGL({ style, attributionControl: { customAttribution: `<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ` +
          `<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ${OSM_ATTR}` } });
        vector.on("add", () => vector.getMaplibreMap().on("error", (e) => console.warn("Vector map:", e && e.error ? e.error.message : e)));
        vectorState = "ready";
        syncBase();
      })
      .catch((e) => { clearTimeout(abort); vectorFailed(e.message || String(e)); });
  }
  const clusters = L.markerClusterGroup({
    maxClusterRadius: 40, showCoverageOnHover: false, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 16,
    iconCreateFunction(c) {
      const prices = c.getAllChildMarkers().map((m) => m.options.price).filter((v) => v != null);
      const low = prices.length ? Math.min(...prices) : null;
      return L.divIcon({ className: "cl-wrap", iconSize: [40, 40],
        html: `<div class="cl"><b>${c.getChildCount()}</b>${low != null ? `<span>from ${yenK(low)}</span>` : ""}</div>` });
    },
  });
  map.addLayer(clusters);

  // Stations and ferry ports that stay distances are measured from (an overlay), with a ring for the distance filter.
  const stnIcon = (s) => L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
    html: `<div class="stn${/port|pier/.test(s.name) ? " port" : ""}">${esc(s.name)}</div>` });
  for (const s of STATIONS) {
    const m = L.marker([s.lat, s.lng], { icon: stnIcon(s), pane: "stations", keyboard: false, interactive: true });
    m.bindTooltip(`${esc(s.name)} (${esc(s.jp)})`, { direction: "top", offset: [0, -10] });
    stations.addLayer(m);
  }

  // Trip overlay: route lines and sights from trip.js.
  const ROUTE_STYLE = { shinkansen: { color: "#1d4ed8", weight: 4, opacity: 0.75 }, rail: { color: "#475569", weight: 3, opacity: 0.8, dashArray: "6 5" },
    ferry: { color: "#0891b2", weight: 3, opacity: 0.9, dashArray: "2 6", lineCap: "round" } };
  for (const r of window.ROUTES || []) {
    L.polyline(r.pts, { ...ROUTE_STYLE[r.mode], pane: "routes", interactive: true }).bindTooltip(esc(r.label), { sticky: true }).addTo(trip);
  }
  const KIND_ICON = { art: "◆", garden: "✿", sight: "●" };
  const placeMarkers = {};
  for (const p of window.PLACES || []) {
    const icon = L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="sight k-${esc(p.kind)}"><span>${KIND_ICON[p.kind] || "●"}</span>${esc(p.name)}</div>` });
    const m = L.marker([p.lat, p.lng], { icon, pane: "trip", keyboard: false });
    m.bindPopup(`<div class="sight-pop"><b>${esc(p.name)}</b> <span class="muted">${esc(p.jp)}</span>
      <div class="muted">Day ${p.day}</div><div><b>Hours:</b> ${esc(p.hours)}</div><div><b>Price:</b> ${esc(p.price)}</div>
      ${p.note ? `<div>${esc(p.note)}</div>` : ""}${p.url ? `<div><a href="${esc(p.url)}" target="_blank" rel="noopener">Official site</a></div>` : ""}</div>`, { maxWidth: 280 });
    placeMarkers[p.id] = m;
    trip.addLayer(m);
  }
  // K = Kapital store, V = Vector group, B = other brand resale, U = vintage / second-hand.
  // An amber ring and count mark shops with used Kapital listed online (Vector Park, 23 Dec).
  // Each pin shows that day's opening hours (shophours.js, read 28 Dec) and a tag when the shop's stock can be browsed online.
  const SHOP_KIND = { kapital: ["K", "Kapital store"], vector: ["V", "Vector group · brand resale"], brand: ["B", "Brand resale (buy & sell)"], used: ["U", "Second-hand / vintage"] };
  const KAP_TAG = { store: "Kapital", stock: "Used Kapital in stock", likely: "Used Kapital possible" };
  const yenFmt = (n) => "¥" + n.toLocaleString("en-US");
  const SH = window.SHOP_HOURS || {};
  const HOUR_DAYS = [["28", "Mon 28"], ["29", "Tue 29"], ["30", "Wed 30"], ["31", "Thu 31"]];
  const PIN_DAYS = HOUR_DAYS.slice(0, 3);
  const INV_TAG = { stock: ["stock", "This branch's stock is listed online"], shop: ["e-shop", "Own online store"] };
  const INV_LABEL = { stock: "Branch stock online", shop: "Own online store", web: "Chain online store, not this shop's stock", down: "Online store offline now", ig: "Social posts only", none: "Nothing online" };
  const hourDayDefault = (() => {
    const t = new Date(Date.now() + 9 * 3600e3), mo = t.getUTCMonth() + 1, d = t.getUTCDate();
    return mo === 12 && d >= 28 && d <= 30 ? String(d) : mo === 12 && d === 31 ? "30" : mo === 1 ? "30" : "28";
  })();
  let hourDay = hourDayDefault;
  const shortT = (t) => (t.endsWith(":00") ? String(+t.slice(0, 2)) : `${+t.slice(0, 2)}:${t.slice(3)}`);
  const shortH = (v) => (v == null ? "hours?" : v === "closed" ? "closed" : v.split(", ").map((r) => r.split("–").map(shortT).join("–")).join(", "));
  const hoursFor = (id, day) => { const o = SH[id]; if (!o) return null; const v = o.h[day]; return { v, txt: shortH(v) + (o.doubt && o.doubt.includes(day) ? "?" : ""), shut: v === "closed" }; };
  const dayLabel = (d) => (HOUR_DAYS.find(([k]) => k === d) || [d, d])[1];
  const hoursTable = (id) => {
    const o = SH[id]; if (!o) return "";
    const cells = HOUR_DAYS.map(([d]) => {
      const v = o.h[d], u = o.usual && o.usual[d];
      return `<td class="${d === hourDay ? "cur" : ""}${v === "closed" ? " shut" : ""}">${v == null ? "?" : v === "closed" ? "Closed" : esc(v)}${o.doubt && o.doubt.includes(d) ? " ?" : ""}${u ? `<br><span class="muted">usually ${u === "closed" ? "closed" : esc(u)}</span>` : ""}</td>`;
    }).join("");
    return `<table class="hrs-tab"><tr>${HOUR_DAYS.map(([d, l]) => `<th class="${d === hourDay ? "cur" : ""}">${l}</th>`).join("")}</tr><tr>${cells}</tr></table>${o.note ? `<div class="muted">${esc(o.note)}</div>` : ""}`;
  };
  const invBlock = (id) => {
    const o = SH[id]; if (!o || !o.inv) return "";
    const links = (o.links || []).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(" · ");
    return `<div class="inv-pop inv-${esc(o.inv)}"><b>Online stock:</b> ${esc(INV_LABEL[o.inv])}. ${esc(o.txt)}${links ? `<div>${links}</div>` : ""}</div>`;
  };
  const shopPins = [];
  let openShop = null;
  const shopIcon = (s) => {
    const [glyph] = SHOP_KIND[s.kind] || ["U"];
    const badge = s.kap === "stock" ? `<em>${s.kapN} Kapital</em>` : "";
    const h = hoursFor(s.id, hourDay), o = SH[s.id] || {}, tag = INV_TAG[o.inv];
    const hrs = h ? `<small class="hrs${h.shut ? " shut" : ""}">${esc(h.txt)}</small>` : "";
    return L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="shop k-${esc(s.kind)}${s.kap ? ` kap-${esc(s.kap)}` : ""}${h && h.shut ? " is-shut" : ""}"><span>${glyph}</span><b>${esc(s.name)}</b>${hrs}${tag ? `<i class="inv inv-${esc(o.inv)}" title="${esc(tag[1])}">${tag[0]}</i>` : ""}${badge}</div>` });
  };
  for (const s of window.SHOPS || []) {
    const [, label] = SHOP_KIND[s.kind] || ["U", "Shop"];
    const m = L.marker([s.lat, s.lng], { icon: shopIcon(s), pane: "trip", keyboard: false, zIndexOffset: s.kind === "kapital" ? 1000 : s.kap === "stock" ? 500 : s.kap ? 200 : 0 });
    m.bindTooltip(() => { const h = hoursFor(s.id, hourDay); return `${esc(s.name)} · ${esc(label)}${s.kap ? ` · ${esc(KAP_TAG[s.kap])}` : ""}${h ? ` · ${dayLabel(hourDay)}: ${esc(h.txt)}` : ""}`; }, { direction: "top", offset: [0, -8] });
    const items = (s.kapItems || []).map((it) => `<li><a href="${esc(it.u)}" target="_blank" rel="noopener">${esc(yenFmt(it.p))} · ${esc(it.t)}</a></li>`).join("");
    m.bindPopup(() => `<div class="shop-pop"><b>${esc(s.name)}</b>${s.jp && s.jp !== s.name ? ` <span class="muted">${esc(s.jp)}</span>` : ""}
      <div><span class="shop-kind k-${esc(s.kind)}">${esc(label)}</span>${s.kap ? ` <span class="shop-kind kap-${esc(s.kap)}">${esc(KAP_TAG[s.kap])}</span>` : ""}${s.rating ? ` ★ ${esc(s.rating)}${s.reviews ? ` (${esc(s.reviews)} reviews)` : ""}` : ""}</div>
      ${SH[s.id] ? hoursTable(s.id) : s.hours ? `<div><b>Hours:</b> ${esc(s.hours)}</div>` : ""}
      ${invBlock(s.id)}
      ${s.kapital ? `<div class="shop-kap"><b>Kapital:</b> ${esc(s.kapital)}${items ? `<ul>${items}</ul><div class="muted">Listed on Vector Park, Vector's online shop. The branch comes from the item code, which starts with the branch number on Vector's store site. Items sell online and in store at once, so call the shop before going.</div>` : ""}</div>` : ""}
      ${s.note ? `<div>${esc(s.note)}</div>` : ""}
      ${s.addr ? `<div class="muted">${esc(s.addr)}${s.tel ? ` · ${esc(s.tel)}` : ""}</div>` : ""}
      <div class="shop-links">${s.gmaps ? `<a href="${esc(s.gmaps)}" target="_blank" rel="noopener">Google Maps</a>` : ""}${(s.posts || []).map((u, i) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">rednote ${i + 1}</a>`).join("")}${s.web ? ` · <a href="${esc(s.web)}" target="_blank" rel="noopener">Website</a>` : ""}</div>
      <div class="muted">Hours from Google Maps' table for this week, read 28 Dec (JST), checked against shops' own pages; "?" = sources disagree.</div></div>`, { maxWidth: 340 });
    m.on("popupopen", () => { openShop = s.id; scheduleHash(); }).on("popupclose", () => { if (openShop === s.id) { openShop = null; scheduleHash(); } });
    shopPins.push({ m, s });
    (s.kap ? kapLayer : shopLayer).addLayer(m);
  }
  // Kojima Jeans Street: the area around its shops, a label, and a pin per shop (name and hours when zoomed in).
  const DEN = window.DENIM;
  const denimPins = [];
  if (DEN) {
    const D = DEN;
    const denimPop = () => `<div class="shop-pop"><b>${esc(D.name)}</b> <span class="muted">${esc(D.jp)}</span>
      <div><span class="shop-kind k-denim">Denim district</span>${D.rating ? ` ★ ${esc(D.rating)} (${esc(D.reviews)} reviews)` : ""}</div>
      <div>${esc(D.note)}</div><div class="shop-kap">${esc(D.tips)}</div>
      <table class="denim-shops"><tr><th></th>${PIN_DAYS.map(([d, l]) => `<th class="${d === hourDay ? "cur" : ""}">${l}</th>`).join("")}</tr>${D.shops.map((x, i) => `<tr><td><a href="${esc(x.gmaps)}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.rating ? ` <span class="muted">★ ${esc(x.rating)}</span>` : ""}</td>${PIN_DAYS.map(([d]) => { const h = hoursFor("den-" + i, d); return `<td class="${d === hourDay ? "cur" : ""}${h && h.shut ? " shut" : ""}">${h ? esc(h.txt) : esc(x.hours || "")}</td>`; }).join("")}</tr>`).join("")}</table>
      <div class="muted">Hours from Google Maps' table for this week, read 28 Dec (JST).</div>
      <div class="shop-links"><a href="${esc(D.gmaps)}" target="_blank" rel="noopener">Google Maps</a></div></div>`;
    L.polygon(D.poly, { pane: "routes", color: "#1d4ed8", weight: 2, dashArray: "5 4", fillColor: "#3b82f6", fillOpacity: 0.16 })
      .bindPopup(denimPop, { maxWidth: 380 }).addTo(denimLayer);
    L.marker(D.label, { pane: "trip", keyboard: false, icon: L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="denim-label">Kojima Jeans Street<small>denim district</small></div>` }) })
      .bindPopup(denimPop, { maxWidth: 380 }).addTo(denimLayer);
    const denimIcon = (x, i) => { const h = hoursFor("den-" + i, hourDay);
      return L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
        html: `<div class="dshop${h && h.shut ? " is-shut" : ""}${x.name === "BLUE SAKURA" ? " flip" : ""}"><i></i><b>${esc(x.name)}</b>${h ? `<small class="hrs${h.shut ? " shut" : ""}">${esc(h.txt)}</small>` : ""}</div>` }); };
    D.shops.forEach((x, i) => {
      const m = L.marker([x.lat, x.lng], { icon: denimIcon(x, i), pane: "trip", keyboard: false })
        .bindTooltip(() => { const h = hoursFor("den-" + i, hourDay); return `${esc(x.name)}${h ? ` · ${dayLabel(hourDay)}: ${esc(h.txt)}` : ""}`; }, { direction: "top" })
        .bindPopup(denimPop, { maxWidth: 380 }).addTo(denimLayer);
      denimPins.push({ m, x, i, icon: denimIcon });
    });
  }
  // Switch the day whose hours the pins show.
  function setHourDay(d, fromHash) {
    if (!PIN_DAYS.some(([k]) => k === d)) d = hourDayDefault;
    hourDay = d;
    for (const { m, s } of shopPins) m.setIcon(shopIcon(s));
    for (const p of denimPins) p.m.setIcon(p.icon(p.x, p.i));
    document.querySelectorAll(".hday button").forEach((b) => b.classList.toggle("on", b.dataset.day === d));
    if (!fromHash) scheduleHash();
  }
  // Uno port stays: pin = Tue 29 price (cheapest site); a check mark when Mon 28 -> Wed 30 also has a room.
  const UNO_ST = { free: "Room", full: "Full", ask: "Ask" };
  const UNO_KIND = { hotel: "Hotel", guesthouse: "Guesthouse / inn", ryokan: "Ryokan", hostel: "Hostel", apartment: "Apartment", rental: "Whole house / rental" };
  const unoCell = (v, member) => v.st === "free" ? `${v.approx ? "≈ " : ""}${yen(v.jpy)}${member ? `<br><span class="muted">${yen(member)} signed in</span>` : ""}` : `<span class="muted">${UNO_ST[v.st] || "—"}</span>`;
  for (const u of UNO) {
    if (u.lat == null) continue;
    const a29 = u.d29.st, a2n = u.d2n.st;
    const cls = a29 === "free" ? "free" : a2n === "free" ? "free2n" : a29 === "ask" ? "ask" : "full";
    const label = a29 === "free" ? yenK(u.d29.jpy) : a2n === "free" ? `28–30 ${yenK(u.d2n.jpy)}` : UNO_ST[a29];
    const both = a29 === "free" && a2n === "free" ? `<i title="Mon 28–Wed 30 also free">+28</i>` : a29 === "free" ? `<i class="only">29 only</i>` : "";
    const icon = L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0], html: `<div class="uno u-${cls}">${esc(label)}${both}</div>` });
    const m = L.marker([u.lat, u.lng], { icon, pane: "trip", keyboard: false, riseOnHover: true, zIndexOffset: cls === "free" ? 600 : cls === "free2n" ? 400 : cls === "ask" ? 200 : 0 });
    m.bindTooltip(`${esc(u.name)} · Tue 29: ${a29 === "free" ? yen(u.d29.jpy) : UNO_ST[a29]} · 28–30: ${a2n === "free" ? yen(u.d2n.jpy) : UNO_ST[a2n]}`, { direction: "top", offset: [0, -10] });
    const rows = u.offers.map((o) => `<tr><td><a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.src)}</a></td><td>${unoCell(o.d29, o.d29.member)}</td><td>${unoCell(o.d2n, o.d2n.member)}</td></tr>`).join("");
    const g = u.google;
    const grow = g && g.url ? `<tr><td><a href="${esc(g.url)}" target="_blank" rel="noopener">Google Hotels</a></td><td>${g.e29 ? `${eur(g.e29)}/night` : '<span class="muted">no rate</span>'}</td><td>${g.e2n ? `${eur(g.e2n)}/night` : '<span class="muted">no rate</span>'}</td></tr>` : "";
    const rm = [...new Set(u.offers.flatMap((o) => [o.d29.room, o.d2n.room]).filter((x) => x && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(x)))].slice(0, 2);
    m.bindPopup(`<div class="shop-pop uno-pop"><b>${esc(u.name)}</b>${u.nameJp && u.nameJp !== u.name ? ` <span class="muted">${esc(u.nameJp)}</span>` : ""}
      <div><span class="shop-kind">${esc(UNO_KIND[u.kind] || u.kind)}</span> ${u.dist.toLocaleString("en-US")} m from the Uno ferry pier (≈ ${walkMin(u.dist)} min walk)${u.rating ? ` · ★ ${esc(u.rating)}${u.reviews ? ` (${esc(u.reviews)})` : ""} on Google` : ""}</div>
      ${u.note ? `<div>${esc(u.note)}</div>` : ""}
      ${rows || grow ? `<table class="uno-tab"><tr><th>2 adults, 1 room</th><th>Tue 29<br>1 night</th><th>Mon 28–Wed 30<br>2 nights</th></tr>${rows}${grow}</table>` : ""}
      ${rm.length ? `<div class="muted">Room: ${rm.map(esc).join(" / ")}</div>` : ""}
      ${u.tel || u.site ? `<div class="shop-links">${u.tel ? `Tel ${esc(u.tel)}` : ""}${u.tel && u.site ? " · " : ""}${u.site ? `<a href="${esc(u.site)}" target="_blank" rel="noopener">Website</a>` : ""}</div>` : ""}
      <div class="muted">Totals per room incl. tax, checked 23 Dec. Booking.com and Trip.com prices converted from CNY (¥24.08), Google's from EUR (¥172.98). Full = no room offered on that site.</div></div>`, { maxWidth: 380 });
    unoLayer.addLayer(m);
  }
  // Hot-spring stays: pin = cheapest 3-night total on Jalan; amber = hot spring, slate = large bath without hot-spring water.
  for (const c of ONSEN.centres) {
    L.circle([c.lat, c.lng], { radius: 4000, pane: "trip", color: "#c2410c", weight: 1.5, opacity: 0.7, dashArray: "6 6", fill: false, interactive: false }).addTo(onsenLayer);
  }
  for (const o of ONSEN.stays) {
    const tag = o.split ? "2 bookings" : "3 nights";
    const icon = L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="onsen ${o.spring ? "o-spring" : "o-bath"}">${o.spring ? "♨ " : ""}${esc(yenK(o.total))}<i>${tag}</i></div>` });
    const m = L.marker([o.lat, o.lng], { icon, pane: "trip", keyboard: false, riseOnHover: true, zIndexOffset: o.spring ? 700 : 500 });
    m.bindTooltip(`${esc(o.name)} · ${o.spring ? "hot spring" : "large bath, not a hot spring"} · 27–30 Dec ${yen(o.total)}`, { direction: "top", offset: [0, -10] });
    const rows = o.plans.map((p) => `<tr><td><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.label)}</a>${p.room ? `<br><span class="muted">${esc(p.room)}</span>` : ""}${p.note ? `<br><span class="muted">${esc(p.note)}</span>` : ""}</td><td>${yen(p.total)}</td></tr>`).join("");
    m.bindPopup(`<div class="shop-pop uno-pop"><b>${esc(o.name)}</b> <span class="muted">${esc(o.nameJp)}</span>
      <div><span class="shop-kind">${esc(o.kind)}</span> ${o.km} km from ${esc(o.centre)}${o.rating ? ` · ★ ${esc(o.rating)}${o.reviews ? ` (${esc(o.reviews)})` : ""} on Jalan` : ""}</div>
      <div>${o.spring ? "♨ " : ""}${esc(o.bath)}</div>
      <table class="uno-tab"><tr><th>Sun 27 – Wed 30 Dec, 2 adults, 1 room</th><th>Total</th></tr>${rows}
      ${o.split ? `<tr><td><b>Both bookings</b> <span class="muted">(change rooms on the 29th)</span></td><td><b>${yen(o.total)}</b></td></tr>` : ""}</table>
      <div class="shop-links"><a href="${esc(o.url)}" target="_blank" rel="noopener">Jalan page</a> · ${esc(o.address)}</div>
      <div class="muted">Jalan totals incl. tax, checked 24 Dec. "Hot spring" is Jalan's 温泉 field.</div></div>`, { maxWidth: 390 });
    onsenLayer.addLayer(m);
  }
  // Shop legend, shown while a shop layer is on.
  const shopLegend = L.control({ position: "topright" });
  shopLegend.onAdd = () => Object.assign(L.DomUtil.create("div", "shop-legend"), { innerHTML:
    '<div class="shop k-kapital kap-store"><span>K</span>Kapital store</div><div class="shop k-vector kap-stock"><span>V</span>Vector group <em>N Kapital</em> = used Kapital listed</div>' +
    '<div class="shop k-brand kap-likely"><span>B</span>Brand resale, Kapital possible</div><div class="shop k-used"><span>U</span>Vintage / second-hand</div>' +
    '<div><i class="lg-denim"></i>Kojima Jeans Street</div>' +
    '<div class="lg-sep">Pins show opening hours on:</div><div class="hday">' + PIN_DAYS.map(([d, l]) => `<button type="button" data-day="${d}" class="${d === hourDay ? "on" : ""}">${l}</button>`).join("") + '</div>' +
    '<div class="lg-row"><small class="hrs">10–19</small> open · <small class="hrs shut">closed</small> · "?" sources disagree</div>' +
    '<div class="lg-row"><i class="inv inv-stock">stock</i> branch stock listed online · <i class="inv inv-shop">e-shop</i> own online store</div>' });
  // On phones the legend is hidden, so a small day switch sits bottom right instead.
  const hdayCtl = L.control({ position: "bottomright" });
  hdayCtl.onAdd = () => Object.assign(L.DomUtil.create("div", "hday-ctl"), { innerHTML:
    '<span>Shop hours</span><div class="hday">' + PIN_DAYS.map(([d, l]) => `<button type="button" data-day="${d}">${l}</button>`).join("") + '</div>' });
  const wireLegend = (ctl) => { const el = ctl.getContainer && ctl.getContainer(); if (!el || el._wired) return; el._wired = true;
    L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el);
    el.addEventListener("click", (e) => { const b = e.target.closest(".hday button"); if (b) setHourDay(b.dataset.day); }); };
  const syncShopLegend = () => { const on = [kapLayer, shopLayer, denimLayer].some((l) => map.hasLayer(l));
    for (const ctl of [shopLegend, hdayCtl]) if (on !== !!ctl._map) on ? ctl.addTo(map) : ctl.remove();
    if (on) { wireLegend(shopLegend); wireLegend(hdayCtl); document.querySelectorAll(".hday button").forEach((b) => b.classList.toggle("on", b.dataset.day === hourDay)); } };
  map.on("overlayadd overlayremove", syncShopLegend);
  syncShopLegend();
  // Zoomed out, stations shrink to their K badge so the names do not pile up.
  const syncStnLabels = () => { const z = map.getZoom(), c = map.getContainer().classList;
    c.toggle("map-mid", z < 14); c.toggle("map-far", z < 13); c.toggle("map-very-far", z < 11); c.toggle("map-lt17", z < 17); };
  map.on("zoomend", syncStnLabels);
  syncStnLabels();
  const rings = L.layerGroup().addTo(map);
  function drawRings() {
    rings.clearLayers();
    if (state.dist >= DIST_MAX || !map.hasLayer(stations)) return;
    for (const s of STATIONS) L.circle([s.lat, s.lng], { radius: state.dist, color: "#00694a", weight: 1, opacity: 0.6, fillOpacity: 0.04, interactive: false }).addTo(rings);
  }

  const located = DATA.filter((r) => r.lat != null && r.lng != null);
  const markers = located.map((r) => {
    const m = L.marker([r.lat, r.lng], { riseOnHover: true, keyboard: false, title: "" });
    m.stay = r;
    if (TOUCH) m.on("click", () => showCard(r, m, true));
    else {
      m.on("mouseover", () => showCard(r, m, false));
      m.on("mouseout", () => hideCard(300));
      m.on("click", () => { hideCard(); openPanel(r); });
    }
    return m;
  });

  // Naoshima stays only on Google Hotels / Trip.com: own pins, purple when there is a room on the chosen night(s).
  // The night follows the night filter: Mon 28 or Tue 29; any other choice shows both Naoshima nights.
  const NAO_NIGHTS = { "28": "Mon 28 Dec", "29": "Tue 29 Dec" };
  function naoNightsFirst() { const ds = naoNights(); return [...ds, ...Object.keys(NAO_NIGHTS).filter((d) => !ds.includes(d))]; }
  function naoNights() { return state.range === "1" ? ["28"] : state.range === "2" ? ["29"] : ["28", "29"]; }
  function naoAvail(n, ds = naoNights()) {
    const a = ds.map((d) => n.nights[d].avail);
    return a.includes("yes") ? "yes" : a.includes("ask") ? "ask" : "no";
  }
  // Yen totals for one night: free rechecks, Trip.com, Jalan.
  function naoYen(v) {
    return [...(v.checks || []).filter((c) => c.status === "free" && c.jpy).map((c) => c.jpy),
      ...(v.trip || []).filter((x) => !x.soldOut && x.jpy).map((x) => x.jpy), ...(v.jalan ? [v.jalan] : [])];
  }
  function naoPrice(n, ds = naoNights()) {
    const free = ds.map((d) => n.nights[d]).filter((v) => v.avail === "yes");
    const y = free.flatMap(naoYen), e = free.map((v) => v.g && v.g.eur).filter(Boolean);
    return y.length ? yenK(Math.min(...y)) : e.length ? eur(Math.min(...e)) : null;
  }
  const NAO_COLOR = { yes: "#7c3aed", no: "#6b7280", ask: "#64748b" };
  function naoIcon(n) {
    const ds = naoNights(), av = naoAvail(n, ds);
    const label = av === "yes" ? naoPrice(n, ds) || "Free" : av === "ask" ? "Ask" : "Full";
    const rt = n.google && n.google.rating ? ` <span class="r">· ${esc(n.google.rating)}</span>` : "";
    const free = ds.filter((d) => n.nights[d].avail === "yes");
    const nts = av === "yes" && ds.length > 1 && free.length < ds.length ? `<span class="nts">${free.join(" ")}</span>` : "";
    return L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="pin nao a-${av}${n.id === activeId ? " active" : ""}" style="background:${NAO_COLOR[av]};border-top-color:${NAO_COLOR[av]}">${esc(label)}${rt}${nts}</div>` });
  }
  const naoMarkers = NAO_PINS.map((n) => {
    const m = L.marker([n.lat, n.lng], { riseOnHover: true, keyboard: false, title: "" });
    m.nao = n;
    if (TOUCH) m.on("click", () => showCard(n, m, true));
    else {
      m.on("mouseover", () => showCard(n, m, false));
      m.on("mouseout", () => hideCard(300));
      m.on("click", () => { hideCard(); openPanel(n); });
    }
    return m;
  });

  let activeId = null;
  const ratingHtml = (r) => (r.rating ? ` <span class="r">· ${r.rating.toFixed(1)}</span>` : "");
  const NIGHT_SHORT = ["27", "28", "29"];
  function pinIcon(r, price, forced) {
    // With "Any night", pins for places that are not free on all three nights list the nights that are.
    let nts = "";
    if (state.range === "any" && !forced) { const n = nightsAvail(r); if (n.length < 3) nts = `<span class="nts">${n.map((i) => NIGHT_SHORT[i]).join(" ")}</span>`; }
    const color = forced ? "#6b7280" : pinColor(r, price);
    const label = price != null ? yenK(price) : r.full ? "Full" : "—";
    return L.divIcon({ className: "pin-wrap", iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="pin${r.id === activeId ? " active" : ""}${forced ? " forced" : ""}" style="background:${color};border-top-color:${color}">${label}${ratingHtml(r)}${nts}</div>` });
  }
  const matchesFilters = (r) => passes(r) && qualifyingPlans(r).length > 0;
  const anyPrice = (r) => { const v = (r.plans || []).flatMap((p) => p.avg).filter((x) => x != null); return v.length ? Math.min(...v) : null; };

  function apply() {
    const visible = [];
    let n = 0;
    for (const m of markers) {
      const r = m.stay;
      if (r.byNao) continue;
      if (r.area === "Uno port" && UNO.length && map.hasLayer(unoLayer)) continue;
      if (ONSEN_IDS.has(r.id) && map.hasLayer(onsenLayer)) continue;
      const q = passes(r) ? qualifyingPlans(r) : [];
      m.options.price = q.length ? q[0].price : null;
      if (q.length) { m.setIcon(pinIcon(r, q[0].price)); visible.push(m); n++; }
      else if (r.id === activeId || (r.full && passes(r))) { m.setIcon(pinIcon(r, anyPrice(r), true)); visible.push(m); }
    }
    clusters.clearLayers();
    clusters.addLayers(visible);
    naoLayer.clearLayers();
    for (const m of naoMarkers) m.setIcon(naoIcon(m.nao));
    naoLayer.addLayers(naoMarkers);
    $("count").textContent = n;
    drawRings();
    renderLegend();
    if (activeId) { const r = byId(activeId); if (r) renderPanel(r); }
  }

  // Hover / tap card
  const card = $("card");
  let hideTimer = null;
  function photosHtml(r, max) {
    const ph = ["main", "room", "bath", "food"].map((k) => r.photos && r.photos[k]).filter(Boolean).slice(0, max);
    return ph.length ? `<div class="photos" style="grid-template-columns:repeat(${ph.length},1fr)">${ph.map((u) => thumb(r, u)).join("")}</div>` : "";
  }
  function scoresHtml(r) {
    const s = SCORES.filter(([k]) => r.scores && r.scores[k] != null).map(([k, l]) => `<span>${l} <b>${r.scores[k].toFixed(1)}</b></span>`).join("");
    return s ? `<div class="scores">${s}</div>` : "";
  }
  function headHtml(r) {
    return `<h2>${esc(r.name)}</h2><div class="jp">${esc(r.nameJp)} · ${esc(r.area)}, ${esc(r.city)}</div>
      <div class="badges"><span class="stars">★ ${r.rating ? r.rating.toFixed(1) : "—"}</span>
      <span class="muted">${r.reviews ? r.reviews.toLocaleString("en-US") + " reviews" : ""}</span>
      <span class="badge b-${esc(r.type)}">${esc(TYPES[r.type] || r.type)}</span>${r.src ? `<span class="badge b-ota">${esc(OTA_LABEL[r.src])} only</span>` : ""}</div>${scoresHtml(r)}`;
  }
  // Cheapest matching price for the 3-night stay and each night; over-budget ones are marked.
  function pricesHtml(r) {
    const cells = ["27+28 (avg)", ...NIGHTS].map((l, i) => {
      const v = cheapestFor(r, i);
      return v != null ? [l, v, false] : [l, cheapestFor(r, i, Infinity), true];
    });
    return `<div class="prices">${cells.map(([l, v, over]) => (v == null ? `<div class="none"><small>${l}</small><b>—</b></div>`
      : `<div class="${over ? "over" : ""}"><small>${l}</small><b>${yen(v)}</b>${over ? "<small>over budget</small>" : ""}</div>`)).join("")}</div>`;
  }
  function roomLine(p) {
    return [p.ota ? `${p.ota}, 27–29 Dec` : null, p.room, p.beds && p.beds !== "unknown" ? p.beds : null, p.bathroom === "shared" ? "shared bathroom" : null].filter(Boolean).join(" · ");
  }
  function mealLine(p) {
    return [p.meals || (p.ota ? "Meals not stated" : null), BREAKFAST_MEALS.has(p.meals) && p.bf && p.bf !== "unknown" ? `breakfast: ${p.bf}` : null].filter(Boolean).join(" · ");
  }
  const priceNote = () => (state.range === "full" ? "/ night, 27+28 avg" : "/ night");
  const CHECK_SITE = (c) => c.site.replace(/ \(.*/, "");
  function naoAvailHtml(n, d) {
    const v = n.nights[d], cs = v.checks || [], L = NAO_NIGHTS[d];
    if (v.avail === "yes") {
      const f = [...new Set([...cs.filter((c) => c.status === "free").map(CHECK_SITE), ...(v.jalan ? ["Jalan"] : []),
        ...(v.trip || []).some((x) => !x.soldOut && x.jpy) ? ["Trip.com"] : [], ...(v.g && v.g.partners && v.g.partners.length ? ["Google Hotels"] : [])])];
      return `<div class="kv avail-yes"><b>${L}:</b> rooms${f.length ? ` on ${esc(f.join(", "))}` : ""}</div>`;
    }
    if (v.avail === "ask") { const a = cs.find((c) => c.status === "ask");
      return `<div class="kv watch"><b>${L}:</b> no online booking${a && a.note ? `; ${esc(a.note)}` : "; contact the property"}</div>`; }
    const cl = cs.find((c) => c.status === "closed"), full = [...new Set(cs.filter((c) => c.status === "full" || c.status === "min").map(CHECK_SITE))];
    if (cl) return `<div class="kv watch"><b>${L}:</b> ${esc(cl.note)}</div>`;
    if (full.length) return `<div class="kv watch"><b>${L}:</b> full on ${esc(full.join(", "))}</div>`;
    return `<div class="kv watch"><b>${L}:</b> no rooms online${v.g && v.g.note ? ` <span class="muted">(${esc(v.g.note)})</span>` : ""}</div>`;
  }
  function naoHeadHtml(n) {
    const g = n.google, t = (n.trip || []).find((x) => x.score);
    return `<h2>${esc(n.name)}</h2><div class="jp">${esc([n.nameJp, ...(n.alt || [])].filter(Boolean).join(" · "))}${n.nameJp || (n.alt || []).length ? " · " : ""}Naoshima</div>
      <div class="badges">${g && g.rating ? `<span class="stars">Google ★ ${esc(g.rating)}</span><span class="muted">${esc(g.reviews || "")} reviews</span>` : ""}
      ${t ? `<span class="stars">Trip.com ${esc(t.score)}/10</span><span class="muted">${esc(t.reviews || "")} reviews</span>` : ""}
      ${n.booking && n.booking.score ? `<span class="stars">Booking.com ${esc(n.booking.score)}/10</span><span class="muted">${esc(n.booking.reviews || "")} reviews</span>` : ""}
      <span class="badge b-${esc(n.type)}">${esc(TYPES[n.type] || n.type)}</span><span class="badge src">${n.google ? "Google / Trip.com" : "Booking.com"}</span></div>`;
  }
  function naoCardHtml(n, touch) {
    const ph = (n.photos || []).slice(0, 3);
    return `${touch ? '<button class="icon-btn close" style="float:right" data-close>×</button>' : ""}${naoHeadHtml(n)}
      ${ph.length ? `<div class="photos" style="grid-template-columns:repeat(${ph.length},1fr)">${ph.map((u) => thumb(n, u)).join("")}</div>` : ""}
      ${naoNights().map((d, i, ds) => naoAvailHtml(n, d) + naoPricesHtml(n, d, ds.length > 1 ? 2 : 3)).join("")}
      ${n.summary ? `<div class="kv">${esc(n.summary)}</div>` : ""}
      ${n.watch ? `<div class="kv watch"><b>Watch-outs:</b> ${esc(n.watch)}</div>` : ""}
      ${touch ? '<button class="btn" data-open>Details &amp; links</button>' : '<div class="hint">Click the card or pin for prices, links and photos</div>'}`;
  }
  // Prices for one night, room for 2 adults: rechecks and Trip.com/Jalan in yen incl. taxes, Google partners in euro (nightly total).
  const CHECK_TXT = { full: "full", closed: "closed", off: "not bookable", ask: "contact them", min: "2-night minimum" };
  function naoPricesHtml(n, d, max = 20) {
    const v = n.nights[d], rows = [];
    for (const c of v.checks || []) rows.push([`${esc(c.site)}${c.note ? ` <small>${esc(c.note)}</small>` : ""}`,
      c.status === "free" ? (c.jpy ? yen(c.jpy) : "free") : CHECK_TXT[c.status] || c.status, c.url, true]);
    if (v.jalan && !(v.checks || []).some((c) => /^Jalan/.test(c.site))) rows.push(["Jalan", yen(v.jalan), n.jalan ? `https://www.jalan.net/yad${n.jalan}/` : null]);
    (v.trip || []).forEach((t, i) => { const s = (n.trip || [])[i] || {};
      rows.push([`Trip.com${(n.trip || []).length > 1 && s.name ? ` (${s.name})` : ""}`, t.soldOut ? "sold out" : t.jpy ? yen(t.jpy) : "—", t.url]); });
    if (v.g) {
      if (v.g.partners && v.g.partners.length) for (const [p, e] of v.g.partners) rows.push([`${esc(p)} <small>via Google</small>`, eur(e), v.g.url, true]);
      else rows.push(["Google Hotels", v.g.status === "contact" ? "no online rates" : "no rooms", v.g.url]);
    }
    rows.sort((a, b) => (a[1] === "full" || a[1] === "sold out") - (b[1] === "full" || b[1] === "sold out"));
    if (!rows.length) return "";
    return `<table class="ext-prices">${rows.slice(0, max).map(([l, val, u, raw]) => `<tr><td>${raw ? l : esc(l)}</td><td>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(val)}</a>` : esc(val)}</td></tr>`).join("")}</table>`;
  }
  function naoLinksHtml(n) {
    const v = n.nights[naoNights().slice(-1)[0]], t = (v.trip || [])[0] || (n.trip || [])[0];
    return [n.site && `<a class="btn" href="${esc(n.site)}" target="_blank" rel="noopener">Official site</a>`,
      n.google && `<a class="btn light" href="${esc((v.g && v.g.url) || n.google.url)}" target="_blank" rel="noopener">Google Hotels</a>`,
      t && `<a class="btn light" href="${esc(t.url)}" target="_blank" rel="noopener">Trip.com</a>`,
      n.booking && `<a class="btn light" href="${esc(n.booking.url)}" target="_blank" rel="noopener">Booking.com</a>`,
      n.jalan && `<a class="btn light" href="https://www.jalan.net/yad${esc(n.jalan)}/" target="_blank" rel="noopener">Jalan</a>`,
      `<a class="btn light" href="https://www.google.com/maps/search/?api=1&query=${n.lat},${n.lng}" target="_blank" rel="noopener">Google Maps</a>`].filter(Boolean).join("");
  }
  function showCard(r, m, touch) {
    clearTimeout(hideTimer);
    if (r.nao) {
      card.className = "card" + (touch ? " touch" : "");
      card.innerHTML = naoCardHtml(r, touch);
      return placeCard(r, m, touch);
    }
    let q = qualifyingPlans(r).slice(0, 3), over = false;
    if (!q.length) { q = qualifyingPlans(r, Infinity).slice(0, 3); over = q.length > 0; }
    card.className = "card" + (touch ? " touch" : "");
    card.innerHTML = `${touch ? '<button class="icon-btn close" style="float:right" data-close>×</button>' : ""}${headHtml(r)}${photosHtml(r, 4)}
      ${r.stn ? `<div class="kv stn-line">${esc(stnText(r))}</div>` : ""}
      ${r.loc ? `<div class="kv">${esc(r.loc)}</div>` : ""}
      ${r.strong && r.strong.length ? `<ul class="pts">${r.strong.slice(0, 3).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
      ${r.watch ? `<div class="kv watch"><b>Watch-outs:</b> ${esc(r.watch)}</div>` : ""}
      ${pricesHtml(r)}
      <div class="top3">${q.map(({ p, price }) => `<div class="pl${over ? " over" : ""}"><div class="meal">${esc(mealLine(p))}</div>
        <div class="price">${yen(price)}<small>${over ? "over budget" : priceNote()}</small></div>
        <div class="one">${esc(roomLine(p))}</div><div class="one">${esc(p.name || "")}</div></div>`).join("")}</div>
      ${touch ? '<button class="btn" data-open>All plans &amp; booking</button>' : '<div class="hint">Click a photo to enlarge · click the card or pin for all plans and booking links</div>'}`;
    placeCard(r, m, touch);
  }
  function placeCard(r, m, touch) {
    card.hidden = false;
    card.onclick = touch ? null : (e) => { if (!e.target.closest("img[data-ph]")) { hideCardNow(); openPanel(r); } };
    if (touch) {
      card.querySelector("[data-close]").onclick = hideCardNow;
      card.querySelector("[data-open]").onclick = () => { hideCardNow(); openPanel(r); };
      return;
    }
    const pt = map.latLngToContainerPoint(m.getLatLng());
    const w = card.offsetWidth, h = card.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    const panelW = $("panel").hidden ? 0 : $("panel").offsetWidth;
    let x = pt.x + 18;
    if (x + w > vw - panelW - 10) x = pt.x - w - 18;
    x = Math.max(10, x);
    const y = Math.min(Math.max(10, pt.y - h / 2), vh - h - 10);
    card.style.left = x + "px"; card.style.top = Math.max(10, y) + "px";
  }
  function hideCard(delay = 150) { clearTimeout(hideTimer); hideTimer = setTimeout(hideCardNow, delay); }
  function hideCardNow() { clearTimeout(hideTimer); card.hidden = true; }
  card.addEventListener("mouseenter", () => clearTimeout(hideTimer));
  card.addEventListener("mouseleave", () => { if (!card.classList.contains("touch")) hideCard(); });

  // Side panel
  const panel = $("panel");
  function openPanel(r, fromHash) {
    activeId = r.id;
    renderPanel(r);
    panel.hidden = false;
    panel.scrollTop = 0;
    apply();
    if (!fromHash) writeHash(true);
  }
  function closePanel(fromHash) {
    panel.hidden = true; activeId = null; apply();
    if (!fromHash) scheduleHash();
  }
  const minAvg = (p) => Math.min(...p.avg.map((v) => v ?? 1e9));
  function renderNao(n) {
    const ph = (n.photos || []).slice(0, 5);
    $("panel-body").innerHTML = `
      ${ph.length ? `<div class="gallery${ph.length === 1 ? " n1" : ""}" style="grid-template-rows:repeat(${Math.max(1, ph.length - 1)},1fr)">${ph.map((u) => thumb(n, u)).join("")}</div>` : ""}
      ${naoHeadHtml(n)}
      ${naoNightsFirst().map((d) => naoAvailHtml(n, d)).join("")}
      <div class="links">${naoLinksHtml(n)}<button class="btn light" data-copy>Copy link</button></div>
      ${naoNightsFirst().map((d) => `<h3>${NAO_NIGHTS[d]}, room for 2</h3>${naoPricesHtml(n, d)}`).join("")}
      ${n.address ? `<div class="kv"><b>Address:</b> ${esc(n.address)}</div>` : ""}
      ${n.summary ? `<h3>About</h3><div>${esc(n.summary)}</div>` : ""}
      ${n.points && n.points.length ? `<h3>Strong points</h3><ul class="pts">${n.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${n.watch ? `<h3>Watch-outs</h3><div class="watch">${esc(n.watch)}</div>` : ""}
      <p class="muted small">Both nights searched again on 17 Dec 2026, 2 adults: Google Hotels and Trip.com for every stay, then Booking.com's own Naoshima search, Airbnb, Rakuten Travel, Jalan and the stays' own booking pages. Rooms come and go within hours (on 14 Dec Tsutsuji-so's last room sold out mid-check; by 17 Dec Wright Style had a room again), so check before booking. Yen prices are totals for the room incl. taxes; Google prices are euro nightly totals from its booking partners. Description and photos from the stay's own site where it has one.</p>`;
  }
  function extHtml(n) {
    return `<h3>Other booking sites</h3>${naoNightsFirst().map((d) => `${naoAvailHtml(n, d)}${naoPricesHtml(n, d)}`).join("")}
      <div class="links">${naoLinksHtml(n)}</div>
      ${n.summary ? `<div class="kv"><b>About:</b> ${esc(n.summary)}</div>` : ""}
      ${n.points && n.points.length ? `<ul class="pts">${n.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}`;
  }
  function renderPanel(r) {
    if (r.nao) return renderNao(r);
    const ph = ["main", "room", "bath", "food"].map((k) => r.photos && r.photos[k]).filter(Boolean);
    const all = [...(r.plans || [])].sort((a, b) => (a.avg[0] ?? 1e9) - (b.avg[0] ?? 1e9) || minAvg(a) - minAvg(b));
    const plans = state.privBath ? all.filter((p) => p.bathroom !== "shared") : all;
    const hiddenPb = all.length - plans.length;
    const qualifies = (p) => planOk(p) && planPrice(p) != null;
    const nq = plans.filter(qualifies).length;
    const av = nightsAvail(r, Infinity);
    $("panel-body").innerHTML = `
      ${ph.length ? `<div class="gallery${ph.length === 1 ? " n1" : ""}" style="grid-template-rows:repeat(${Math.max(1, ph.length - 1)},1fr)">${ph.map((u, i) => thumb(r, u, i ? "pictL" : "pict2L")).join("")}</div>` : ""}
      ${headHtml(r)}
      ${r.full ? `<div class="note">No rooms for 27–29 Dec on Jalan${r.x ? ", Rakuten Travel or Trip.com" : ""} (checked ${r.city === "Naoshima" ? "17" : "20"} Dec). Try the official site or the phone.</div>`
        : r.jfull ? '<div class="note">Jalan has no room for 27–29 Dec (checked 20 Dec); the prices here are from Rakuten Travel or Trip.com.</div>'
        : matchesFilters(r) ? "" : '<div class="note">This stay does not match the current filters.</div>'}
      <div class="links">${r.src ? `<a class="btn" href="${esc(r.rkUrl)}" target="_blank" rel="noopener">Rakuten Travel page</a>` : `<a class="btn" href="${jalanUrl(r)}" target="_blank" rel="noopener">Jalan page</a>`}
        <a class="btn light" href="https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}" target="_blank" rel="noopener">Google Maps</a>
        <button class="btn light" data-copy>Copy link</button></div>
      ${pricesHtml(r)}
      <div class="avail">${NIGHTS.map((n, i) => `<span class="${av.includes(i) ? "y" : ""}">${n}: ${av.includes(i) ? "available" : r.src && i === 2 ? "not checked" : "full"}</span>`).join("")}</div>
      ${xHtml(r)}
      ${r.ext || r.byNao ? extHtml(r.ext || r.byNao) : ""}
      ${r.stn ? `<div class="kv stn-line">${esc(stnText(r))}</div>` : ""}
      ${r.loc ? `<div class="kv"><b>Location:</b> ${esc(r.loc)}</div>` : ""}
      ${r.access ? `<div class="kv muted">${esc(r.access)}</div>` : ""}
      ${r.bath ? `<div class="kv"><b>Public bath:</b> ${esc(r.bath)}</div>` : ""}
      ${r.checkInOut ? `<div class="kv"><b>Check-in / out:</b> ${esc(r.checkInOut)}</div>` : ""}
      ${r.strong && r.strong.length ? `<h3>Strong points</h3><ul class="pts">${r.strong.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
      ${r.watch ? `<h3>Watch-outs</h3><div class="watch">${esc(r.watch)}</div>` : ""}
      ${r.summary ? `<h3>Reviews</h3><div>${esc(r.summary)}</div>` : ""}
      <div class="plans-head"><h3>Plans (${plans.length})</h3><span class="muted">${nq} match filters</span></div>
      ${hiddenPb ? `<div class="muted">${hiddenPb} plan${hiddenPb > 1 ? "s" : ""} with a shared bathroom hidden.</div>` : ""}
      ${plans.map((p) => (p.ota ? otaPlanHtml(p, qualifies(p)) : planHtml(r, p, qualifies(p)))).join("")}`;
  }
  // Rakuten Travel and Trip.com for the 2-night stay 27-29 Dec, checked 20 Dec.
  function xHtml(r) {
    if (!r.x) return "";
    const one = (k, label) => {
      const v = r.x[k];
      if (!v) return `<span class="x-none">${label}: not listed</span>`;
      if (v.st === "free") return `<a class="x-free" href="${esc(v.url)}" target="_blank" rel="noopener">${label}: ${yen(v.jpy)}${k === "rk" && v.bf && v.bf !== v.jpy ? ` (${yen(v.bf)} with breakfast)` : ""}</a>`;
      return `<a class="x-full" href="${esc(v.url)}" target="_blank" rel="noopener">${label}: ${v.st === "sold" ? "sold out" : "full"}</a>`;
    };
    return `<div class="xchk"><b>27–29 Dec, room for 2, 2 nights (checked 20 Dec):</b> ${one("rk", "Rakuten Travel")} ${one("tr", "Trip.com")}</div>`;
  }
  function otaPlanHtml(p, ok) {
    const b = budget(), over = p.avg[0] != null && p.avg[0] > b;
    return `<div class="plan ota${ok ? "" : " off"}${over ? " over-budget" : ""}"><div class="pname">${over ? '<span class="tag-over">Over budget</span> ' : ""}<span class="tag-ota">${esc(p.ota)}</span> ${esc(p.name || "Room")}</div>
      <div class="facts"><div class="meal">${esc(p.meals || "Meals not stated")}</div>${p.room && p.room !== p.name ? `<div><span class="muted">Room:</span> ${esc(p.room)}</div>` : ""}
        ${p.bathroom === "shared" ? '<div><span class="muted">Bathroom:</span> shared</div>' : ""}</div><div></div>
      <table><tr><th></th><th>Sun 27 + Mon 28 (2 nights)</th><th>27+28 avg</th></tr>
        <tr><td>Room for 2</td><td>${yen(p.two)}</td><td class="${p.avg[0] != null && p.avg[0] <= b ? "ok" : "over"}">${yen(p.avg[0])}</td></tr></table>
      <div class="foot"><span class="muted">${p.freeCancel ? "Free cancellation (per Trip.com)" : ""}</span>
        <span><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Open on ${esc(p.ota)} (27–29 Dec)</a></span></div></div>`;
  }
  function planHtml(r, p, ok) {
    const facts = [
      ["Room", p.room], ["Type", [p.style, p.beds !== "unknown" ? p.beds : null, p.size].filter(Boolean).join(" · ")], ["View", p.view],
      ["Bathroom", p.bathroom !== "unknown" ? p.bathroom : null], ["Smoking", p.smoking !== "unknown" ? p.smoking : null],
      ["Breakfast", BREAKFAST_MEALS.has(p.meals) && p.bf !== "unknown" ? p.bf : null],
    ].filter(([, v]) => v);
    const b = budget();
    const cls = (v) => (v == null ? "" : v <= b ? "ok" : "over");
    const over = planPrice(p) == null && planPrice(p, rangeIdx(), Infinity) != null;
    // Booking links open Jalan's plan page with the dates filled in: both Okayama nights when 27 and 28 are free.
    const link = p.avg[0] != null ? [bookUrl(r, p, 27, 2), "Book 27–29 Dec (2 nights)"] : null;
    return `<div class="plan${ok ? "" : " off"}${over ? " over-budget" : ""}"><div class="pname">${over ? '<span class="tag-over">Over budget</span> ' : ""}${esc(p.name || "Plan")}</div>
      <div class="facts"><div class="meal">${esc(p.meals)}</div>${facts.map(([k, v]) => `<div><span class="muted">${k}:</span> ${esc(v)}</div>`).join("")}</div>
      ${p.photo ? thumb(r, p.photo) : "<div></div>"}
      <table><tr><th></th>${NIGHTS.map((n) => `<th>${n}</th>`).join("")}<th>27+28 avg</th></tr>
        <tr><td>Room for 2</td>${[1, 2, 3].map((i) => `<td class="${cls(p.avg[i])}">${p.avg[i] != null
          ? `<a href="${bookUrl(r, p, DAYS[i - 1], 1)}" target="_blank" rel="noopener" title="Book this night only">${yen(p.avg[i])}</a>` : "full"}</td>`).join("")}
          <td class="${cls(p.avg[0])}">${yen(p.avg[0])}</td></tr></table>
      <div class="foot"><span class="muted">${p.cancel ? `Free cancellation until ${esc(p.cancel)}` : ""}${p.oneNight ? " · 1-night limit" : ""}</span>
        <span>${link ? `<a class="btn" href="${link[0]}" target="_blank" rel="noopener">${link[1]}</a> ` : ""}<a class="btn light" href="${calUrl(r, p)}" target="_blank" rel="noopener">Calendar</a></span></div></div>`;
  }

  // Lightbox: every photo of one stay (its photos, then plan room photos, deduplicated).
  const lb = $("lightbox"), lbImg = $("lb-img");
  lbImg.referrerPolicy = "no-referrer";
  let lbItems = [], lbIdx = 0, lbRid = null, touchX = null, touchY = null;
  const PHOTO_LABELS = { main: "Main", room: "Room", bath: "Bath", food: "Food" };
  function galleryItems(r) {
    const items = [], seen = new Set();
    const add = (u, label) => { const k = photoKey(u); if (!seen.has(k)) { seen.add(k); items.push({ u, k, label }); } };
    if (r.nao) { for (const u of r.photos || []) add(u, ""); return items; }
    for (const [k, label] of Object.entries(PHOTO_LABELS)) if (r.photos && r.photos[k]) add(r.photos[k], label);
    for (const u of r.more || []) add(u, "");
    for (const p of r.plans || []) if (p.photo) add(p.photo, `Room: ${p.room || p.name || ""}`);
    if (r.ext) for (const u of r.ext.photos || []) add(u, "From the stay's own site / Google");
    return items;
  }
  function openLightbox(r, key, index) {
    lbItems = galleryItems(r);
    if (!lbItems.length) return;
    lbRid = r.id;
    lbIdx = index != null ? Math.min(Math.max(0, index), lbItems.length - 1) : Math.max(0, lbItems.findIndex((it) => it.k === key));
    $("lb-title").textContent = r.name;
    lb.hidden = false;
    document.body.classList.add("lb-open");
    showLightbox();
  }
  function closeLightbox() { lb.hidden = true; document.body.classList.remove("lb-open"); lbImg.removeAttribute("src"); scheduleHash(); }
  function showLightbox() {
    const i = lbIdx, it = lbItems[i];
    lbImg.src = photo(it.u, "pictL");
    lbImg.classList.add("loading");
    const sizes = ["pict4L", "pict2L"];
    const tryNext = () => {
      const size = sizes.shift();
      if (!size) { if (i === lbIdx) lbImg.classList.remove("loading"); return; }
      const big = new Image();
      big.referrerPolicy = "no-referrer";
      big.onload = () => { if (i === lbIdx) { lbImg.src = big.src; lbImg.classList.remove("loading"); } };
      big.onerror = tryNext;
      big.src = photo(it.u, size);
    };
    tryNext();
    $("lb-cap").textContent = it.label;
    $("lb-count").textContent = `${i + 1} / ${lbItems.length}`;
    lb.classList.toggle("single", lbItems.length < 2);
    for (const d of [-1, 1]) if (lbItems.length > 1) new Image().src = photo(lbItems[(i + d + lbItems.length) % lbItems.length].u, "pict4L");
    scheduleHash();
  }
  function stepLightbox(d) {
    if (lbItems.length < 2) return;
    lbIdx = (lbIdx + d + lbItems.length) % lbItems.length;
    showLightbox();
  }
  document.addEventListener("click", (e) => {
    const img = e.target.closest && e.target.closest("img[data-ph]");
    if (!img || lb.contains(img)) return;
    const r = byId(img.dataset.rid);
    if (r) { e.preventDefault(); e.stopPropagation(); openLightbox(r, img.dataset.ph); }
  }, true);
  lb.addEventListener("click", (e) => {
    const act = e.target.closest("[data-lb]");
    if (act) { const a = act.dataset.lb; if (a === "close") closeLightbox(); else stepLightbox(a === "next" ? 1 : -1); return; }
    if (e.target === lb || e.target.classList.contains("lb-stage")) closeLightbox();
  });
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) stepLightbox(dx < 0 ? 1 : -1);
  });

  // Filters
  $("types").innerHTML = Object.entries(TYPES).filter(([k]) => DATA.some((r) => r.type === k))
    .map(([k, l]) => `<label class="chip s-${k}"><input type="checkbox" value="${k}" checked><span>${l}</span></label>`).join("");
  function renderLegend() {
    const items = state.colorBy === "price" ? BANDS.map(([, c, l]) => [c, l])
      : Object.entries(TYPES).filter(([k]) => DATA.some((r) => r.type === k)).map(([k, l]) => [typeColor(k), l]);
    $("legend").innerHTML = items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("") +
      (map.hasLayer(stations) ? '<span><span class="lg-stn"></span>Station / port</span>' : "") +
      '<span><i style="background:#6b7280"></i>Full (Jalan; also Rakuten Travel and Trip.com outside Naoshima)</span>' +
      (map.hasLayer(naoLayer) && NAO_PINS.length ? '<span><i style="background:#7c3aed"></i>Naoshima, not on Jalan</span>' : "") +
      `<span>Pin: cheapest ${state.range === "full" ? "27+28 avg" : "night"} · rating${state.range === "any" ? " · nights free if not all" : ""}</span>`;
  }
  function syncLabels() {
    $("budget-val").textContent = state.budget >= BUDGET_MAX ? "any" : yen(state.budget);
    $("rating-val").textContent = state.rating <= 3 ? "any" : state.rating.toFixed(1) + "+";
    $("dist-val").textContent = state.dist >= DIST_MAX ? "any" : `≤ ${state.dist.toLocaleString("en-US")} m (≈ ${walkMin(state.dist)} min)`;
  }
  function readControls() {
    state.budget = Number($("budget").value);
    state.rating = Number($("rating").value);
    state.dist = Number($("dist").value);
    state.range = document.querySelector("input[name=range]:checked").value;
    state.breakfast = $("breakfast").checked;
    state.privBath = $("privbath").checked;
    state.pubBath = $("pubbath").checked;
    state.cities = new Set([...document.querySelectorAll("#cities input:checked")].map((i) => i.value));
    state.types = new Set([...document.querySelectorAll("#types input:checked")].map((i) => i.value));
    state.area = "";
    state.q = $("q").value.trim();
    state.colorBy = $("colorby").value;
    syncLabels();
  }
  function writeControls(s) {
    $("budget").value = s.budget; $("rating").value = s.rating; $("dist").value = s.dist;
    document.querySelector(`input[name=range][value="${s.range}"]`).checked = true;
    $("breakfast").checked = s.breakfast; $("privbath").checked = s.privBath; $("pubbath").checked = s.pubBath;
    document.querySelectorAll("#cities input").forEach((i) => { i.checked = s.cities.includes(i.value); });
    document.querySelectorAll("#types input").forEach((i) => { i.checked = s.types.includes(i.value); });
    $("q").value = s.q; $("colorby").value = s.colorBy;
  }
  let timer = 0;
  const onChange = () => { readControls(); clearTimeout(timer); timer = setTimeout(() => { apply(); scheduleHash(); }, 16); };
  map.on("overlayadd overlayremove", (e) => { if (e.layer === stations || e.layer === naoLayer) { drawRings(); renderLegend(); } if (e.layer === unoLayer || e.layer === onsenLayer) apply(); scheduleHash(); });

  // Shareable URL state: #map=<zoom>/<lat>/<lng>&r=<yadNo>&photo=<index> plus any non-default filters.
  let hashTimer = 0, lastHash = null;
  function hashString() {
    const c = map.getCenter(), parts = [`map=${map.getZoom()}/${c.lat.toFixed(5)}/${c.lng.toFixed(5)}`];
    const rid = activeId || (!lb.hidden ? lbRid : null);
    if (rid) parts.push(`r=${rid}`);
    if (rid && !lb.hidden && lbRid === rid) parts.push(`photo=${lbIdx}`);
    if (state.range !== DEFAULTS.range) parts.push(`nights=${state.range}`);
    if (state.budget !== DEFAULTS.budget) parts.push(`budget=${state.budget}`);
    if (state.dist !== DEFAULTS.dist) parts.push(`dist=${state.dist}`);
    if (state.rating > DEFAULTS.rating) parts.push(`minr=${state.rating}`);
    if (state.breakfast) parts.push("bf=1");
    if (state.privBath) parts.push("pbath=1");
    if (state.pubBath) parts.push("pubbath=1");
    if (state.cities.size !== DEFAULTS.cities.length) parts.push(`city=${[...state.cities].join(",")}`);
    if (state.types.size !== document.querySelectorAll("#types input").length) parts.push(`type=${[...state.types].join(",")}`);
    if (state.area) parts.push(`area=${encodeURIComponent(state.area)}`);
    if (state.q) parts.push(`q=${encodeURIComponent(state.q)}`);
    if (state.colorBy !== DEFAULTS.colorBy) parts.push(`color=${state.colorBy}`);
    if (!map.hasLayer(stations)) parts.push("stations=0");
    if (!map.hasLayer(trip)) parts.push("trip=0");
    if (!map.hasLayer(naoLayer)) parts.push("nao=0");
    if (!map.hasLayer(kapLayer)) parts.push("kap=0");
    if (!map.hasLayer(shopLayer)) parts.push("shops=0");
    if (!map.hasLayer(denimLayer)) parts.push("denim=0");
    if (hourDay !== hourDayDefault) parts.push(`hday=${hourDay}`);
    if (openShop) parts.push(`shop=${encodeURIComponent(openShop)}`);
    if (UNO.length && !map.hasLayer(unoLayer)) parts.push("uno=0");
    if (ONSEN.stays.length && !map.hasLayer(onsenLayer)) parts.push("onsen=0");
    if (tab !== "plan") parts.push(`tab=${tab}`);
    if (baseKey !== DEFAULT_BASE) parts.push(`base=${baseKey}`);
    return parts.join("&");
  }
  function writeHash(push) {
    clearTimeout(hashTimer);
    const h = hashString();
    if (!push && h === lastHash) return;
    lastHash = h;
    try { history[push ? "pushState" : "replaceState"]({ stayMap: 1 }, "", "#" + h); } catch { location.replace("#" + h); }
  }
  function scheduleHash() { clearTimeout(hashTimer); hashTimer = setTimeout(() => writeHash(false), 300); }
  function applyHash(initial, panelOnly) {
    const h = location.hash.replace(/^#/, "");
    if (!initial && h === lastHash) return;
    clearTimeout(hashTimer);
    const P = new URLSearchParams(h), s = { ...DEFAULTS };
    if (panelOnly) {
      const r = [...DATA, ...NAO].find((x) => x.id === P.get("r") && x.lat != null);
      if (r) openPanel(r, true); else if (!panel.hidden) closePanel(true);
      const ph = parseInt(P.get("photo"), 10);
      if (r && Number.isInteger(ph)) openLightbox(r, null, ph); else if (!lb.hidden) closeLightbox();
      writeHash(false);
      return;
    }
    if (RANGE_IDX[P.get("nights")]) s.range = P.get("nights");
    if (Number(P.get("budget")) > 0) s.budget = Number(P.get("budget"));
    if (Number(P.get("dist")) > 0) s.dist = Number(P.get("dist"));
    if (Number(P.get("minr")) > 0) s.rating = Number(P.get("minr"));
    s.breakfast = P.get("bf") === "1";
    s.privBath = P.get("pbath") === "1";
    s.pubBath = P.get("pubbath") === "1";
    if (P.has("city")) s.cities = P.get("city").split(",");
    if (P.has("type")) s.types = P.get("type").split(",").filter((x) => TYPES[x]);
    if (areas.includes(P.get("area"))) s.area = P.get("area");
    s.q = P.get("q") || "";
    if (P.get("color") === "price") s.colorBy = "price";
    writeControls(s);
    readControls();
    setBase(baseTokens[P.get("base")] ? P.get("base") : DEFAULT_BASE);
    if ((P.get("stations") === "0") === map.hasLayer(stations)) map.hasLayer(stations) ? map.removeLayer(stations) : map.addLayer(stations);
    if ((P.get("trip") === "0") === map.hasLayer(trip)) map.hasLayer(trip) ? map.removeLayer(trip) : map.addLayer(trip);
    setTab(P.get("tab") === "stays" ? "stays" : "plan");
    if ((P.get("nao") === "0") === map.hasLayer(naoLayer)) map.hasLayer(naoLayer) ? map.removeLayer(naoLayer) : map.addLayer(naoLayer);
    for (const [k, l] of [["kap", kapLayer], ["shops", shopLayer], ["denim", denimLayer], ...(UNO.length ? [["uno", unoLayer]] : []), ...(ONSEN.stays.length ? [["onsen", onsenLayer]] : [])]) if ((P.get(k) === "0") === map.hasLayer(l)) map.hasLayer(l) ? map.removeLayer(l) : map.addLayer(l);
    if ((P.get("hday") || hourDayDefault) !== hourDay) setHourDay(P.get("hday") || hourDayDefault, true);
    syncShopLegend();
    const r = [...DATA, ...NAO].find((x) => x.id === P.get("r") && x.lat != null);
    activeId = r ? r.id : null;
    apply();
    const v = (P.get("map") || "").split("/").map(Number), hasView = v.length === 3 && v.every(Number.isFinite);
    // #shop=<id> (from the shop spreadsheet / item list): centre on that shop and open its popup.
    const sp = P.get("shop") && (shopPins.find((p) => p.s.id === P.get("shop")) || denimPins.find((p) => "den-" + p.i === P.get("shop")));
    if (hasView) map.setView([v[1], v[2]], v[0], { animate: false });
    else if (sp) map.setView(sp.m.getLatLng(), 17, { animate: false });
    else if (initial && located.length) map.fitBounds(L.latLngBounds(located.map((x) => [x.lat, x.lng])).pad(0.05), fitOpts());
    if (r) openPanel(r, true); else if (!panel.hidden) closePanel(true);
    const ph = parseInt(P.get("photo"), 10);
    if (r && Number.isInteger(ph)) openLightbox(r, null, ph); else if (!lb.hidden) closeLightbox();
    if (sp && !(sp.m.isPopupOpen && sp.m.isPopupOpen())) {
      const layer = sp.s ? (sp.s.kap ? kapLayer : shopLayer) : denimLayer;
      if (!map.hasLayer(layer)) { map.addLayer(layer); syncShopLegend(); }
      if (window.innerWidth < 640 && !$("filters").classList.contains("collapsed")) { $("filters").classList.add("collapsed"); $("filters-toggle").textContent = "+"; }
      setTimeout(() => {
        sp.m.openPopup();
        // popups can be taller than a phone screen: once auto-pan is done, keep the popup's top clear of the title box
        setTimeout(() => {
          const el = sp.m.getPopup() && sp.m.getPopup().getElement(); if (!el || window.innerWidth >= 700) return; // wide screens: the panel is a sidebar
          const top0 = map.getContainer().getBoundingClientRect().top;
          const top = el.getBoundingClientRect().top - top0, want = $("filters").getBoundingClientRect().bottom - top0 + 8;
          if (top < want) map.panBy([0, top - want], { animate: false });
        }, 450);
      }, 60);
    }
    writeHash(false);
  }
  async function copyLink(btn) {
    writeHash(false);
    const url = location.href;
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: url });
      ta.style.cssText = "position:fixed;top:0;opacity:0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    if (!ok) { window.prompt("Copy this link:", url); return; }
    const old = btn.textContent;
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = old; }, 1500);
  }

  const areas = AREAS;
  // Keep fitted areas clear of the plan/filters box on wide screens.
  const fitOpts = (pad = 0) => {
    const box = $("filters"), wide = window.innerWidth >= 700 && !box.classList.contains("collapsed");
    return { paddingTopLeft: [wide ? box.offsetWidth + 30 : 10, 10], paddingBottomRight: [10, 10] };
  };
  // Plan tab: day cards from trip.js. "Map" zooms to the day, "Stays" switches to the stays tab with that night's filters.
  let tab = "plan";
  function setTab(t) {
    tab = t;
    document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
    $("plan-body").hidden = t !== "plan";
    $("filters-body").hidden = t !== "stays";
  }
  const PLAN = window.PLAN || { days: [] };
  const sum = (rows) => rows.reduce((a, [, v]) => a + v, 0);
  $("plan-body").innerHTML = `<p class="intro">${esc(PLAN.intro)}</p>` + PLAN.days.map((d) => `
    <section class="day" data-day="${d.n}">
      <div class="day-head"><span class="dn">Day ${d.n}</span><b>${esc(d.date)}</b> · ${esc(d.title)}</div>
      <ol class="steps">${d.steps.map(([t, x]) => `<li><span class="t">${esc(t)}</span><span>${esc(x)}</span></li>`).join("")}</ol>
      ${d.cost ? `<details class="cost"><summary>Costs per person: <b>${yen(sum(d.cost))}</b></summary><table>${d.cost.map(([l, v]) => `<tr><td>${esc(l)}</td><td>${yen(v)}</td></tr>`).join("")}</table></details>` : ""}
      <div class="day-actions"><button class="link-btn" data-view="${d.n}">Show on map</button>
        ${d.stays ? `<button class="link-btn" data-stays="${d.n}">Stays for this night →</button>` : ""}</div>
    </section>`).join("") +
    `<details class="cost total"><summary>Trip transport + tickets per person: <b>${yen(PLAN.days.reduce((a, d) => a + sum(d.cost || []), 0))}</b></summary>
      <p class="muted">Excludes hotels and food; includes the optional Kurashiki trip. Hotels: see the Stays tab.</p></details>
    <ul class="notes">${(PLAN.notes || []).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  $("plan-body").addEventListener("click", (e) => {
    const v = e.target.closest("[data-view]"), st = e.target.closest("[data-stays]");
    const d = PLAN.days.find((x) => x.n === Number((v || st || {}).dataset?.view || (v || st || {}).dataset?.stays));
    if (!d) return;
    if (v) { map.fitBounds(d.view, fitOpts()); return; }
    const s = { ...DEFAULTS, range: d.stays.nights, cities: d.stays.areas };
    writeControls(s); readControls(); apply();
    const pts = DATA.filter((r) => r.lat != null && d.stays.areas.includes(r.city)).map((r) => [r.lat, r.lng]);
    if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.08), fitOpts());
    setTab("stays"); scheduleHash();
  });
  document.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { setTab(b.dataset.tab); scheduleHash(); }; });

  $("filters-body").addEventListener("input", onChange);
  $("filters-body").addEventListener("change", onChange);
  $("reset").onclick = () => { writeControls(DEFAULTS); onChange(); };
  $("filters-toggle").onclick = () => {
    const c = $("filters").classList.toggle("collapsed");
    $("filters-toggle").textContent = c ? "+" : "–";
    $("filters-toggle").setAttribute("aria-expanded", String(!c));
  };
  $("panel-close").onclick = () => closePanel();
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-copy]"); if (b) copyLink(b); });
  document.addEventListener("keydown", (e) => {
    if (!lb.hidden) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else return;
      e.preventDefault();
      return;
    }
    if (e.key === "Escape") { hideCardNow(); if (!panel.hidden) closePanel(); }
  });
  map.on("click zoomstart movestart", hideCardNow);
  map.on("moveend", scheduleHash);
  window.addEventListener("hashchange", () => applyHash(false));
  window.addEventListener("popstate", (e) => applyHash(false, !!(e.state && e.state.stayMap)));
  if (TOUCH && window.innerWidth < 640) { $("filters").classList.add("collapsed"); $("filters-toggle").textContent = "+"; }

  $("total").textContent = DATA.filter((r) => !r.full).length;
  const missing = DATA.length - located.length;
  if (missing) $("nocoords").textContent = `(${missing} without coordinates)`;
  applyHash(true);
})();
