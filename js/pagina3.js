// Página 3 · Explorador local (Local Details): buscador, filtros, ubicación y ficha por celda
const map = crearMapa('mapa3', [19.40, -99.12], 13);
const base = mapasBase(); base[BASE_OSM].addTo(map);
if (LANG === 'en') document.title = '3 · Local explorer | Where does Mexico City flood?';
if (LANG === 'en') { document.getElementById('q').placeholder = 'e.g. Pantitlán, Iztacalco'; document.getElementById('fAlc').options[0].textContent = 'Whole city'; }
const av = aviso(map, T('Cargando mapa…', 'Loading map…'));
let DATOS = {}, ia = null, ench = null, alcCapa = null, rios = null, desn = null, ctlCapas = null, refrescarLeyenda = null;
let marca = null;

function filtrosActuales() {
  return {
    alc: document.getElementById('fAlc').value,
    clases: Array.prototype.slice.call(document.querySelectorAll('.fClase:checked')).map(function (x) { return +x.value; }),
    anios: Array.prototype.slice.call(document.querySelectorAll('.fAnio:checked')).map(function (x) { return +x.value; })
  };
}
function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/^LA /, ''); }

function dibujar() {
  const F = filtrosActuales();
  const iaOn = !ia || map.hasLayer(ia), enchOn = !ench || map.hasLayer(ench);
  if (ia) { ctlCapas.removeLayer(ia); map.removeLayer(ia); }
  if (ench) { ctlCapas.removeLayer(ench); map.removeLayer(ench); }
  let nCeldas = 0, nPts = 0;
  ia = capaSusceptibilidad(DATOS.sus, function (p, ll) { abrirCelda(map, p, ll); }, function (f) {
    let ok = F.clases.indexOf(f.properties.c) >= 0 && (!F.alc || f.properties.a === F.alc);
    if (ok) nCeldas++; return ok;
  });
  ench = capaEncharcamientos(DATOS.ench, function (f) {
    const ok = F.anios.indexOf(f.properties.anio) >= 0 && (!F.alc || norm(f.properties.alc).indexOf(norm(F.alc).split(' ')[0]) === 0);
    if (ok) nPts++; return ok;
  });
  if (iaOn) ia.addTo(map);
  if (enchOn) ench.addTo(map);
  ctlCapas.addOverlay(ia, T('Susceptibilidad (modelo de IA)', 'Susceptibility (AI model)'));
  ctlCapas.addOverlay(ench, T('Encharcamientos 2016–2018', 'Floodings 2016–2018'));
  refrescarLeyenda = leyendaDinamica._actual(ia, ench);
  document.getElementById('contador').textContent = nCeldas.toLocaleString('es-MX') + T(' celdas visibles (', ' visible cells (') + (nCeldas * 0.04).toFixed(0) + ' km²) · ' + nPts + T(' encharcamientos', ' floodings');
}

Promise.all([getJSON('data/modelo.json'), getJSON('data/susceptibilidad.geojson'), getJSON('data/encharcamientos.geojson'),
             getJSON('data/alcaldias.geojson'), getJSON('data/rios.geojson'), getJSON('data/desniveles.geojson')])
.then(function (d) {
  MODELO = d[0];
  d[3].features.forEach(function (f) { ESTAD_ALC[f.properties.nombre] = f.properties; }); DATOS.sus = d[1]; DATOS.ench = d[2]; DATOS.alc = d[3];
  alcCapa = capaAlcaldias(d[3]).addTo(map);
  rios = capaRios(d[4]); desn = capaDesniveles(d[5]);
  ctlCapas = L.control.layers(base, { [T('Límites de alcaldías', 'Borough boundaries')]: alcCapa, [T('Ríos y canales', 'Rivers and canals')]: rios, [T('Pasos a desnivel (OSM)', 'Underpasses (OSM)')]: desn }, { collapsed: true }).addTo(map);

  // Leyenda dinámica que siempre apunta a las capas filtradas más recientes
  const capasLeyenda = { ia: null, ench: null, rios: rios, desn: desn, alc: alcCapa };
  const actualizar = leyendaDinamica(map, capasLeyenda);
  leyendaDinamica._actual = function (nIa, nEnch) { capasLeyenda.ia = nIa; capasLeyenda.ench = nEnch; actualizar(); return actualizar; };

  // Opciones de filtros
  const sel = document.getElementById('fAlc');
  d[3].features.map(function (f) { return f.properties; }).filter(function (p) { return p.celdas > 0; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); })
    .forEach(function (p) { const o = document.createElement('option'); o.value = p.nombre; o.textContent = p.nombre; sel.appendChild(o); });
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
  abrirDesdeLink();
}).catch(function (e) { av.textContent = T('No se pudieron cargar los datos: ', 'Data could not be loaded: ') + e; });

