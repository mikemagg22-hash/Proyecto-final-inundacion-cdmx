// =====================================================================
// comun.js – funciones compartidas por las 3 páginas del sitio
// Proyecto final · Web Mapping 2026 (MIIGAiK) · Miguel Ángel González García
// =====================================================================

// ---------- Idioma (ES / EN): se elige con el botón del menú y se recuerda entre páginas ----------
const LANG = document.documentElement.getAttribute('data-lang') || 'es';
function T(es, en) { return LANG === 'en' ? en : es; }
function cambiarIdioma() {
  try { localStorage.setItem('lang', LANG === 'en' ? 'es' : 'en'); } catch (e) {}
  location.href = location.href.replace(/[?&]lang=\w+/, '');
}


// ---------- Íconos de línea (estilo Lucide, SVG en línea; no dependen del sistema como los emojis) ----------
const ICO_P = {
  expandir: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  regla: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  olas: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  montana: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  ubicar: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M21 14v.01M14 21h.01M17 21h4v-4"/>',
  capas: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  enlace: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  diana: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  barras: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
  mapa: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
  cerebro: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18z"/><path d="M12 5v13"/>',
  play: '<path d="M6 3l14 9-14 9z" fill="currentColor"/>',
  descargar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>'
};
function ico(n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICO_P[n] || '') + '</svg>'; }

const CLASES = { 1: [T('Muy baja', 'Very low'), '#ffffcc'], 2: [T('Baja', 'Low'), '#a1dab4'], 3: [T('Media', 'Medium'), '#41b6c4'], 4: [T('Alta', 'High'), '#2c7fb8'], 5: [T('Muy alta', 'Very high'), '#253494'] };
const ATLAS_EN = { 'Muy Bajo': 'Very low', 'Bajo': 'Low', 'Medio': 'Medium', 'Alto': 'High', 'Muy Alto': 'Very high' };
function nomAtlas(k) { return LANG === 'en' ? (ATLAS_EN[k] || k) : k; }
const BASE_GRIS = T('Gris claro (Esri)', 'Light gray (Esri)'), BASE_OSM = 'OpenStreetMap';
const ATLAS = { 'Muy Bajo': '#fee5d9', 'Bajo': '#fcae91', 'Medio': '#fb6a4a', 'Alto': '#de2d26', 'Muy Alto': '#a50f15' };
const COL_ANIO = { 2016: '#111111', 2017: '#555555', 2018: '#999999' };

function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }

// ---------- Mapas base ----------
function mapasBase() {
  return {
    [BASE_GRIS]: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxNativeZoom: 16, maxZoom: 19, attribution: 'Base: Esri, HERE, Garmin, © OpenStreetMap contributors' }),
    'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }),
    [T('Satélite (Esri)', 'Satellite (Esri)')]: L.tileLayer('https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/WMTS/tile/1.0.0/World_Imagery/default/default028mm/{z}/{y}/{x}.jpg', {
      maxZoom: 19, attribution: T('Imágenes', 'Imagery') + ': Esri, Maxar, Earthstar Geographics' })
  };
}

function crearMapa(id, centro, zoom) {
  const map = L.map(id, { preferCanvas: true }).setView(centro || [19.39, -99.13], zoom || 11);
  L.control.scale({ imperial: false }).addTo(map);
  controlPantallaCompleta(map);
  controlMedicion(map);
  // La etiqueta del mapa se oculta mientras hay una ventana emergente abierta
  map.on('popupopen', function () { map.getContainer().classList.add('con-ficha'); let e = map.getContainer().querySelector('.etiqueta-mapa'); if (e) e.style.display = 'none'; });
  map.on('popupclose', function () { map.getContainer().classList.remove('con-ficha'); const e = map.getContainer().querySelector('.etiqueta-mapa'); if (e) e.style.display = ''; });
  return map;
}

