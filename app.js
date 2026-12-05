// =====================================================================
// ¿Dónde se encharca la CDMX? – visor Leaflet del modelo de IA
// Proyecto final · Web Mapping 2026 (MIIGAiK) · Miguel Ángel González García
// =====================================================================

var map = L.map('mapa', { preferCanvas: true }).setView([19.39, -99.13], 11);
L.control.scale({ imperial: false }).addTo(map);

// ---------- Capas base ----------
var gris = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
  maxNativeZoom: 16, maxZoom: 19, attribution: 'Base: Esri, HERE, Garmin, © OpenStreetMap contributors'
}).addTo(map);
var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
});
var sat = L.tileLayer('https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/WMTS/tile/1.0.0/World_Imagery/default/default028mm/{z}/{y}/{x}.jpg', {
  maxZoom: 19, attribution: 'Imágenes: Esri, Maxar, Earthstar Geographics'
});

// ---------- Paleta de clases ----------
var CLASES = { 1: ['Muy baja', '#ffffcc'], 2: ['Baja', '#a1dab4'], 3: ['Media', '#41b6c4'], 4: ['Alta', '#2c7fb8'], 5: ['Muy alta', '#253494'] };
var ATLAS = { 'Muy Bajo': '#fee5d9', 'Bajo': '#fcae91', 'Medio': '#fb6a4a', 'Alto': '#de2d26', 'Muy Alto': '#a50f15' };

var M = null;                  // resumen del modelo
var capaIA, capaEnch, capaAtlas, capaRios, capaDesn;
var aviso = L.DomUtil.create('div', 'cargando', document.getElementById('mapa'));
aviso.textContent = 'Cargando capas del modelo…';

function getJSON(u) { return fetch(u).then(function (r) { return r.json(); }); }

Promise.all([
  getJSON('modelo.json'), getJSON('susceptibilidad.geojson'), getJSON('encharcamientos.geojson'),
  getJSON('atlas_inundacion_ageb.geojson'), getJSON('rios.geojson'), getJSON('desniveles.geojson')
]).then(function (d) {
  M = d[0];
  construirPanel(M);

  // 1) Susceptibilidad (IA)
  capaIA = L.geoJSON(d[1], {
    style: function (f) { return { stroke: false, fillColor: CLASES[f.properties.c][1], fillOpacity: f.properties.c === 1 ? 0.35 : 0.72 }; },
    onEachFeature: function (f, l) { l.on('click', function (e) { abrirCelda(f.properties, e.latlng); }); }
  }).addTo(map);

  // 2) Atlas de Riesgos (comparación)
  capaAtlas = L.geoJSON(d[3], {
    style: function (f) { return { color: '#555', weight: 0.3, fillColor: ATLAS[f.properties.INUNDACION] || '#ccc', fillOpacity: 0.65 }; },
    onEachFeature: function (f, l) { l.bindPopup('<b>Atlas de Riesgos CDMX</b><br>Peligro por inundación (AGEB): <b>' + f.properties.INUNDACION + '</b><br>' + f.properties.ALCALDIA); }
  });

  // 3) Ríos y canales
  capaRios = L.geoJSON(d[4], {
    style: function (f) { return { color: '#3c91e6', weight: f.properties.CONDICION === 'PERENNE' ? 2.2 : 1.2, opacity: 0.85 }; },
    onEachFeature: function (f, l) { l.bindTooltip((f.properties.NOMBRE || 'Corriente sin nombre') + ' (' + (f.properties.CONDICION || '').toLowerCase() + ')'); }
  });

  // 4) Pasos a desnivel (vialidades deprimidas / túneles)
  capaDesn = L.geoJSON(d[5], { style: { color: '#e4572e', weight: 4, opacity: 0.9 } })
    .bindTooltip('Paso a desnivel / vialidad deprimida (OSM)');

  // 5) Encharcamientos reportados
  var colAnio = { 2016: '#111', 2017: '#555', 2018: '#999' };
  capaEnch = L.geoJSON(d[2], {
    pointToLayer: function (f, ll) {
      return L.circleMarker(ll, { radius: 2.6, color: '#fff', weight: 0.6, fillColor: colAnio[f.properties.anio] || '#000', fillOpacity: 0.8 });
    },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindPopup('<b>Encharcamiento reportado (' + p.anio + ')</b><br>' + (p.f ? p.f + '<br>' : '') +
                  (p.calle || '') + '<br>Col. ' + (p.col || '–') + ', ' + (p.alc || ''));
    }
  }).addTo(map);

  L.control.layers(
    { 'Gris claro (Esri)': gris, 'OpenStreetMap': osm, 'Satélite (Esri)': sat },
    { 'Susceptibilidad (modelo de IA)': capaIA, 'Encharcamientos 2016–2018': capaEnch,
      'Atlas de Riesgos: peligro por inundación (AGEB)': capaAtlas, 'Ríos y canales': capaRios,
      'Pasos a desnivel (OSM)': capaDesn },
    { collapsed: true }
  ).addTo(map);
  map.fitBounds(capaIA.getBounds());
  aviso.remove();
}).catch(function (e) { aviso.textContent = 'No se pudieron cargar los datos: ' + e; });

