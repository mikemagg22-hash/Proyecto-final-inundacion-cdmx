// =====================================================================
// comun.js – funciones compartidas por las 3 páginas del sitio
// Proyecto final · Web Mapping 2026 (MIIGAiK) · Miguel Ángel González García
// =====================================================================

var CLASES = { 1: ['Muy baja', '#ffffcc'], 2: ['Baja', '#a1dab4'], 3: ['Media', '#41b6c4'], 4: ['Alta', '#2c7fb8'], 5: ['Muy alta', '#253494'] };
var ATLAS = { 'Muy Bajo': '#fee5d9', 'Bajo': '#fcae91', 'Medio': '#fb6a4a', 'Alto': '#de2d26', 'Muy Alto': '#a50f15' };
var COL_ANIO = { 2016: '#111111', 2017: '#555555', 2018: '#999999' };

function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }

// ---------- Mapas base ----------
function mapasBase() {
  return {
    'Gris claro (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxNativeZoom: 16, maxZoom: 19, attribution: 'Base: Esri, HERE, Garmin, © OpenStreetMap contributors' }),
    'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }),
    'Satélite (Esri)': L.tileLayer('https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/WMTS/tile/1.0.0/World_Imagery/default/default028mm/{z}/{y}/{x}.jpg', {
      maxZoom: 19, attribution: 'Imágenes: Esri, Maxar, Earthstar Geographics' })
  };
}

function crearMapa(id, centro, zoom) {
  var map = L.map(id, { preferCanvas: true }).setView(centro || [19.39, -99.13], zoom || 11);
  L.control.scale({ imperial: false }).addTo(map);
  controlPantallaCompleta(map);
  controlMedicion(map);
  // La etiqueta del mapa se oculta mientras hay una ventana emergente abierta
  map.on('popupopen', function () { var e = map.getContainer().querySelector('.etiqueta-mapa'); if (e) e.style.display = 'none'; });
  map.on('popupclose', function () { var e = map.getContainer().querySelector('.etiqueta-mapa'); if (e) e.style.display = ''; });
  return map;
}

// ---------- Capas temáticas (fábricas) ----------
function capaSusceptibilidad(data, onClick, filtro) {
  return L.geoJSON(data, {
    filter: filtro,
    style: function (f) { return { stroke: false, fillColor: CLASES[f.properties.c][1], fillOpacity: f.properties.c === 1 ? 0.35 : 0.75 }; },
    onEachFeature: function (f, l) { if (onClick) l.on('click', function (e) { onClick(f.properties, e.latlng, null, l); }); }
  });
}
function capaAtlas(data) {
  return L.geoJSON(data, {
    style: function (f) { return { color: '#666', weight: 0.3, fillColor: ATLAS[f.properties.INUNDACION] || '#ccc', fillOpacity: 0.7 }; },
    onEachFeature: function (f, l) { l.bindPopup('<b>Atlas de Riesgos CDMX</b><br>Peligro por inundación (AGEB): <b>' + f.properties.INUNDACION + '</b><br>' + (f.properties.ALCALDIA || '')); }
  });
}
function capaRios(data) {
  return L.geoJSON(data, {
    style: function (f) { return { color: '#1f78d1', weight: f.properties.CONDICION === 'PERENNE' ? 2.4 : 1.3, opacity: 0.9 }; },
    onEachFeature: function (f, l) { l.bindTooltip((f.properties.NOMBRE || 'Corriente sin nombre') + ' (' + (f.properties.CONDICION || '').toLowerCase() + ')'); }
  });
}
function capaDesniveles(data) {
  return L.geoJSON(data, { style: { color: '#e4572e', weight: 4, opacity: 0.95 } }).bindTooltip('Paso a desnivel / vialidad deprimida (OSM)');
}
function capaEncharcamientos(data, filtro) {
  return L.geoJSON(data, {
    filter: filtro,
    pointToLayer: function (f, ll) {
      return L.circleMarker(ll, { radius: 3, color: '#fff', weight: 0.7, fillColor: COL_ANIO[f.properties.anio] || '#000', fillOpacity: 0.85 });
    },
    onEachFeature: function (f, l) {
      var p = f.properties;
      l.bindPopup('<b>Encharcamiento reportado (' + p.anio + ')</b><br>' + (p.f ? p.f + '<br>' : '') + (p.calle || '') +
                  '<br>Col. ' + (p.col || '–') + ', ' + (p.alc || ''));
    }
  });
}
function capaAlcaldias(data) {
  // Solo contorno y sin interacción, para no tapar los clics sobre las celdas
  return L.geoJSON(data, { style: { color: '#0b3954', weight: 1.6, fill: false, dashArray: '5,4' }, interactive: false });
}
var ESTAD_ALC = {};
function htmlAlcaldia(nombre) {
  var p = ESTAD_ALC[nombre]; if (!p) return '';
  return '<div class="alc-resumen"><b>Alcaldía ' + p.nombre + '</b>: ' + p.ench + ' encharcamientos en su zona urbana analizada (2016–2018) · ' + p.alta + ' % de su área urbana en clase Alta o Muy alta.</div>';
}

