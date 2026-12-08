// =====================================================================
// vista3d.js – La Cuenca de México en 3D (MapLibre GL JS + relieve AWS Terrain Tiles)
// Proyecto final · Web Mapping 2026 (MIIGAiK) · Miguel Ángel González García
// =====================================================================
const V3D = { map: null, datos: null, girando: false, cargando: null };

function cargarMapLibre() {
  if (window.maplibregl) return Promise.resolve();
  if (V3D.cargando) return V3D.cargando;
  V3D.cargando = new Promise(function (ok, mal) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
    document.head.appendChild(css);
    const js = document.createElement('script'); js.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    js.onload = ok; js.onerror = mal; document.head.appendChild(js);
  });
  return V3D.cargando;
}

function abrir3D(datos) {
  V3D.datos = datos || V3D.datos;
  let cont = document.getElementById('vista3d');
  if (!cont) {
    cont = document.createElement('div'); cont.id = 'vista3d';
    cont.innerHTML =
      '<div id="mapa3d"></div>' +
      '<div class="v3d-titulo"><b>' + T('La Cuenca de México en 3D', 'The Basin of Mexico in 3D') + '</b><span>' + T('Relieve exagerado sobre imagen satelital · susceptibilidad estimada por la IA', 'Exaggerated terrain over satellite imagery · AI-estimated susceptibility') + '</span></div>' +
      '<button class="v3d-cerrar" id="v3dCerrar" title="' + T('Cerrar (Esc)', 'Close (Esc)') + '">✕ ' + T('Cerrar 3D', 'Close 3D') + '</button>' +
      '<div class="v3d-panel' + (window.innerWidth <= 900 ? ' plegado' : '') + '" id="v3dPanel">' +
      '  <div class="v3d-fila"><button class="v3d-vuelo" id="v3dVuelo">▶ ' + T('Vuelo 3D', '3D flight') + '</button>' +
      '  <button class="v3d-mas" id="v3dMas" title="' + T('Capas y opciones', 'Layers and options') + '">' + ico('capas') + '</button></div>' +
      '  <div class="v3d-cuerpo">' +
      '  <label><input type="checkbox" id="v3dIa" checked> ' + T('Susceptibilidad (IA)', 'Susceptibility (AI)') + '</label>' +
      '  <label><input type="checkbox" id="v3dLago"> ' + T('Antiguo lago (Zona III)', 'Former lake (Zone III)') + '</label>' +
      '  <label><input type="checkbox" id="v3dEnch"> ' + T('Encharcamientos 2016–2018', 'Floodings 2016–2018') + '</label>' +
      '  <label><input type="checkbox" id="v3dSat" checked> ' + T('Imagen satelital', 'Satellite imagery') + '</label>' +
      '  <div class="v3d-exa">' + T('Exageración del relieve', 'Terrain exaggeration') + ': <b id="v3dExaV">×2.5</b><input type="range" id="v3dExa" min="1" max="5" step="0.5" value="2.5"></div>' +
      '  <div class="v3d-ley">' + [5, 4, 3, 2, 1].map(function (k) { return '<span><i style="background:' + CLASES[k][1] + '"></i>' + CLASES[k][0] + '</span>'; }).join('') + '</div>' +
      '  <p class="v3d-ayuda">' + T('Arrastra para mover · clic derecho (o Ctrl) + arrastrar para girar e inclinar · rueda para acercar. En celular: dos dedos para girar e inclinar.', 'Drag to pan · right-click (or Ctrl) + drag to rotate and tilt · wheel to zoom. On mobile: two fingers to rotate and tilt.') + '</p>' +
      '  </div></div>' +
      '<div class="v3d-texto" id="v3dTexto"></div>';
    document.body.appendChild(cont);
    document.getElementById('v3dCerrar').onclick = cerrar3D;
    document.getElementById('v3dVuelo').onclick = vuelo3D;
    document.getElementById('v3dMas').onclick = function () { document.getElementById('v3dPanel').classList.toggle('plegado'); };
  }
  cont.style.display = 'block';
  document.body.classList.add('con-3d');
  if (V3D.map) { V3D.map.resize(); return; }
  const aviso3 = document.getElementById('v3dTexto'); aviso3.textContent = T('Cargando el relieve 3D…', 'Loading 3D terrain…'); aviso3.style.opacity = 1;
  cargarMapLibre().then(iniciarMapa3D).catch(function () { aviso3.textContent = T('No se pudo cargar la librería 3D. Revisa tu conexión.', 'The 3D library could not load. Check your connection.'); });
}