// ---------- Leyenda ----------
var ley = L.control({ position: 'bottomright' });
ley.onAdd = function () {
  var d = L.DomUtil.create('div', 'leyenda');
  d.innerHTML = '<h4>Susceptibilidad (IA)</h4>' +
    [5, 4, 3, 2, 1].map(function (k) { return '<i style="background:' + CLASES[k][1] + '"></i>' + CLASES[k][0]; }).join('<br>') +
    '<br><i class="pt"></i>Encharcamiento reportado<br><i class="ln"></i>Río o canal<br><i class="ln des"></i>Paso a desnivel';
  return d;
};
ley.addTo(map);

// ---------- Panel lateral ----------
var NOMBRES = {
  dens_vial: ['Densidad de vialidades primarias', 'ciudad'], tpi: ['Posición topográfica (zona baja/alta)', 'relieve'],
  dens_pob: ['Densidad de población', 'ciudad'], dist_via: ['Distancia a vialidad primaria', 'ciudad'],
  pend: ['Pendiente del terreno', 'relieve'], elev: ['Altitud', 'relieve'], dist_desnivel: ['Distancia a paso a desnivel', 'ciudad'],
  hand: ['Altura sobre el drenaje (HAND)', 'relieve'], dist_rio: ['Distancia a ríos', 'agua'], lluvia_temp: ['Lluvia de temporada', 'agua'],
  dist_agua: ['Distancia a cuerpos de agua', 'agua'], depresion: ['Depresiones del terreno', 'relieve'], twi: ['Índice de humedad (TWI)', 'relieve'],
  logacc: ['Acumulación de flujo', 'relieve'], hundimiento: ['Zona de hundimiento', 'suelo'], zona_geo: ['Zona geotécnica', 'suelo']
};