// ---------- Leyenda dinámica: muestra solo las capas encendidas ----------
var DEF_LEYENDA = {
  ia: function () { return '<h4>Susceptibilidad (IA)</h4>' + [5, 4, 3, 2, 1].map(function (k) { return '<i style="background:' + CLASES[k][1] + '"></i>' + CLASES[k][0]; }).join('<br>'); },
  atlas: function () { return '<h4>Atlas: peligro por inundación</h4>' + ['Muy Alto', 'Alto', 'Medio', 'Bajo', 'Muy Bajo'].map(function (k) { return '<i style="background:' + ATLAS[k] + '"></i>' + k; }).join('<br>'); },
  ench: function () { return '<h4>Encharcamientos reportados</h4>' + [2016, 2017, 2018].map(function (a) { return '<i class="pt" style="background:' + COL_ANIO[a] + '"></i>' + a; }).join('<br>'); },
  rios: function () { return '<i class="ln"></i>Río o canal'; },
  desn: function () { return '<i class="ln des"></i>Paso a desnivel'; },
  alc: function () { return '<i class="ln alc"></i>Límite de alcaldía'; },
  lago: function () { return '<i style="background:#2f7fc1"></i>Antiguo lago (Zona III lacustre)'; }
};
function leyendaDinamica(map, capas, pos) {
  var ctl = L.control({ position: pos || 'bottomright' }), div;
  ctl.onAdd = function () { div = L.DomUtil.create('div', 'leyenda'); actualizar(); return div; };
  function actualizar() {
    if (!div) return;
    var partes = [];
    Object.keys(capas).forEach(function (k) { if (capas[k] && map.hasLayer(capas[k]) && DEF_LEYENDA[k]) partes.push('<div class="ley-bloque">' + DEF_LEYENDA[k]() + '</div>'); });
    div.innerHTML = partes.join('') || '<i>Sin capas temáticas activas</i>';
  }
  map.on('layeradd layerremove', actualizar);
  ctl.addTo(map);
  return actualizar;
}