// Ir a un punto y abrir su ficha
function irYMostrar(ll, lugar, zoom) {
  if (marca) map.removeLayer(marca);
  marca = L.circleMarker(ll, { radius: 8, color: '#e4572e', weight: 3, fill: false }).addTo(map);
  if (ia && !map.hasLayer(ia)) map.addLayer(ia);
  map.flyTo(ll, zoom || 15, { duration: 1.2 });
  map.once('moveend', function () {
    let c = ia ? celdaEn(ia, ll) : null;
    if (c) abrirCelda(map, c.feature.properties, ll, lugar);
    else L.popup().setLatLng(ll).setContent('<b>' + (lugar || T('Punto', 'Point')) + '</b><br>' + T('Este punto está fuera de la zona urbana analizada o la ocultan los filtros activos.', 'This point is outside the analyzed urban area or hidden by the active filters.')).openOn(map);
  });
}

// Buscador a un solo clic (Nominatim / OpenStreetMap)
document.getElementById('buscador').addEventListener('submit', function (e) {
  e.preventDefault();
  let q = document.getElementById('q').value.trim();
  if (!q) return;
  fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&viewbox=-99.37,19.60,-98.94,19.04&bounded=1&q=' + encodeURIComponent(q))
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (!res.length) { alert(T('No encontré ese lugar dentro de la CDMX.', 'That place was not found inside Mexico City.')); return; }
      irYMostrar(L.latLng(+res[0].lat, +res[0].lon), res[0].display_name.split(',').slice(0, 2).join(','));
    });
});

// Botón de ubicación del usuario
controlUbicacion(map, function (ll) { setTimeout(function () { irYMostrar(ll, T('Tu ubicación', 'Your location')); }, 300); });

// Lugares de ejemplo
document.querySelectorAll('a.ir').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault();
    let v = a.dataset.ll.split(',').map(Number);
    irYMostrar(L.latLng(v[0], v[1]), a.textContent.split('(')[0].trim(), v[2]);
  });
});


// =====================================================================
// Animación: la temporada de lluvias mes por mes (encharcamientos con fecha)
// =====================================================================
const MESES = LANG === 'en' ? ['January','February','March','April','May','June','July','August','September','October','November','December'] :
  ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const ANIM = { on: false, timer: null };