function construirPanel(M) {
  var tab = M.tabla_cv, tot = tab.reduce(function (a, r) { return a + r.ench; }, 0);
  var top25 = tab.filter(function (r) { return r.clase_cv >= 3; }).reduce(function (a, r) { return a + r.ench; }, 0) / tot * 100;
  document.getElementById('cifras').innerHTML =
    '<div class="cifra"><b>' + M.encharcamientos.toLocaleString('es-MX') + '</b><span>encharcamientos reportados en la zona urbana (2016–2018)</span></div>' +
    '<div class="cifra"><b>' + M.celdas.toLocaleString('es-MX') + '</b><span>celdas de 200 m analizadas</span></div>' +
    '<div class="cifra"><b>16</b><span>variables del terreno, agua, suelo y ciudad</span></div>' +
    '<div class="cifra"><b>' + M.auc_cv_espacial.toFixed(2) + '</b><span>AUC del modelo en zonas no vistas (1 = perfecto, 0.5 = azar)</span></div>' +
    '<div class="cifra destacada"><b>' + Math.round(top25) + ' %</b><span>de los encharcamientos cae en el 25 % de la ciudad que la IA marca como media, alta o muy alta (validación espacial)</span></div>';

  var imp = M.importancia, max = Math.max.apply(null, Object.values(imp));
  document.getElementById('importancia').innerHTML = Object.keys(imp).map(function (k) {
    var n = NOMBRES[k] || [k, 'relieve'];
    return '<div class="barra grupo-' + n[1] + '"><span class="nom">' + n[0] + '</span><span class="bar" style="width:' +
           Math.max(2, imp[k] / max * 150) + 'px"></span><span class="val">' + (imp[k] * 100).toFixed(1) + '</span></div>';
  }).join('') + '<p class="nota"><span class="chip" style="background:#8d6cab"></span>ciudad <span class="chip" style="background:#087e8b"></span>relieve <span class="chip" style="background:#3c91e6"></span>agua <span class="chip" style="background:#a2672e"></span>suelo</p>';

  document.getElementById('desempeno').innerHTML =
    '<p class="nota">Cada clase cubre un porcentaje fijo de la ciudad. Si la IA no supiera nada, cada clase tendría la misma proporción de encharcamientos que de área.</p>' +
    '<table class="efic"><tr><th>Clase</th><th>% del área</th><th>% de encharcamientos</th></tr>' +
    tab.slice().reverse().map(function (r) {
      return '<tr><td><span class="chip" style="background:' + CLASES[r.clase_cv][1] + '"></span>' + CLASES[r.clase_cv][0] + '</td><td>' +
             r.pct_area + '</td><td><b>' + r.pct_ench + '</b></td></tr>';
    }).join('') + '</table>' +
    '<h3 class="h3">Métricas en validación espacial</h3>' +
    '<p class="nota">Solo el ' + (M.prevalencia * 100).toFixed(1) + ' % de las celdas tiene reportes (clases desbalanceadas), por eso además del AUC se reportan PR-AUC, precisión, exhaustividad (recall) y F1.</p>' +
    '<table class="efic"><tr><th>Métrica</th><th>IA</th><th>Atlas oficial</th><th>Azar</th></tr>' +
    '<tr><td>AUC-ROC</td><td><b>' + M.auc_cv_espacial.toFixed(2) + '</b></td><td>' + M.auc_atlas.toFixed(2) + '</td><td>0.50</td></tr>' +
    '<tr><td>PR-AUC</td><td><b>' + M.pr_auc.toFixed(3) + '</b></td><td>' + M.pr_auc_atlas.toFixed(3) + '</td><td>' + M.prevalencia.toFixed(3) + '</td></tr></table>' +
    '<table class="efic"><tr><th>Si se marca como «riesgo»…</th><th>Precisión</th><th>Recall</th><th>F1</th></tr>' +
    Object.keys(M.umbrales).map(function (k) {
      var u = M.umbrales[k];
      return '<tr><td>' + k + (u.pct_area ? ' (' + u.pct_area + ' % del área)' : '') + '</td><td>' + u.precision.toFixed(2) + '</td><td>' + u.recall.toFixed(2) + '</td><td><b>' + u.f1.toFixed(2) + '</b></td></tr>';
    }).join('') + '</table>' +
    '<p class="nota">Lectura: la PR-AUC del modelo es ' + (M.pr_auc / M.prevalencia).toFixed(1) + ' veces la del azar. Marcando solo el 25 % de la ciudad se detecta el ' + Math.round(M.umbrales['Media o superior (25 % del área)'].recall * 100) +
    ' % de las celdas con reportes. La precisión es baja porque muchos lugares susceptibles no tuvieron reporte en 2016–2018, lo cual no significa que no se encharquen. El índice del Atlas (por AGEB) marca más de la mitad de los AGEB como «Muy alto», por eso distingue poco.</p>';
}