// ---------- Capas temáticas (fábricas) ----------
function capaSusceptibilidad(data, onClick, filtro) {
  if (data.features.length && data.features[0].properties._i == null) data.features.forEach(function (f, i) { f.properties._i = i; });
  cargarShap(); cargarConf();
  return L.geoJSON(data, {
    filter: filtro,
    style: function (f) { return { stroke: false, fillColor: CLASES[f.properties.c][1], fillOpacity: f.properties.c === 1 ? 0.35 : 0.75 }; },
    onEachFeature: function (f, l) { if (onClick) l.on('click', function (e) { onClick(f.properties, e.latlng, null, l); }); }
  });
}
function capaAtlas(data) {
  return L.geoJSON(data, {
    style: function (f) { return { color: '#666', weight: 0.3, fillColor: ATLAS[f.properties.INUNDACION] || '#ccc', fillOpacity: 0.7 }; },
    onEachFeature: function (f, l) { l.bindPopup('<b>' + T('Atlas de Riesgos CDMX', 'Mexico City Risk Atlas') + '</b><br>' + T('Peligro por inundación (AGEB)', 'Flood hazard (census tract)') + ': <b>' + nomAtlas(f.properties.INUNDACION) + '</b><br>' + (f.properties.ALCALDIA || '')); }
  });
}
function capaRios(data) {
  return L.geoJSON(data, {
    style: function (f) { return { color: '#1f78d1', weight: f.properties.CONDICION === 'PERENNE' ? 2.4 : 1.3, opacity: 0.9 }; },
    onEachFeature: function (f, l) { let cond = (f.properties.CONDICION || '').toLowerCase(); if (LANG === 'en') cond = { perenne: 'perennial', intermitente: 'intermittent' }[cond] || cond;
      l.bindTooltip((f.properties.NOMBRE || T('Corriente sin nombre', 'Unnamed stream')) + ' (' + cond + ')'); }
  });
}
function capaDesniveles(data) {
  return L.geoJSON(data, { style: { color: '#e4572e', weight: 4, opacity: 0.95 } }).bindTooltip(T('Paso a desnivel / vialidad deprimida (OSM)', 'Underpass / depressed road (OSM)'));
}
function capaEncharcamientos(data, filtro) {
  return L.geoJSON(data, {
    filter: filtro,
    pointToLayer: function (f, ll) {
      return L.circleMarker(ll, { radius: 3, color: '#fff', weight: 0.7, fillColor: COL_ANIO[f.properties.anio] || '#000', fillOpacity: 0.85 });
    },
    onEachFeature: function (f, l) {
      let p = f.properties;
      l.bindPopup('<b>' + T('Encharcamiento reportado', 'Reported flooding') + ' (' + p.anio + ')</b><br>' + (p.f ? p.f + '<br>' : '') + (p.calle || '') +
                  '<br>' + T('Col. ', 'Neighborhood: ') + (p.col || '–') + ', ' + (p.alc || ''));
    }
  });
}
function capaAlcaldias(data) {
  // Solo contorno y sin interacción, para no tapar los clics sobre las celdas
  return L.geoJSON(data, { style: { color: '#0b3954', weight: 1.6, fill: false, dashArray: '5,4' }, interactive: false });
}
const ESTAD_ALC = {};
function htmlAlcaldia(nombre) {
  const p = ESTAD_ALC[nombre]; if (!p) return '';
  return '<div class="alc-resumen">' + T('<b>Alcaldía ' + p.nombre + '</b>: ' + p.ench + ' encharcamientos en su zona urbana analizada (2016–2018) · ' + p.alta + ' % de su área urbana en clase Alta o Muy alta.',
    '<b>' + p.nombre + ' borough</b>: ' + p.ench + ' floodings in its analyzed urban area (2016–2018) · ' + p.alta + ' % of its urban area in High or Very high class.') + '</div>';
}

// ---------- Leyenda dinámica: muestra solo las capas encendidas ----------
const DEF_LEYENDA = {
  ia: function () { return '<h4>' + T('Susceptibilidad (IA)', 'Susceptibility (AI)') + '</h4>' + [5, 4, 3, 2, 1].map(function (k) { return '<i style="background:' + CLASES[k][1] + '"></i>' + CLASES[k][0] + ' <span class="ley-frec">' + FREC_CLASE[k] + ' %</span>'; }).join('<br>') +
    '<div class="ley-nota">' + T('% de celdas con reportes en cada clase (validación espacial; azar: 4.9 %)', '% of cells with reports in each class (spatial validation; random: 4.9 %)') + '</div>'; },
  atlas: function () { return '<h4>' + T('Atlas: peligro por inundación', 'Atlas: flood hazard') + '</h4>' + ['Muy Alto', 'Alto', 'Medio', 'Bajo', 'Muy Bajo'].map(function (k) { return '<i style="background:' + ATLAS[k] + '"></i>' + nomAtlas(k); }).join('<br>'); },
  conf: function () { return '<h4>' + T('Confianza de la IA', 'AI confidence') + '</h4>' + [0, 1, 2].map(function (k) { return '<i style="background:' + CONF_COL[k] + '"></i>' + CONF_NOM()[k]; }).join('<br>') +
    '<div class="ley-nota">' + T('Acuerdo entre los 1000 árboles', 'Agreement among the 1000 trees') + '</div>'; },
  ench: function () { return '<h4>' + T('Encharcamientos reportados', 'Reported floodings') + '</h4>' + [2016, 2017, 2018].map(function (a) { return '<i class="pt" style="background:' + COL_ANIO[a] + '"></i>' + a; }).join('<br>'); },
  rios: function () { return '<i class="ln"></i>' + T('Río o canal', 'River or canal'); },
  desn: function () { return '<i class="ln des"></i>' + T('Paso a desnivel', 'Underpass'); },
  alc: function () { return '<i class="ln alc"></i>' + T('Límite de alcaldía', 'Borough boundary'); },
  lago: function () { return '<h4>' + T('Antes: carta de 1862', 'Then: 1862 map') + '</h4><i style="background:rgba(47,127,193,.35);border:1.5px dashed #0d4f8b"></i>' + T('Antiguo lago (Zona III lacustre)', 'Former lake (Zone III lakebed)') +
    '<div class="ley-nota">' + T('Carta hidrográfica del Valle de México, 1862 (Díaz Covarrubias). Georreferenciada por Harvard; error medio ≈ 336 m.', 'Hydrographic map of the Valley of Mexico, 1862 (Díaz Covarrubias). Georeferenced by Harvard; mean error ≈ 336 m.') + '</div>'; },
  relieve: function () { return '<h4>' + T('Relieve (MDT 30 m): pendiente', 'Terrain (30 m DEM): slope') + '</h4>' + [['#f6f3e6', '< 2°', T('plano (fondo del antiguo lago)', 'flat (former lakebed)')], ['#e6dab0', '2–5°', ''], ['#d0ac70', '5–15°', ''], ['#a67446', '15–30°', ''], ['#704830', '> 30°', T('sierras', 'ranges')]].map(function (c) { return '<i style="background:' + c[0] + '"></i>' + c[1] + (c[2] ? ' · ' + c[2] : ''); }).join('<br>') +
    '<div class="ley-nota">' + T('Con sombreado: el agua escurre de las sierras al fondo plano.', 'With hillshade: water runs from the ranges to the flat floor.') + '</div>'; }
};
function leyendaDinamica(map, capas, pos) {
  let ctl = L.control({ position: pos || 'bottomright' }), div;
  let cuerpo;
  ctl.onAdd = function () {
    div = L.DomUtil.create('div', 'leyenda' + (window.innerWidth <= 900 ? ' plegada' : ''));
    const tit = L.DomUtil.create('div', 'ley-tit', div); tit.innerHTML = ico('capas') + ' ' + T('Leyenda', 'Legend') + ' <span class="flecha"></span>';
    cuerpo = L.DomUtil.create('div', 'ley-cuerpo', div);
    L.DomEvent.on(tit, 'click', function () { div.classList.toggle('plegada'); });
    L.DomEvent.disableClickPropagation(div); L.DomEvent.disableScrollPropagation(div);
    actualizar(); return div;
  };
  function actualizar() {
    if (!cuerpo) return;
    const partes = [];
    Object.keys(capas).forEach(function (k) { if (capas[k] && map.hasLayer(capas[k]) && DEF_LEYENDA[k]) partes.push('<div class="ley-bloque">' + DEF_LEYENDA[k]() + '</div>'); });
    cuerpo.innerHTML = partes.join('') || '<i>' + T('Sin capas temáticas activas', 'No thematic layers on') + '</i>';
  }
  map.on('layeradd layerremove', actualizar);
  ctl.addTo(map);
  return actualizar;
}