// ---------- Botón de pantalla completa ----------
function controlPantallaCompleta(map) {
  var c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    var a = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    a.href = '#'; a.title = 'Pantalla completa'; a.innerHTML = '⛶';
    L.DomEvent.on(a, 'click', function (e) {
      L.DomEvent.preventDefault(e);
      var el = map.getContainer();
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
  var c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    var a = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    a.href = '#'; a.title = 'Ir a mi ubicación'; a.innerHTML = '◎';
    L.DomEvent.on(a, 'click', function (e) { L.DomEvent.preventDefault(e); map.locate({ setView: true, maxZoom: 16 }); });
    return a;
  };
  c.addTo(map);
  map.on('locationfound', function (e) { if (alEncontrar) alEncontrar(e.latlng); });
  map.on('locationerror', function () { alert('No fue posible obtener tu ubicación.'); });
}

// ---------- Aviso de carga ----------
function aviso(map, texto) {
  var d = L.DomUtil.create('div', 'cargando', map.getContainer());
  d.textContent = texto; return d;
}

// ---------- Ficha de una celda (probabilidad, factores y lluvia NASA POWER) ----------
var MODELO = null;
function nivel(v, p, inverso) {
  if (v == null || !p) return '';
  var alto = inverso ? v <= p[1] : v >= p[3], bajo = inverso ? v >= p[3] : v <= p[1];
  return alto ? ' <span class="sube">▲ favorece</span>' : (bajo ? ' <span class="baja">▼ reduce</span>' : '');
}
function htmlCelda(p, lugar) {
  var P = (MODELO && MODELO.percentiles) || {}, cl = CLASES[p.c];
  var zonas = { 1: 'I · Lomas', 2: 'II · Transición', 3: 'III · Lacustre' };
  return '<div class="popup">' + (lugar ? '<div class="lugar">📍 ' + lugar + '</div>' : '') +
    '<h3>Susceptibilidad: <span class="clase" style="background:' + cl[1] + ';color:' + (p.c >= 3 ? '#fff' : '#333') + '">' + cl[0] + '</span></h3>' +
    'Probabilidad estimada por la IA: <b>' + p.p + ' %</b><br>' + (p.a || '') +
    (p.n ? '<br><b>' + p.n + '</b> encharcamiento(s) reportado(s) en esta celda (2016–2018)' : '') +
    '<table>' +
    '<tr><td>Altitud</td><td>' + p.e + ' m' + nivel(p.e, P.elev, true) + '</td></tr>' +
    '<tr><td>Altura sobre el drenaje</td><td>' + (+p.h).toFixed(1) + ' m' + nivel(p.h, P.hand, true) + '</td></tr>' +
    '<tr><td>Pendiente</td><td>' + (+p.pe).toFixed(1) + '°' + nivel(p.pe, P.pend, true) + '</td></tr>' +
    '<tr><td>Vialidad primaria</td><td>' + p.dv + ' m' + nivel(p.dv, P.dist_via, true) + '</td></tr>' +
    '<tr><td>Paso a desnivel</td><td>' + (p.dd / 1000).toFixed(1) + ' km' + nivel(p.dd, P.dist_desnivel, true) + '</td></tr>' +
    '<tr><td>Río o canal</td><td>' + p.dr + ' m' + nivel(p.dr, P.dist_rio, true) + '</td></tr>' +
    '<tr><td>Lluvia jun–sep (normal 1981–2010)</td><td>' + p.ll + ' mm' + nivel(p.ll, P.lluvia_temp, false) + '</td></tr>' +
    '<tr><td>Zona geotécnica</td><td>' + (zonas[p.zg] || '–') + '</td></tr>' +
    '</table><div class="lluvia" id="lluvia">Consultando lluvia mensual en NASA POWER…</div></div>';
}
function abrirCelda(map, p, latlng, lugar) {
  if (map.getContainer().classList.contains('midiendo')) return;   // en modo medición no se abren fichas
  L.popup({ maxWidth: 330 }).setLatLng(latlng).setContent(htmlCelda(p, lugar) + htmlAlcaldia(p.a)).openOn(map);
  lluviaNASA(latlng);
}
function lluviaNASA(ll) {
  var url = 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG&longitude=' +
            ll.lng.toFixed(3) + '&latitude=' + ll.lat.toFixed(3) + '&format=JSON';
  fetch(url).then(function (r) { return r.json(); }).then(function (j) {
    var v = j.properties.parameter.PRECTOTCORR, meses = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    var dias = [31,28,31,30,31,30,31,31,30,31,30,31];
    var mm = meses.map(function (m, i) { return v[m] * dias[i]; });
    var max = Math.max.apply(null, mm), w = 290, h = 70, bw = w / 12;
    var barras = mm.map(function (x, i) {
      var bh = x / max * (h - 14);
      return '<rect x="' + (i * bw + 2) + '" y="' + (h - 12 - bh) + '" width="' + (bw - 4) + '" height="' + bh + '" fill="' + (i >= 5 && i <= 8 ? '#087e8b' : '#9fb3c8') + '"/>' +
             '<text x="' + (i * bw + bw / 2) + '" y="' + (h - 2) + '" font-size="9" text-anchor="middle" fill="#555">' + 'EFMAMJJASOND'[i] + '</text>';
    }).join('');
    var rango = (j.header && j.header.range) ? (j.header.range.match(/(\d{4})\D+(\d{4})/) || []).slice(1).join('–') : '';
    var el = document.getElementById('lluvia');
    if (el) el.innerHTML = '<b>Lluvia mensual promedio (NASA POWER' + (rango ? ', ' + rango : '') + '):</b> ' +
      Math.round(mm.reduce(function (a, b) { return a + b; }, 0)) + ' mm/año<svg width="' + w + '" height="' + h + '">' + barras + '</svg>';
  }).catch(function () { var el = document.getElementById('lluvia'); if (el) el.textContent = 'No se pudo consultar NASA POWER.'; });
}

// Busca la celda que contiene un punto (o la más cercana a menos de 300 m)
function celdaEn(capa, ll) {
  var hit = null;
  capa.eachLayer(function (l) { if (!hit && l.getBounds().contains(ll)) hit = l; });
  if (!hit) { var dmin = 300; capa.eachLayer(function (l) { var d = l.getBounds().getCenter().distanceTo(ll); if (d < dmin) { dmin = d; hit = l; } }); }
  return hit;
}

// ---------- Herramienta de medición de distancias ----------
function controlMedicion(map) {
  var activo = false, puntos = [], linea = null, marcas = L.layerGroup().addTo(map), etiqueta = null, boton;
  function formato(m) { return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m'; }
  function limpiar() { puntos = []; marcas.clearLayers(); linea = null; etiqueta = null; }
  function alClic(e) {
    puntos.push(e.latlng);
    L.circleMarker(e.latlng, { radius: 4, color: '#e4572e', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(marcas);
    if (!linea) linea = L.polyline(puntos, { color: '#e4572e', weight: 3, dashArray: '6,6' }).addTo(marcas);
    else linea.setLatLngs(puntos);
    var total = 0;
    for (var i = 1; i < puntos.length; i++) total += map.distance(puntos[i - 1], puntos[i]);
    if (etiqueta) marcas.removeLayer(etiqueta);
    etiqueta = L.marker(e.latlng, { opacity: 0, interactive: false }).bindTooltip('Distancia: ' + formato(total), { permanent: true, direction: 'right', className: 'tt-medida' }).addTo(marcas);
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
  var c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    boton = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    boton.href = '#'; boton.title = 'Medir distancia (clic en el mapa para agregar puntos; clic de nuevo aquí para terminar)'; boton.innerHTML = '📏';
    L.DomEvent.on(boton, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); alternar(); });
    return boton;
  };
  c.addTo(map);
}

// ---------- "La ciudad que fue lago": cortina deslizable sobre el mapa ----------
// Izquierda: antigua zona lacustre (Zona III del Atlas). Derecha: el mapa de hoy.
function controlLago(map, datosLago, alCambiar) {
  var pane = map.createPane('lago'); pane.style.zIndex = 450; pane.style.pointerEvents = 'none';
  var capa = L.geoJSON(datosLago, { pane: 'lago', renderer: L.svg({ pane: 'lago', padding: 1 }), interactive: false,
    style: { color: '#0d4f8b', weight: 1.5, fillColor: '#2f7fc1', fillOpacity: 0.72 } });
  var activo = false, razon = 0.5, boton;
  var cont = map.getContainer();
  var divisor = L.DomUtil.create('div', 'lago-divisor', cont);
  divisor.innerHTML = '<div class="lago-asa" title="Arrastra para comparar">⇔</div>' +
    '<div class="lago-tit izq">🌊 Antes: el lago</div><div class="lago-tit der">Hoy: la ciudad</div>';
  L.DomEvent.disableClickPropagation(divisor);
  function recortar() {
    if (!activo) return;
    var t = map.getSize(), nw = map.containerPointToLayerPoint([0, 0]), se = map.containerPointToLayerPoint(t);
    var x = nw.x + t.x * razon;
    pane.style.clip = 'rect(' + nw.y + 'px,' + x + 'px,' + se.y + 'px,' + nw.x + 'px)';
    divisor.style.left = (t.x * razon) + 'px';
    divisor.classList.toggle('sin-izq', razon < 0.18); divisor.classList.toggle('sin-der', razon > 0.82); divisor.classList.toggle('lleno', razon > 0.98);
  }
  function fijarRazon(r) { razon = Math.max(0, Math.min(1, r)); recortar(); }
  var arrastrando = false;
  L.DomEvent.on(divisor, 'pointerdown', function (e) { arrastrando = true; map.dragging.disable(); divisor.setPointerCapture(e.pointerId); });
  L.DomEvent.on(divisor, 'pointermove', function (e) {
    if (!arrastrando) return;
    var r = cont.getBoundingClientRect(); fijarRazon((e.clientX - r.left) / r.width);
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
  var c = L.control({ position: 'topleft' });
  c.onAdd = function () {
    boton = L.DomUtil.create('a', 'leaflet-bar ctl-boton');
    boton.href = '#'; boton.title = 'La ciudad que fue lago: compara el antiguo lago con el mapa de hoy'; boton.innerHTML = '🌊';
    L.DomEvent.on(boton, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); poner(!activo); });
    return boton;
  };
  c.addTo(map);
  return {
    poner: poner, activo: function () { return activo; },
    animarA: function (destino, ms) {   // mueve la cortina suavemente (para el recorrido guiado)
      var ini = razon, t0 = performance.now();
      (function paso(t) { var k = Math.min(1, (t - t0) / ms); k = k * k * (3 - 2 * k); fijarRazon(ini + (destino - ini) * k); if (k < 1) requestAnimationFrame(paso); })(t0);
    },
    fijar: fijarRazon, capa: capa
  };
}