function iniciarMapa3D() {
  const d = V3D.datos;
  const color = ['match', ['get', 'c'], 1, CLASES[1][1], 2, CLASES[2][1], 3, CLASES[3][1], 4, CLASES[4][1], CLASES[5][1]];
  let map = V3D.map = new maplibregl.Map({
    container: 'mapa3d', antialias: true, maxPitch: 80, attributionControl: false,
    center: [-99.13, 19.36], zoom: 10.2, pitch: 62, bearing: -25,
    style: {
      version: 8,
      sources: {
        sat: { type: 'raster', tileSize: 256, maxzoom: 18, attribution: T('Imágenes', 'Imagery') + ': Esri, Maxar, Earthstar Geographics',
               tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] },
        gris: { type: 'raster', tileSize: 256, maxzoom: 16, attribution: 'Base: Esri, HERE, Garmin, © OpenStreetMap',
                tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'] },
        dem: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: T('Relieve', 'Terrain') + ': AWS Terrain Tiles (Mapzen)',
               tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'] },
        ia: { type: 'geojson', data: d.ia },
        lago: { type: 'geojson', data: d.lago },
        ench: { type: 'geojson', data: d.ench },
        alc: { type: 'geojson', data: d.alc }
      },
      layers: [
        { id: 'fondo', type: 'background', paint: { 'background-color': '#0b1d26' } },
        { id: 'gris', type: 'raster', source: 'gris', layout: { visibility: 'none' } },
        { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.25, 'raster-brightness-max': 0.92 } },
        { id: 'sombras', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#0b1d26' } },
        { id: 'lago', type: 'fill', source: 'lago', layout: { visibility: 'none' }, paint: { 'fill-color': '#2f7fc1', 'fill-opacity': 0.6 } },
        { id: 'ia', type: 'fill', source: 'ia', paint: { 'fill-color': color, 'fill-opacity': ['match', ['get', 'c'], 1, 0.25, 2, 0.5, 0.82] } },
        { id: 'alc', type: 'line', source: 'alc', paint: { 'line-color': '#ffffff', 'line-width': 1.2, 'line-opacity': 0.8, 'line-dasharray': [3, 2] } },
        { id: 'ench', type: 'circle', source: 'ench', layout: { visibility: 'none' },
          paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2, 14, 5], 'circle-color': '#e4572e', 'circle-stroke-color': '#fff', 'circle-stroke-width': 0.8 } }
      ],
      terrain: { source: 'dem', exaggeration: 2.5 },
      sky: { 'sky-color': '#7fb3d5', 'horizon-color': '#d6e6f0', 'fog-color': '#d6e6f0', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.2 }
    }
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
  map.addControl(new maplibregl.FullscreenControl({ container: document.getElementById('vista3d') }), 'top-right');
  map.on('load', function () {
    texto3D(T('Arrastra con clic derecho para girar la cuenca. O pulsa ▶ Vuelo 3D.', 'Right-click and drag to rotate the basin. Or press ▶ 3D flight.'), 5000);
  });
  map.on('click', 'ia', function (e) {
    const p = e.features[0].properties, cl = CLASES[p.c];
    new maplibregl.Popup({ closeButton: true, maxWidth: '260px' }).setLngLat(e.lngLat)
      .setHTML('<div class="popup"><h3>' + T('Susceptibilidad', 'Susceptibility') + ': <span class="clase" style="background:' + cl[1] + ';color:' + (p.c >= 3 ? '#fff' : '#333') + '">' + cl[0] + '</span></h3>' +
               T('Probabilidad estimada por la IA', 'AI-estimated probability') + ': <b>' + p.p + ' %</b><br>' + (p.a || '') + '<br>' + T('Altitud', 'Elevation') + ': ' + p.e + ' m' +
               (+p.n ? '<br><b>' + p.n + '</b> ' + T('encharcamiento(s) reportado(s)', 'reported flooding(s)') : '') + '</div>').addTo(map);
  });
  map.on('mouseenter', 'ia', function () { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'ia', function () { map.getCanvas().style.cursor = ''; });
  map.on('mousedown', function () { V3D.girando = false; });
  function vis(id, on) { map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }
  document.getElementById('v3dIa').onchange = function () { vis('ia', this.checked); };
  document.getElementById('v3dLago').onchange = function () { vis('lago', this.checked); };
  document.getElementById('v3dEnch').onchange = function () { vis('ench', this.checked); };
  document.getElementById('v3dSat').onchange = function () { vis('sat', this.checked); vis('gris', !this.checked); };
  document.getElementById('v3dExa').oninput = function () {
    map.setTerrain({ source: 'dem', exaggeration: +this.value });
    document.getElementById('v3dExaV').textContent = '×' + this.value;
  };
}

function texto3D(html, ms) {
  const t = document.getElementById('v3dTexto'); if (!t) return;
  t.innerHTML = html; t.style.opacity = 1;
  clearTimeout(t._tm); if (ms) t._tm = setTimeout(function () { t.style.opacity = 0; }, ms);
}

// Vuelo de cámara: las sierras, la "tina" del antiguo lago y el centro de la ciudad
function vuelo3D() {
  const map = V3D.map; if (!map) return;
  const chk = function (id, v) { let c = document.getElementById(id); if (c.checked !== v) { c.checked = v; c.onchange(); } };
  const pasos = [
    function () { chk('v3dLago', false); chk('v3dEnch', false); chk('v3dIa', true);
      texto3D(T('<b>Las sierras rodean la cuenca.</b> Al poniente y al sur, el relieve sube a más de 3,000 m. El agua de lluvia baja hacia el centro.', '<b>Mountains surround the basin.</b> To the west and south the terrain rises above 3,000 m. Rainwater flows down toward the center.'));
      map.flyTo({ center: [-99.27, 19.25], zoom: 10.6, pitch: 70, bearing: 40, duration: 6000, essential: true }); return 7000; },
    function () { chk('v3dLago', true);
      texto3D(T('<b>El fondo es plano: era un lago.</b> La cuenca no tiene salida natural; la ciudad creció sobre el antiguo lago (azul).', '<b>The floor is flat: it was a lake.</b> The basin has no natural outlet; the city grew over the former lake (blue).'));
      map.flyTo({ center: [-99.06, 19.40], zoom: 10.4, pitch: 60, bearing: -30, duration: 6000, essential: true }); return 7500; },
    function () { chk('v3dLago', false); chk('v3dEnch', true);
      texto3D(T('<b>Ahí se junta el agua.</b> Las celdas oscuras (IA) y los encharcamientos (rojo) se concentran en la parte baja y plana.', '<b>That is where water pools.</b> Dark cells (AI) and floodings (red) concentrate in the low, flat part.'));
      map.flyTo({ center: [-99.12, 19.41], zoom: 12.3, pitch: 72, bearing: 15, duration: 6000, essential: true }); return 7500; },
    function () {
      texto3D(T('<b>Del valle a la calle.</b> A esta escala el riesgo sigue las avenidas: el asfalto conduce el agua hacia los puntos bajos.', '<b>From valley to street.</b> At this scale risk follows the avenues: asphalt carries water to the low spots.'), 6500);
      map.flyTo({ center: [-99.10, 19.405], zoom: 14, pitch: 75, bearing: 60, duration: 6000, essential: true }); return 7000; },
    function () { chk('v3dEnch', false);
      map.flyTo({ center: [-99.13, 19.36], zoom: 10.2, pitch: 62, bearing: -25, duration: 5000, essential: true }); return 0; }
  ];
  let i = 0; clearTimeout(V3D.tmVuelo);
  (function sig() { if (i >= pasos.length || !V3D.map) return; const ms = pasos[i++](); if (ms) V3D.tmVuelo = setTimeout(sig, ms); })();
}

function cerrar3D() {
  clearTimeout(V3D.tmVuelo);
  const c = document.getElementById('vista3d'); if (c) c.style.display = 'none';
  document.body.classList.remove('con-3d');
  if (document.fullscreenElement) document.exitFullscreen();
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('con-3d')) { cerrar3D(); e.stopImmediatePropagation(); } }, true);