// ---------- Botón de pantalla completa ----------
function controlPantallaCompleta(map) {
  let c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    let a = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    a.href = '#'; a.title = T('Pantalla completa', 'Full screen'); a.innerHTML = ico('expandir');
    L.DomEvent.on(a, 'click', function (e) {
      L.DomEvent.preventDefault(e);
      let el = map.getContainer();
      if (!document.fullscreenElement) (el.requestFullscreen ? el.requestFullscreen() : null);
      else document.exitFullscreen();
    });
    return a;
  };
  c.addTo(map);
  document.addEventListener('fullscreenchange', function () { setTimeout(function () { map.invalidateSize(); }, 200); });
}

// ---------- Botón "mi ubicación" ----------
function controlUbicacion(map, alEncontrar) {
  let c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    let a = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    a.href = '#'; a.title = T('Ir a mi ubicación', 'Go to my location'); a.innerHTML = ico('ubicar');
    L.DomEvent.on(a, 'click', function (e) { L.DomEvent.preventDefault(e); map.locate({ setView: true, maxZoom: 16 }); });
    return a;
  };
  c.addTo(map);
  map.on('locationfound', function (e) { if (alEncontrar) alEncontrar(e.latlng); });
  map.on('locationerror', function () { alert(T('No fue posible obtener tu ubicación.', 'Your location could not be obtained.')); });
}

// ---------- Aviso de carga ----------
function aviso(map, texto) {
  let d = L.DomUtil.create('div', 'cargando', map.getContainer());
  d.textContent = texto; return d;
}

// ---------- Ficha de una celda (índice de susceptibilidad, factores y lluvia NASA POWER) ----------
let MODELO = null;
// Índice de susceptibilidad (0–100): salida del Random Forest entrenado con clases balanceadas. No es una probabilidad calibrada.
// Frecuencia real: % de celdas de cada clase con encharcamientos reportados, en validación cruzada espacial (procesamiento/14_validacion_extra.py).
const FREC_CLASE = { 1: 1.6, 2: 5.4, 3: 8.5, 4: 12.0, 5: 21.3 };
function htmlFrec(c) { return FREC_CLASE[c] != null ? '<br><span class="nota-c" style="display:inline">' + T('En esta clase, el ' + FREC_CLASE[c] + ' % de las celdas tuvo reportes (azar: 4.9 %)', 'In this class, ' + FREC_CLASE[c] + ' % of cells had reports (random: 4.9 %)') + '</span>' : ''; }
// ---------- IA explicable: contribución real de cada variable (SHAP, calculado en Python) ----------
let SHAP = null, _shapProm = null;
const NOM_VAR = LANG === 'en' ? { elev: 'Elevation', pend: 'Slope', tpi: 'Topographic position (TPI)', logacc: 'Flow accumulation', twi: 'Wetness index (TWI)',
  hand: 'Height above drainage', depresion: 'Terrain depression', dist_rio: 'Closeness to river/canal', dist_agua: 'Closeness to water body',
  zona_geo: 'Geotechnical zone', lluvia_temp: 'Rainy-season rainfall', hundimiento: 'Land subsidence', dist_via: 'Closeness to main road',
  dens_vial: 'Main-road density', dist_desnivel: 'Closeness to underpass' } :
  { elev: 'Altitud', pend: 'Pendiente', tpi: 'Posición en el relieve (TPI)', logacc: 'Acumulación de flujo', twi: 'Índice de humedad (TWI)',
  hand: 'Altura sobre el drenaje', depresion: 'Depresión del terreno', dist_rio: 'Cercanía a río o canal', dist_agua: 'Cercanía a cuerpo de agua',
  zona_geo: 'Zona geotécnica', lluvia_temp: 'Lluvia de temporada', hundimiento: 'Hundimiento del suelo', dist_via: 'Cercanía a vialidad primaria',
  dens_vial: 'Densidad de avenidas', dist_desnivel: 'Cercanía a paso a desnivel' };