// ---------- Ventana de una celda: probabilidad, factores y lluvia ----------
function nivel(v, p, inverso) {          // compara contra los percentiles de la ciudad
  if (v == null) return '';
  var alto = inverso ? v <= p[1] : v >= p[3], bajo = inverso ? v >= p[3] : v <= p[1];
  return alto ? ' <span class="sube">▲ favorece</span>' : (bajo ? ' <span class="baja">▼ reduce</span>' : '');
}
function abrirCelda(p, latlng, lugar) {
  var P = M.percentiles, cl = CLASES[p.c];
  var zonas = { 1: 'I · Lomas', 2: 'II · Transición', 3: 'III · Lacustre' };
  var html = '<div class="popup">' + (lugar ? '<div class="lugar">📍 ' + lugar + '</div>' : '') + '<h3>Susceptibilidad: <span class="clase" style="background:' + cl[1] + ';color:' + (p.c >= 3 ? '#fff' : '#333') + '">' + cl[0] + '</span></h3>' +
    'Probabilidad estimada por la IA: <b>' + p.p + ' %</b><br>' + (p.a || '') +
    (p.n ? '<br><b>' + p.n + '</b> encharcamiento(s) reportado(s) en esta celda (2016–2018)' : '') +
    '<table>' +
    '<tr><td>Altitud</td><td>' + p.e + ' m' + nivel(p.e, P.elev, true) + '</td></tr>' +
    '<tr><td>Altura sobre el drenaje</td><td>' + (+p.h).toFixed(1) + ' m' + nivel(p.h, P.hand, true) + '</td></tr>' +
    '<tr><td>Pendiente</td><td>' + (+p.pe).toFixed(1) + '°' + nivel(p.pe, P.pend, true) + '</td></tr>' +
    '<tr><td>Vialidad primaria</td><td>' + p.dv + ' m' + nivel(p.dv, P.dist_via, true) + '</td></tr>' +
    '<tr><td>Paso a desnivel</td><td>' + (p.dd / 1000).toFixed(1) + ' km' + nivel(p.dd, P.dist_desnivel, true) + '</td></tr>' +
    '<tr><td>Río o canal</td><td>' + p.dr + ' m' + nivel(p.dr, P.dist_rio, true) + '</td></tr>' +
    '<tr><td>Lluvia jun–sep</td><td>' + p.ll + ' mm' + nivel(p.ll, P.lluvia_temp, false) + '</td></tr>' +
    '<tr><td>Zona geotécnica</td><td>' + (zonas[p.zg] || '–') + '</td></tr>' +
    '</table><div class="lluvia" id="lluvia">Consultando lluvia mensual en NASA POWER…</div></div>';
  L.popup({ maxWidth: 320 }).setLatLng(latlng).setContent(html).openOn(map);
  lluviaNASA(latlng);
}

// Climatología mensual de precipitación en el punto (NASA POWER, consulta en vivo)
function lluviaNASA(ll) {
  var url = 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG&longitude=' +
            ll.lng.toFixed(3) + '&latitude=' + ll.lat.toFixed(3) + '&format=JSON';
  fetch(url).then(function (r) { return r.json(); }).then(function (j) {
    var v = j.properties.parameter.PRECTOTCORR, meses = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    var dias = [31,28,31,30,31,30,31,31,30,31,30,31];
    var mm = meses.map(function (m, i) { return v[m] * dias[i]; });
    var max = Math.max.apply(null, mm), w = 280, h = 70, bw = w / 12;
    var barras = mm.map(function (x, i) {
      var bh = x / max * (h - 14);
      return '<rect x="' + (i * bw + 2) + '" y="' + (h - 12 - bh) + '" width="' + (bw - 4) + '" height="' + bh + '" fill="' + (i >= 5 && i <= 8 ? '#087e8b' : '#9fb3c8') + '"/>' +
             '<text x="' + (i * bw + bw / 2) + '" y="' + (h - 2) + '" font-size="9" text-anchor="middle" fill="#555">' + 'EFMAMJJASOND'[i] + '</text>';
    }).join('');
    var el = document.getElementById('lluvia');
    var rango = (j.header && j.header.range) ? (j.header.range.match(/(\d{4})\D+(\d{4})/) || []).slice(1).join('–') : '';
    if (el) el.innerHTML = '<b>Lluvia mensual promedio (NASA POWER' + (rango ? ', ' + rango : '') + '):</b> ' + Math.round(mm.reduce(function (a, b) { return a + b; }, 0)) + ' mm/año' +
      '<svg width="' + w + '" height="' + h + '">' + barras + '</svg>';
  }).catch(function () { var el = document.getElementById('lluvia'); if (el) el.textContent = 'No se pudo consultar NASA POWER.'; });
}