let LLUVIA_CDMX = null;   // mm por mes en el centro de la ciudad (NASA POWER), se consulta una vez
function cargarLluviaCiudad() {
  if (LLUVIA_CDMX) return Promise.resolve(LLUVIA_CDMX);
  return fetch('https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG&longitude=-99.130&latitude=19.400&format=JSON')
    .then(function (r) { return r.json(); }).then(function (j) {
      const v = j.properties.parameter.PRECTOTCORR, k = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], d = [31,28,31,30,31,30,31,31,30,31,30,31];
      LLUVIA_CDMX = k.map(function (m, i) { return Math.round(v[m] * d[i]); }); return LLUVIA_CDMX;
    }).catch(function () { return null; });
}
function animarTemporada() {
  if (ANIM.on) { detenerTemporada(); return; }
  if (!DATOS.ench) return;
  const btn = document.getElementById('btnTemp');
  ANIM.on = true; btn.textContent = T('■ Detener animación', '■ Stop animation');
  if (window.innerWidth <= 900) document.getElementById('mapa3').scrollIntoView();
  ANIM.vista = { c: map.getCenter(), z: map.getZoom() }; ANIM.enchOn = map.hasLayer(ench);
  map.closePopup(); if (ench) map.removeLayer(ench);
  map.getContainer().classList.add('animando');
  const porMes = MESES.map(function () { return []; });
  DATOS.ench.features.forEach(function (f) {
    let m = /^\d{2}\/(\d{2})\/\d{4}$/.exec(f.properties.f || ''); if (m) porMes[+m[1] - 1].push(f);
  });
  const total = porMes.reduce(function (a, x) { return a + x.length; }, 0), maxMes = Math.max.apply(null, porMes.map(function (x) { return x.length; }));
  const svg = L.svg({ padding: 0.5 });
  ANIM.grupo = L.layerGroup().addTo(map);
  ANIM.reloj = L.DomUtil.create('div', 'reloj-mes', map.getContainer());
  map.flyToBounds(alcCapa.getBounds(), { duration: 1.2, paddingTopLeft: [10, 190], paddingBottomRight: [10, 10] });
  cargarLluviaCiudad().then(function (lluvia) {
    let i = 0, acum = 0;
    function grafica(mes) {
      const w = 280, h = 46, bw = w / 12, maxLl = lluvia ? Math.max.apply(null, lluvia) : 1;
      return '<svg width="' + w + '" height="' + (h + 12) + '" viewBox="0 0 ' + w + ' ' + (h + 12) + '">' + MESES.map(function (n, k) {
        let x = k * bw, hE = porMes[k].length / maxMes * h, hL = lluvia ? lluvia[k] / maxLl * h : 0, act = k === mes, pas = k <= mes;
        return (lluvia ? '<rect x="' + (x + 2) + '" y="' + (h - hL) + '" width="' + (bw - 4) + '" height="' + hL + '" fill="rgba(159,227,234,' + (pas ? .35 : .12) + ')"/>' : '') +
          '<rect x="' + (x + bw / 2 - 4) + '" y="' + (h - hE) + '" width="8" height="' + hE + '" fill="' + (act ? '#e4572e' : (pas ? '#f2c14e' : 'rgba(255,255,255,.25)')) + '"/>' +
          '<text x="' + (x + bw / 2) + '" y="' + (h + 11) + '" font-size="9" text-anchor="middle" fill="' + (act ? '#fff' : 'rgba(255,255,255,.6)') + '">' + T('EFMAMJJASOND', 'JFMAMJJASOND')[k] + '</text>';
      }).join('') + '</svg>';
    }
    function paso() {
      if (!ANIM.on) return;
      if (i === 12) {
        const lluviosa = porMes.slice(5, 9).reduce(function (a, x) { return a + x.length; }, 0);
        ANIM.reloj.innerHTML = '<div class="mes">' + T('Junio – septiembre', 'June – September') + '</div><div class="dato"><b>' + Math.floor(lluviosa / total * 100) + ' %</b> ' + T('de los ' + total +
          ' encharcamientos con fecha ocurre en la temporada de lluvias', 'of the ' + total + ' dated floodings happen in the rainy season') + '</div>' + grafica(11).replace(/#e4572e/g, '#f2c14e');
        ANIM.timer = setTimeout(detenerTemporada, 6000); return;
      }
      ANIM.grupo.eachLayer(function (l) { l.setStyle({ radius: 3, fillColor: '#5b6b78', color: '#fff', weight: 0.6, fillOpacity: 0.55 }); });
      porMes[i].forEach(function (f) {
        const c = f.geometry.coordinates;
        L.circleMarker([c[1], c[0]], { renderer: svg, className: 'pt-mes', radius: 6, color: '#fff', weight: 1.5, fillColor: '#e4572e', fillOpacity: 0.95, interactive: false }).addTo(ANIM.grupo);
      });
      acum += porMes[i].length;
      ANIM.reloj.innerHTML = '<div class="mes">' + MESES[i] + '</div><div class="dato"><b>' + porMes[i].length + '</b> ' + T('encharcamientos este mes', 'floodings this month') +
        (lluvia ? T(' · lluvia promedio ', ' · average rainfall ') + '<b>' + lluvia[i] + ' mm</b>' : '') + '</div>' + grafica(i) +
        '<div class="dato" style="font-size:11px;opacity:.75">' + T('Barras rojas/amarillas: encharcamientos 2016–2018 · fondo: lluvia (NASA POWER)', 'Red/yellow bars: floodings 2016–2018 · background: rainfall (NASA POWER)') + '</div>';
      i++; ANIM.timer = setTimeout(paso, porMes[i - 1].length > 60 ? 1900 : 1200);
    }
    setTimeout(paso, 1300);
  });
}
function detenerTemporada() {
  ANIM.on = false; clearTimeout(ANIM.timer);
  if (ANIM.grupo) map.removeLayer(ANIM.grupo);
  if (ANIM.reloj) ANIM.reloj.remove();
  map.getContainer().classList.remove('animando');
  if (ANIM.enchOn && ench) map.addLayer(ench);
  if (ANIM.vista) map.flyTo(ANIM.vista.c, ANIM.vista.z, { duration: 1.2 });
  document.getElementById('btnTemp').textContent = T('▶ Ver la temporada de lluvias en el mapa', '▶ Play the rainy season on the map');
}
document.getElementById('btnTemp').addEventListener('click', animarTemporada);

// Si se abrió con un link compartido (#ll=lat,lng), ir a esa celda
function abrirDesdeLink() {
  const m = /ll=(-?[\d.]+),(-?[\d.]+)/.exec(location.hash);
  if (m) irYMostrar(L.latLng(+m[1], +m[2]), T('Celda compartida', 'Shared cell'), 16);
}
window.addEventListener('hashchange', abrirDesdeLink);