// ---------- Confianza del modelo: desacuerdo entre los 1000 árboles del Random Forest ----------
let CONF = null, _confProm = null, CONF_COL = ['#54278f', '#9e9ac8', '#f2f0f7'];
function CONF_NOM() { return [T('Alta', 'High'), T('Media', 'Medium'), T('Baja', 'Low')]; }
function cargarConf() {
  if (!_confProm) _confProm = getJSON('data/confianza.json').then(function (j) { CONF = j; return j; }).catch(function () { return null; });
  return _confProm;
}
function claseConf(i) { let d = CONF.de[i] / 10; return d < CONF.cortes_pp[0] ? 0 : (d < CONF.cortes_pp[1] ? 1 : 2); }
function capaConfianza(data) {
  return L.geoJSON(data, {
    style: function (f) { let k = CONF ? claseConf(f.properties._i) : 1; return { stroke: false, fillColor: CONF_COL[k], fillOpacity: 0.85 }; },
    onEachFeature: function (f, l) { l.on('click', function (e) { let i = f.properties._i;
      L.popup().setLatLng(e.latlng).setContent('<div class="popup"><h3>' + T('Confianza de la IA', 'AI confidence') + ': ' + CONF_NOM()[claseConf(i)] + '</h3>' +
        T('Índice de susceptibilidad', 'Susceptibility index') + ': <b>' + f.properties.p + '</b> / 100<br>' + T('El 80 % de los árboles dio entre', '80 % of the trees gave between') + ' <b>' + CONF.q10[i] + '</b> ' + T('y', 'and') + ' <b>' + CONF.q90[i] + '</b>' +
        '<br>' + T('Desacuerdo (desv. estándar)', 'Disagreement (std. dev.)') + ': ' + (CONF.de[i] / 10).toFixed(1) + ' ' + T('puntos', 'points') + '</div>').openOn(l._map); }); }
  });
}
function cargarShap() {
  if (!_shapProm) _shapProm = getJSON('data/shap.json').then(function (j) { SHAP = j; return j; }).catch(function () { return null; });
  return _shapProm;
}
function aportes(p) {   // {var: puntos del índice} de la celda
  if (!SHAP || p._i == null || !SHAP.v[p._i]) return null;
  const o = {}; SHAP.vars.forEach(function (k, j) { o[k] = SHAP.v[p._i][j] / 10; }); return o;
}
function marcaShap(a, k) {
  if (!a || a[k] == null) return null;
  let v = a[k]; if (Math.abs(v) < 0.5) return ' <span class="neutro">· ±0</span>';
  return v > 0 ? ' <span class="sube">▲ +' + v.toFixed(1) + '</span>' : ' <span class="baja">▼ ' + v.toFixed(1) + '</span>';
}
function htmlCascada(p) {
  const a = aportes(p); if (!a) return '';
  const orden = Object.keys(a).sort(function (x, y) { return Math.abs(a[y]) - Math.abs(a[x]); });
  const top = orden.slice(0, 5), resto = +p.p - SHAP.base - top.reduce(function (s, k) { return s + a[k]; }, 0);
  let filas = [{ n: T('Promedio del modelo', 'Model average'), ini: 0, fin: SHAP.base, tipo: 'base' }], x = SHAP.base;
  top.forEach(function (k) { filas.push({ n: NOM_VAR[k] || k, ini: x, fin: x + a[k], v: a[k] }); x += a[k]; });
  filas.push({ n: T('Otras variables', 'Other variables'), ini: x, fin: +p.p, v: resto }); filas.push({ n: T('Resultado de la celda', 'Cell result'), ini: 0, fin: +p.p, tipo: 'fin' });
  const W = 300, LX = 150, BW = W - LX - 38, H = 17;
  const esc = function (v) { return LX + Math.max(0, Math.min(100, v)) / 100 * BW; };
  const svg = '<svg width="' + W + '" height="' + (filas.length * H + 14) + '" viewBox="0 0 ' + W + ' ' + (filas.length * H + 14) + '">' +
    '<line x1="' + esc(50) + '" x2="' + esc(50) + '" y1="0" y2="' + (filas.length * H) + '" stroke="#ccc" stroke-dasharray="2,2"/>' +
    filas.map(function (f, i) {
      let y = i * H, x1 = esc(Math.min(f.ini, f.fin)), x2 = esc(Math.max(f.ini, f.fin)), col = f.tipo ? '#0b3954' : (f.v >= 0 ? '#d9534f' : '#3a9a5b');
      const et = f.tipo ? f.fin.toFixed(0) : (f.v >= 0 ? '+' : '') + f.v.toFixed(1);
      return '<text x="' + (LX - 6) + '" y="' + (y + 12) + '" font-size="10.5" text-anchor="end" fill="#333"' + (f.tipo === 'fin' ? ' font-weight="700"' : '') + '>' + f.n + '</text>' +
        '<rect x="' + x1 + '" y="' + (y + 3) + '" width="' + Math.max(2, x2 - x1) + '" height="' + (H - 6) + '" rx="2" fill="' + col + '"/>' +
        '<text x="' + (x2 + 4) + '" y="' + (y + 12) + '" font-size="10" fill="' + col + '" font-weight="600">' + et + '</text>';
    }).join('') +
    '<text x="' + esc(0) + '" y="' + (filas.length * H + 11) + '" font-size="9" fill="#888">0</text><text x="' + esc(50) + '" y="' + (filas.length * H + 11) + '" font-size="9" fill="#888" text-anchor="middle">50</text><text x="' + esc(100) + '" y="' + (filas.length * H + 11) + '" font-size="9" fill="#888" text-anchor="end">100</text></svg>';
  return '<div class="cascada"><b>' + T('¿Por qué la IA le dio ' + p.p + ' puntos?', 'Why did the AI give it ' + p.p + ' points?') + '</b><span class="nota-c">' +
    T('Aporte de cada variable al índice de susceptibilidad (0–100), en puntos (SHAP)', 'Contribution of each variable to the susceptibility index (0–100), in points (SHAP)') + '</span>' + svg + '</div>';
}