// ---------- Buscador de lugares (Nominatim / OpenStreetMap) ----------
var marcaBusqueda = null;
document.getElementById('buscador').addEventListener('submit', function (e) {
  e.preventDefault();
  var q = document.getElementById('q').value.trim();
  if (!q) return;
  fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&viewbox=-99.37,19.60,-98.94,19.04&bounded=1&q=' + encodeURIComponent(q))
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (!res.length) { alert('No encontré ese lugar dentro de la CDMX.'); return; }
      var ll = L.latLng(+res[0].lat, +res[0].lon), lugar = res[0].display_name.split(',').slice(0, 2).join(',');
      var celda = null;
      capaIA.eachLayer(function (l) { if (!celda && l.getBounds().contains(ll)) celda = l; });
      if (!celda) {          // si cae justo fuera, toma la celda más cercana a menos de 300 m
        var dmin = 300;
        capaIA.eachLayer(function (l) { var d = l.getBounds().getCenter().distanceTo(ll); if (d < dmin) { dmin = d; celda = l; } });
      }
      if (!map.hasLayer(capaIA)) map.addLayer(capaIA);
      if (marcaBusqueda) map.removeLayer(marcaBusqueda);
      marcaBusqueda = L.circleMarker(ll, { radius: 7, color: '#e4572e', weight: 3, fill: false }).addTo(map);
      map.flyTo(ll, 16, { duration: 1.2 });
      map.once('moveend', function () {
        if (celda) abrirCelda(celda.feature.properties, ll, lugar);
        else L.popup().setLatLng(ll).setContent('<b>' + lugar + '</b><br>Este punto está fuera de la zona urbana analizada (suelo de conservación o fuera de la CDMX).').openOn(map);
      });
    });
});

