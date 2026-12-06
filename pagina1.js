// Página 1 · Panorama general (Global Overview)
var map = crearMapa('mapa1', [19.39, -99.13], 11);
var base = mapasBase(); base['Gris claro (Esri)'].addTo(map);
var av = aviso(map, 'Cargando mapa…');

Promise.all([getJSON('modelo.json'), getJSON('susceptibilidad.geojson'), getJSON('alcaldias.geojson'), getJSON('encharcamientos.geojson')])
.then(function (d) {
  MODELO = d[0];
  d[2].features.forEach(function (f) { ESTAD_ALC[f.properties.nombre] = f.properties; });
  var ia = capaSusceptibilidad(d[1], function (p, ll) { abrirCelda(map, p, ll); }).addTo(map);
  var alc = capaAlcaldias(d[2]).addTo(map);
  var ench = capaEncharcamientos(d[3]);
  L.control.layers(base, {
    'Susceptibilidad (modelo de IA)': ia, 'Límites de alcaldías': alc, 'Encharcamientos 2016–2018': ench
  }, { collapsed: true }).addTo(map);
  leyendaDinamica(map, { ia: ia, alc: alc, ench: ench });
  map.fitBounds(ia.getBounds());
  av.remove();

  // Cifras clave
  var tab = MODELO.tabla_cv, tot = tab.reduce(function (a, r) { return a + r.ench; }, 0);
  var top25 = tab.filter(function (r) { return r.clase_cv >= 3; }).reduce(function (a, r) { return a + r.ench; }, 0) / tot * 100;
  document.getElementById('cifras').innerHTML =
    '<div class="cifra"><b>' + MODELO.encharcamientos.toLocaleString('es-MX') + '</b><span>encharcamientos en la zona urbana analizada (2016–2018)</span></div>' +
    '<div class="cifra"><b>' + MODELO.celdas.toLocaleString('es-MX') + '</b><span>celdas de 200 m analizadas</span></div>' +
    '<div class="cifra"><b>16</b><span>variables de relieve, agua, suelo y ciudad</span></div>' +
    '<div class="cifra"><b>' + MODELO.auc_cv_espacial.toFixed(2) + '</b><span>AUC en zonas no vistas (Atlas oficial: ' + MODELO.auc_atlas.toFixed(2) + ')</span></div>' +
    '<div class="cifra destacada"><b>' + Math.round(top25) + ' %</b><span>de los encharcamientos cae en el 25 % de la ciudad que la IA marca como media, alta o muy alta</span></div>';

  // Ranking de alcaldías
  var arr = d[2].features.map(function (f) { return f.properties; }).filter(function (p) { return p.celdas > 0; })
    .sort(function (a, b) { return b.alta - a.alta; });
  var max = arr[0].alta;
  document.getElementById('ranking').innerHTML = arr.slice(0, 8).map(function (p) {
    return '<div class="barra"><span class="nom">' + p.nombre + '</span><span class="bar g-relieve" style="width:' + (p.alta / max * 140) + 'px;background:#2c7fb8"></span><span class="val">' + p.alta.toFixed(1) + ' %</span></div>';
  }).join('');
}).catch(function (e) { av.textContent = 'No se pudieron cargar los datos: ' + e; });