function nivel(v, p, inverso) {
  if (v == null || !p) return '';
  const alto = inverso ? v <= p[1] : v >= p[3], bajo = inverso ? v >= p[3] : v <= p[1];
  return alto ? ' <span class="sube">▲ ' + T('favorece', 'raises') + '</span>' : (bajo ? ' <span class="baja">▼ ' + T('reduce', 'lowers') + '</span>' : '');
}
function htmlCelda(p, lugar, ll, pestana) {
  const P = (MODELO && MODELO.percentiles) || {}, cl = CLASES[p.c], A = aportes(p);
  let m = function (k, v, pc, inv) { let s = marcaShap(A, k); return s != null ? s : nivel(v, pc, inv); };
  const zonas = { 1: T('I · Lomas', 'I · Hills'), 2: T('II · Transición', 'II · Transition'), 3: T('III · Lacustre', 'III · Lakebed') };
  const conf = (CONF && p._i != null && CONF.de[p._i] != null) ? '<br>' + T('Confianza de la IA', 'AI confidence') + ': <b>' + CONF_NOM()[claseConf(p._i)] + '</b> <span class="nota-c" style="display:inline">(' +
    T('80 % de los árboles: ', '80 % of trees: ') + CONF.q10[p._i] + '–' + CONF.q90[p._i] + ')</span>' : '';
  const pest = pestana || 'datos', on = function (k) { return k === pest ? ' activa' : ''; };
  return '<div class="popup">' + (lugar ? '<div class="lugar">' + ico('pin') + ' ' + lugar + '</div>' : '') +
    '<h3>' + T('Susceptibilidad', 'Susceptibility') + ': <span class="clase" style="background:' + cl[1] + ';color:' + (p.c >= 3 ? '#fff' : '#333') + '">' + cl[0] + '</span></h3>' +
    T('Índice de susceptibilidad de la IA', 'AI susceptibility index') + ': <b>' + p.p + '</b> / 100' + htmlFrec(p.c) + conf + '<br>' + (p.a || '') +
    (p.n ? '<br><b>' + p.n + '</b> ' + T('encharcamiento(s) reportado(s) en esta celda (2016–2018)', 'reported flooding(s) in this cell (2016–2018)') : '') +
    '<div class="ficha-tabs">' +
      '<button class="ficha-tab' + on('datos') + '" data-p="datos">' + T('Datos', 'Data') + '</button>' +
      '<button class="ficha-tab' + on('porque') + '" data-p="porque">' + T('¿Por qué?', 'Why?') + '</button>' +
      '<button class="ficha-tab' + on('lluvia') + '" data-p="lluvia">' + T('Lluvia', 'Rainfall') + '</button></div>' +
    '<div class="ficha-panel' + on('datos') + '" data-p="datos"><table>' +
    '<tr><td>' + T('Altitud', 'Elevation') + '</td><td>' + p.e + ' m' + m('elev', p.e, P.elev, true) + '</td></tr>' +
    '<tr><td>' + T('Altura sobre el drenaje', 'Height above drainage') + '</td><td>' + (+p.h).toFixed(1) + ' m' + m('hand', p.h, P.hand, true) + '</td></tr>' +
    '<tr><td>' + T('Pendiente', 'Slope') + '</td><td>' + (+p.pe).toFixed(1) + '°' + m('pend', p.pe, P.pend, true) + '</td></tr>' +
    '<tr><td>' + T('Vialidad primaria', 'Main road') + '</td><td>' + p.dv + ' m' + m('dist_via', p.dv, P.dist_via, true) + '</td></tr>' +
    '<tr><td>' + T('Paso a desnivel', 'Underpass') + '</td><td>' + (p.dd / 1000).toFixed(1) + ' km' + m('dist_desnivel', p.dd, P.dist_desnivel, true) + '</td></tr>' +
    '<tr><td>' + T('Río o canal', 'River or canal') + '</td><td>' + p.dr + ' m' + m('dist_rio', p.dr, P.dist_rio, true) + '</td></tr>' +
    '<tr><td>' + T('Lluvia jun–sep (normal 1981–2010)', 'Jun–Sep rainfall (1981–2010 normal)') + '</td><td>' + p.ll + ' mm' + m('lluvia_temp', p.ll, P.lluvia_temp, false) + '</td></tr>' +
    '<tr><td>' + T('Zona geotécnica', 'Geotechnical zone') + '</td><td>' + (zonas[p.zg] || '–') + (m('zona_geo') || '') + '</td></tr>' +
    '</table>' + htmlAlcaldia(p.a) +
    (ll ? '<button class="btn-compartir" onclick="compartirCelda(this,' + ll.lat.toFixed(5) + ',' + ll.lng.toFixed(5) + ')">' + ico('enlace') + ' ' + T('Copiar link de esta celda', 'Copy link to this cell') + '</button>' : '') + '</div>' +
    '<div class="ficha-panel' + on('porque') + '" data-p="porque">' + (htmlCascada(p) || '<p class="nota-c">' + T('Explicación no disponible.', 'Explanation not available.') + '</p>') + '</div>' +
    '<div class="ficha-panel' + on('lluvia') + '" data-p="lluvia"><div class="lluvia" id="lluvia">' + T('Consultando lluvia mensual en NASA POWER…', 'Fetching monthly rainfall from NASA POWER…') + '</div></div></div>';
}
let FICHA = null;   // ficha (popup) abierta, para reacomodarla al cambiar de pestaña
function abrirCelda(map, p, latlng, lugar, pestana) {
  if (map.getContainer().classList.contains('midiendo')) return;   // en modo medición no se abren fichas
  Promise.all([cargarShap(), cargarConf()]).then(function () {
    const movilRec = window.innerWidth <= 900 && document.body.classList.contains('en-rec');   // en celular deja libre la tarjeta del recorrido
    FICHA = L.popup({ maxWidth: Math.min(330, window.innerWidth - 80), autoPanPaddingTopLeft: [window.innerWidth <= 900 ? 52 : 10, movilRec ? 70 : 110], autoPanPaddingBottomRight: [10, movilRec ? 100 : 5] })
      .setLatLng(latlng).setContent(htmlCelda(p, lugar, latlng, pestana)).openOn(map);
    lluviaNASA(latlng);
  });
}
// Pestañas de la ficha: Datos · ¿Por qué? · Lluvia
document.addEventListener('click', function (e) {
  const b = e.target.closest && e.target.closest('.ficha-tab'); if (!b) return;
  const caja = b.closest('.popup'), k = b.getAttribute('data-p');
  caja.querySelectorAll('.ficha-tab, .ficha-panel').forEach(function (el) { el.classList.toggle('activa', el.getAttribute('data-p') === k); });
  if (FICHA && FICHA.isOpen()) FICHA.update();
});
function lluviaNASA(ll) {
  let url = 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG&longitude=' +
            ll.lng.toFixed(3) + '&latitude=' + ll.lat.toFixed(3) + '&format=JSON';
  fetch(url).then(function (r) { return r.json(); }).then(function (j) {
    const v = j.properties.parameter.PRECTOTCORR, meses = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    const dias = [31,28,31,30,31,30,31,31,30,31,30,31];
    const mm = meses.map(function (m, i) { return v[m] * dias[i]; });
    const max = Math.max.apply(null, mm), w = 290, h = 70, bw = w / 12;
    const barras = mm.map(function (x, i) {
      const bh = x / max * (h - 14);
      return '<rect x="' + (i * bw + 2) + '" y="' + (h - 12 - bh) + '" width="' + (bw - 4) + '" height="' + bh + '" fill="' + (i >= 5 && i <= 8 ? '#087e8b' : '#9fb3c8') + '"/>' +
             '<text x="' + (i * bw + bw / 2) + '" y="' + (h - 2) + '" font-size="9" text-anchor="middle" fill="#555">' + T('EFMAMJJASOND', 'JFMAMJJASOND')[i] + '</text>';
    }).join('');
    const rango = (j.header && j.header.range) ? (j.header.range.match(/(\d{4})\D+(\d{4})/) || []).slice(1).join('–') : '';
    let el = document.getElementById('lluvia');
    if (el) el.innerHTML = '<b>' + T('Lluvia mensual promedio', 'Average monthly rainfall') + ' (NASA POWER' + (rango ? ', ' + rango : '') + '):</b> ' +
      Math.round(mm.reduce(function (a, b) { return a + b; }, 0)) + T(' mm/año', ' mm/year') + '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + barras + '</svg>';
  }).catch(function () { const el = document.getElementById('lluvia'); if (el) el.textContent = T('No se pudo consultar NASA POWER.', 'NASA POWER could not be reached.'); });
}