// =====================================================================
// Modo presentación: recorrido guiado de 6 pasos (para exponer en 5 min)
// =====================================================================
var PASOS = [
  { t: '1 · El problema', txt: 'Cada temporada de lluvias la CDMX reporta cientos de encharcamientos. Cada punto es un reporte real del Atlas de Riesgos (2016–2018). La pregunta: ¿podemos anticipar dónde ocurrirán?',
    capas: ['ench'], vista: 'ciudad' },
  { t: '2 · Los datos', txt: 'Para cada celda de 200 m reuní 16 variables: relieve (altitud, pendiente, altura sobre el drenaje), agua (ríos, lluvia), suelo (zona lacustre, hundimientos) y ciudad (avenidas y pasos a desnivel).',
    capas: ['rios', 'desn', 'ench'], vista: [19.40, -99.11, 13] },
  { t: '3 · La IA', txt: 'Un Random Forest aprendió qué combinación de variables tienen las celdas con encharcamientos. Lo validé en zonas que no vio: AUC 0.74. El 60 % de los encharcamientos cae en el 25 % de la ciudad que marca como media a muy alta.',
    capas: ['ia'], vista: 'ciudad' },
  { t: '4 · Comparación oficial', txt: 'El Atlas de Riesgos clasifica más de la mitad de los AGEB como peligro «Muy alto», por lo que distingue poco (AUC 0.58). El modelo de IA prioriza mejor dónde actuar.',
    capas: ['atlas'], vista: 'ciudad' },
  { t: '5 · Un caso: Iztacalco', txt: 'Zona lacustre, plana y con avenidas primarias: la IA la marca como «Muy alta» y efectivamente tiene 8 reportes. Al dar clic se explica por qué y se consulta la lluvia en vivo de NASA POWER.',
    capas: ['ia', 'ench'], vista: [19.4088, -99.0976, 15], celda: [19.4088, -99.0976] },
  { t: '6 · Conclusión', txt: 'Un web map con IA permite priorizar drenaje y protección civil. Limitaciones: reportes con sesgo y datos 2016–2018. Siguiente paso: aplicar el mismo método a una cuenca (mi tesis).',
    capas: ['ia', 'ench'], vista: 'ciudad' }
];
var pasoActual = -1;
var tour = L.control({ position: 'bottomleft' });
tour.onAdd = function () {
  var d = L.DomUtil.create('div', 'tour');
  d.innerHTML = '<button id="tourBtn" class="btn primario">▶ Modo presentación</button>' +
    '<div id="tourCaja" style="display:none"><div id="tourTit"></div><p id="tourTxt"></p>' +
    '<div class="tour-nav"><button class="btn" id="tourPrev">◀</button><span id="tourNum"></span>' +
    '<button class="btn primario" id="tourNext">▶</button><button class="btn" id="tourFin" title="Salir">✕</button></div></div>';
  L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
  return d;
};
tour.addTo(map);

function capasPaso(lista) {
  var todas = { ia: capaIA, ench: capaEnch, atlas: capaAtlas, rios: capaRios, desn: capaDesn };
  Object.keys(todas).forEach(function (k) {
    if (!todas[k]) return;
    if (lista.indexOf(k) >= 0) { if (!map.hasLayer(todas[k])) map.addLayer(todas[k]); }
    else if (map.hasLayer(todas[k])) map.removeLayer(todas[k]);
  });
  if (capaEnch && map.hasLayer(capaEnch)) capaEnch.bringToFront();
}
function irPaso(i) {
  if (!capaIA) return;
  pasoActual = Math.max(0, Math.min(PASOS.length - 1, i));
  var p = PASOS[pasoActual];
  map.closePopup();
  capasPaso(p.capas);
  if (p.vista === 'ciudad') map.flyToBounds(capaIA.getBounds(), { duration: 1.2 });
  else map.flyTo([p.vista[0], p.vista[1]], p.vista[2], { duration: 1.5 });
  document.getElementById('tourTit').textContent = p.t;
  document.getElementById('tourTxt').textContent = p.txt;
  document.getElementById('tourNum').textContent = (pasoActual + 1) + ' / ' + PASOS.length;
  if (p.celda) setTimeout(function () {
    var ll = L.latLng(p.celda), hit = null;
    capaIA.eachLayer(function (l) { if (!hit && l.getBounds().contains(ll)) hit = l; });
    if (hit) abrirCelda(hit.feature.properties, hit.getBounds().getCenter());
  }, 1800);
}
document.getElementById('tourBtn').onclick = function () {
  document.getElementById('tourBtn').style.display = 'none';
  document.getElementById('tourCaja').style.display = 'block';
  irPaso(0);
};
document.getElementById('tourNext').onclick = function () { irPaso(pasoActual + 1); };
document.getElementById('tourPrev').onclick = function () { irPaso(pasoActual - 1); };
document.getElementById('tourFin').onclick = function () {
  pasoActual = -1;
  document.getElementById('tourCaja').style.display = 'none';
  document.getElementById('tourBtn').style.display = 'inline-block';
  capasPaso(['ia', 'ench']); map.closePopup();
};
document.addEventListener('keydown', function (e) {
  if (pasoActual < 0 || document.activeElement.tagName === 'INPUT') return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') irPaso(pasoActual + 1);
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') irPaso(pasoActual - 1);
});
