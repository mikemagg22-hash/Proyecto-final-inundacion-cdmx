// Página 3 · Explorador local (Local Details): buscador, filtros, ubicación y ficha por celda
var map = crearMapa('mapa3', [19.40, -99.12], 13);
var base = mapasBase(); base['OpenStreetMap'].addTo(map);
var av = aviso(map, 'Cargando mapa…');
var DATOS = {}, ia = null, ench = null, alcCapa = null, rios = null, desn = null, ctlCapas = null, refrescarLeyenda = null;
var marca = null;

function filtrosActuales() {
  return {
    alc: document.getElementById('fAlc').value,
    clases: Array.prototype.slice.call(document.querySelectorAll('.fClase:checked')).map(function (x) { return +x.value; }),
    anios: Array.prototype.slice.call(document.querySelectorAll('.fAnio:checked')).map(function (x) { return +x.value; })
  };
}
function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/^LA /, ''); }

function dibujar() {
  var F = filtrosActuales();
  var iaOn = !ia || map.hasLayer(ia), enchOn = !ench || map.hasLayer(ench);
  if (ia) { ctlCapas.removeLayer(ia); map.removeLayer(ia); }
  if (ench) { ctlCapas.removeLayer(ench); map.removeLayer(ench); }
  var nCeldas = 0, nPts = 0;
  ia = capaSusceptibilidad(DATOS.sus, function (p, ll) { abrirCelda(map, p, ll); }, function (f) {
    var ok = F.clases.indexOf(f.properties.c) >= 0 && (!F.alc || f.properties.a === F.alc);
    if (ok) nCeldas++; return ok;
  });
  ench = capaEncharcamientos(DATOS.ench, function (f) {
    var ok = F.anios.indexOf(f.properties.anio) >= 0 && (!F.alc || norm(f.properties.alc).indexOf(norm(F.alc).split(' ')[0]) === 0);
    if (ok) nPts++; return ok;
  });
  if (iaOn) ia.addTo(map);
  if (enchOn) ench.addTo(map);
  ctlCapas.addOverlay(ia, 'Susceptibilidad (modelo de IA)');
  ctlCapas.addOverlay(ench, 'Encharcamientos 2016–2018');
  refrescarLeyenda = leyendaDinamica._actual(ia, ench);
  document.getElementById('contador').textContent = nCeldas.toLocaleString('es-MX') + ' celdas visibles (' + (nCeldas * 0.04).toFixed(0) + ' km²) · ' + nPts + ' encharcamientos';
}

Promise.all([getJSON('modelo.json'), getJSON('susceptibilidad.geojson'), getJSON('encharcamientos.geojson'),
             getJSON('alcaldias.geojson'), getJSON('rios.geojson'), getJSON('desniveles.geojson')])
.then(function (d) {
  MODELO = d[0];
  d[3].features.forEach(function (f) { ESTAD_ALC[f.properties.nombre] = f.properties; }); DATOS.sus = d[1]; DATOS.ench = d[2]; DATOS.alc = d[3];
  alcCapa = capaAlcaldias(d[3]).addTo(map);
  rios = capaRios(d[4]); desn = capaDesniveles(d[5]);
  ctlCapas = L.control.layers(base, { 'Límites de alcaldías': alcCapa, 'Ríos y canales': rios, 'Pasos a desnivel (OSM)': desn }, { collapsed: true }).addTo(map);

  // Leyenda dinámica que siempre apunta a las capas filtradas más recientes
  var capasLeyenda = { ia: null, ench: null, rios: rios, desn: desn, alc: alcCapa };
  var actualizar = leyendaDinamica(map, capasLeyenda);
  leyendaDinamica._actual = function (nIa, nEnch) { capasLeyenda.ia = nIa; capasLeyenda.ench = nEnch; actualizar(); return actualizar; };

  // Opciones de filtros
  var sel = document.getElementById('fAlc');
  d[3].features.map(function (f) { return f.properties; }).filter(function (p) { return p.celdas > 0; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); })
    .forEach(function (p) { var o = document.createElement('option'); o.value = p.nombre; o.textContent = p.nombre; sel.appendChild(o); });
  document.getElementById('fClases').innerHTML = [5, 4, 3, 2, 1].map(function (k) {
    return '<label><input type="checkbox" class="fClase" value="' + k + '" checked><span class="chip" style="background:' + CLASES[k][1] + '"></span>' + CLASES[k][0] + '</label>';
  }).join('');
  document.querySelectorAll('.fClase, .fAnio').forEach(function (x) { x.addEventListener('change', dibujar); });
  sel.addEventListener('change', function () {
    dibujar();
    if (sel.value) {
      alcCapa.eachLayer(function (l) { if (l.feature.properties.nombre === sel.value) map.flyToBounds(l.getBounds(), { duration: 1 }); });
    } else map.flyToBounds(alcCapa.getBounds(), { duration: 1 });
  });

  dibujar();
  av.remove();
}).catch(function (e) { av.textContent = 'No se pudieron cargar los datos: ' + e; });

// Ir a un punto y abrir su ficha
function irYMostrar(ll, lugar, zoom) {
  if (marca) map.removeLayer(marca);
  marca = L.circleMarker(ll, { radius: 8, color: '#e4572e', weight: 3, fill: false }).addTo(map);
  if (ia && !map.hasLayer(ia)) map.addLayer(ia);
  map.flyTo(ll, zoom || 15, { duration: 1.2 });
  map.once('moveend', function () {
    var c = ia ? celdaEn(ia, ll) : null;
    if (c) abrirCelda(map, c.feature.properties, ll, lugar);
    else L.popup().setLatLng(ll).setContent('<b>' + (lugar || 'Punto') + '</b><br>Este punto está fuera de la zona urbana analizada o la ocultan los filtros activos.').openOn(map);
  });
}

// Buscador a un solo clic (Nominatim / OpenStreetMap)
document.getElementById('buscador').addEventListener('submit', function (e) {
  e.preventDefault();
  var q = document.getElementById('q').value.trim();
  if (!q) return;
  fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&viewbox=-99.37,19.60,-98.94,19.04&bounded=1&q=' + encodeURIComponent(q))
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (!res.length) { alert('No encontré ese lugar dentro de la CDMX.'); return; }
      irYMostrar(L.latLng(+res[0].lat, +res[0].lon), res[0].display_name.split(',').slice(0, 2).join(','));
    });
});

// Botón de ubicación del usuario
controlUbicacion(map, function (ll) { setTimeout(function () { irYMostrar(ll, 'Tu ubicación'); }, 300); });

// Lugares de ejemplo
document.querySelectorAll('a.ir').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault();
    var v = a.dataset.ll.split(',').map(Number);
    irYMostrar(L.latLng(v[0], v[1]), a.textContent.split('(')[0].trim(), v[2]);
  });
});