// Busca la celda que contiene un punto (o la más cercana a menos de 300 m)
function celdaEn(capa, ll) {
  let hit = null;
  capa.eachLayer(function (l) { if (!hit && l.getBounds().contains(ll)) hit = l; });
  if (!hit) { let dmin = 300; capa.eachLayer(function (l) { const d = l.getBounds().getCenter().distanceTo(ll); if (d < dmin) { dmin = d; hit = l; } }); }
  return hit;
}

// ---------- Herramienta de medición de distancias ----------
function controlMedicion(map) {
  let activo = false, puntos = [], linea = null, marcas = L.layerGroup().addTo(map), etiqueta = null, boton;
  function formato(m) { return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m'; }
  function limpiar() { puntos = []; marcas.clearLayers(); linea = null; etiqueta = null; }
  function alClic(e) {
    puntos.push(e.latlng);
    L.circleMarker(e.latlng, { radius: 4, color: '#e4572e', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(marcas);
    if (!linea) linea = L.polyline(puntos, { color: '#e4572e', weight: 3, dashArray: '6,6' }).addTo(marcas);
    else linea.setLatLngs(puntos);
    let total = 0;
    for (let i = 1; i < puntos.length; i++) total += map.distance(puntos[i - 1], puntos[i]);
    if (etiqueta) marcas.removeLayer(etiqueta);
    etiqueta = L.marker(e.latlng, { opacity: 0, interactive: false }).bindTooltip(T('Distancia: ', 'Distance: ') + formato(total), { permanent: true, direction: 'right', className: 'tt-medida' }).addTo(marcas);
  }
  function cerrarPopup() { setTimeout(function () { map.closePopup(); }, 0); }
  function alternar() {
    activo = !activo;
    boton.classList.toggle('activo', activo);
    map.getContainer().style.cursor = activo ? 'crosshair' : '';
    if (activo) {
      limpiar(); map.closePopup();
      map.on('click', alClic);          // mientras se mide, no se abren ventanas emergentes
      map.on('popupopen', cerrarPopup);
      map.getContainer().classList.add('midiendo');
    } else {
      map.off('click', alClic); map.off('popupopen', cerrarPopup); limpiar();
      map.getContainer().classList.remove('midiendo');
    }
  }
  let c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    boton = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    boton.href = '#'; boton.title = T('Medir distancia (clic en el mapa para agregar puntos; clic de nuevo aquí para terminar)', 'Measure distance (click the map to add points; click here again to finish)'); boton.innerHTML = ico('regla');
    L.DomEvent.on(boton, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); alternar(); });
    return boton;
  };
  c.addTo(map);
}

// ---------- "La ciudad que fue lago": cortina deslizable sobre el mapa ----------
// Izquierda: antigua zona lacustre (Zona III del Atlas). Derecha: el mapa de hoy.
function controlLago(map, datosLago, alCambiar) {
  const pane = map.createPane('lago'); pane.style.zIndex = 450; pane.style.pointerEvents = 'none';
  // Carta hidrográfica del Valle de México de 1862 (Harvard Map Collection), georreferenciada en Web Mercator:
  // se carga solo al abrir la cortina. Encima, el contorno de la zona lacustre del Atlas.
  const carta = L.imageOverlay('assets/carta1862.webp?v=1', [[19.152841, -99.355359], [19.993682, -98.786322]],
    { pane: 'lago', opacity: 0.95, interactive: false, className: 'carta-1862',
      attribution: T('Carta hidrográfica del Valle de México, 1862 · Harvard Map Collection', 'Hydrographic map of the Valley of Mexico, 1862 · Harvard Map Collection') });
  const poligono = L.geoJSON(datosLago, { pane: 'lago', renderer: L.svg({ pane: 'lago', padding: 1 }), interactive: false,
    style: { color: '#0d4f8b', weight: 1.6, dashArray: '6 4', fillColor: '#2f7fc1', fillOpacity: 0.22 } });
  const capa = L.layerGroup([carta, poligono]);
  let activo = false, razon = 0.5, boton;
  const cont = map.getContainer();
  const divisor = L.DomUtil.create('div', 'lago-divisor', cont);
  divisor.innerHTML = '<div class="lago-asa" title="' + T('Arrastra para comparar', 'Drag to compare') + '">⇔</div>' +
    '<div class="lago-tit izq">' + ico('olas') + ' ' + T('Antes: carta de 1862', 'Then: the 1862 map') + '</div><div class="lago-tit der">' + T('Hoy: la ciudad', 'Now: the city') + '</div>';
  L.DomEvent.disableClickPropagation(divisor);
  function recortar() {
    if (!activo) return;
    const t = map.getSize(), nw = map.containerPointToLayerPoint([0, 0]), se = map.containerPointToLayerPoint(t);
    const x = nw.x + t.x * razon;
    pane.style.clip = 'rect(' + nw.y + 'px,' + x + 'px,' + se.y + 'px,' + nw.x + 'px)';
    divisor.style.left = (t.x * razon) + 'px';
    divisor.classList.toggle('sin-izq', razon < 0.18); divisor.classList.toggle('sin-der', razon > 0.82); divisor.classList.toggle('lleno', razon > 0.98);
  }
  function fijarRazon(r) { razon = Math.max(0, Math.min(1, r)); recortar(); }
  let arrastrando = false;
  L.DomEvent.on(divisor, 'pointerdown', function (e) { arrastrando = true; map.dragging.disable(); divisor.setPointerCapture(e.pointerId); });
  L.DomEvent.on(divisor, 'pointermove', function (e) {
    if (!arrastrando) return;
    const r = cont.getBoundingClientRect(); fijarRazon((e.clientX - r.left) / r.width);
  });
  L.DomEvent.on(divisor, 'pointerup pointercancel', function () { arrastrando = false; map.dragging.enable(); });
  map.on('move zoom resize viewreset zoomend', recortar);
  function poner(on) {
    activo = on;
    if (on) { capa.addTo(map); cont.classList.add('con-lago'); recortar(); }
    else { map.removeLayer(capa); cont.classList.remove('con-lago'); pane.style.clip = ''; }
    if (boton) boton.classList.toggle('activo', on);
    if (alCambiar) alCambiar(on);
  }
  const c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    boton = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    boton.href = '#'; boton.title = T('La ciudad que fue lago: compara el antiguo lago con el mapa de hoy', 'The city that was a lake: compare the former lake with today\'s map'); boton.innerHTML = ico('olas');
    L.DomEvent.on(boton, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); poner(!activo); });
    return boton;
  };
  c.addTo(map);
  return {
    poner: poner, activo: function () { return activo; },
    animarA: function (destino, ms) {   // mueve la cortina suavemente (para el recorrido guiado)
      let ini = razon, t0 = performance.now();
      (function paso(t) { let k = Math.min(1, (t - t0) / ms); k = k * k * (3 - 2 * k); fijarRazon(ini + (destino - ini) * k); if (k < 1) requestAnimationFrame(paso); })(t0);
    },
    fijar: fijarRazon, capa: capa
  };
}

// ---------- Compartir: link directo a una celda (abre el Explorador en ese punto con su ficha) ----------
function compartirCelda(btn, lat, lng) {
  const url = location.href.split('#')[0].replace(/[^\/]*$/, '') + 'explorador.html#ll=' + lat + ',' + lng;
  const listo = function () { btn.textContent = T('✔ Link copiado: pégalo donde quieras', '✔ Link copied: paste it anywhere'); btn.classList.add('ok'); };
  const pedir = function () { prompt(T('Copia este link:', 'Copy this link:'), url); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(listo, pedir);
  else pedir();
}

// ---------- Código QR: abrir el sitio en el celular (útil al presentar con proyector) ----------
function mostrarQR() {
  let m = document.getElementById('modalQR');
  if (!m) {
    m = document.createElement('div'); m.id = 'modalQR';
    m.innerHTML = '<div class="qr-caja"><button class="qr-cerrar" title="' + T('Cerrar', 'Close') + '">✕</button>' +
      '<h3>' + T('Abre el mapa en tu celular', 'Open the map on your phone') + '</h3>' +
      '<img src="assets/qr_sitio.png" alt="QR">' +
      '<p>' + T('Escanea el código con la cámara', 'Scan the code with your camera') + '</p>' +
      '<code>mikemagg22-hash.github.io/Proyecto-final-inundacion-cdmx</code></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m || e.target.className === 'qr-cerrar') m.style.display = 'none'; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') m.style.display = 'none'; });
  }
  m.style.display = 'flex';
}
(function () {
  const menu = document.getElementById('menu'), idi = menu && menu.querySelector('.idioma');
  if (!menu) return;
  const b = document.createElement('button'); b.className = 'idioma btn-qr'; b.title = T('Abrir en el celular (código QR)', 'Open on your phone (QR code)');
  b.innerHTML = ico('qr') + ' QR'; b.onclick = mostrarQR;
  menu.insertBefore(b, idi || null);
})();

// Íconos declarados en el HTML con data-ico="nombre"
document.querySelectorAll('[data-ico]').forEach(function (e) { e.innerHTML = ico(e.getAttribute('data-ico')); });

// ---------- Cifras animadas: los números "cuentan" desde 0 al aparecer ----------
function animarCifras(raiz) {
  (raiz || document).querySelectorAll('.cuenta').forEach(function (el) {
    const txt = el.textContent.trim(), m = /^([\d,]*\.?\d+)(.*)$/.exec(txt); if (!m) return;
    let fin = parseFloat(m[1].replace(/,/g, '')), dec = (m[1].split('.')[1] || '').length, coma = m[1].indexOf(',') >= 0, suf = m[2], t0 = null, dur = 1400;
    function fmt(v) { const s = v.toFixed(dec); return coma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s; }
    function paso(t) { if (!t0) t0 = t; let k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3); el.textContent = fmt(fin * k) + suf; if (k < 1) requestAnimationFrame(paso); }
    el.textContent = fmt(0) + suf; requestAnimationFrame(paso);
  });
}

// ---------- Imágenes del panel ampliables (clic) ----------
(function () {
  const lb = document.createElement('div'); lb.id = 'lightbox'; lb.innerHTML = '<img alt=""><p></p>'; document.body.appendChild(lb);
  lb.addEventListener('click', function () { lb.style.display = 'none'; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lb.style.display = 'none'; });
  document.querySelectorAll('#panel figure img').forEach(function (img) {
    img.title = T('Clic para ampliar', 'Click to enlarge');
    img.addEventListener('click', function () {
      const cap = img.parentNode.querySelector('figcaption.' + LANG) || img.parentNode.querySelector('figcaption');
      lb.querySelector('img').src = img.src; lb.querySelector('p').textContent = cap ? cap.textContent : '';
      lb.style.display = 'flex';
    });
  });
})();
