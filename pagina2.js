// Página 2 · Factores y validación: dos mapas sincronizados (IA vs. Atlas)
var mapA = crearMapa('mapa2a', [19.40, -99.12], 12);
var mapB = crearMapa('mapa2b', [19.40, -99.12], 12);
var baseA = mapasBase(), baseB = mapasBase();
baseA['Gris claro (Esri)'].addTo(mapA); baseB['Gris claro (Esri)'].addTo(mapB);

// Sincronización de vistas entre los dos mapas
var sincronizando = false;
function sincronizar(origen, destino) {
  origen.on('move', function () {
    if (sincronizando) return;
    sincronizando = true;
    destino.setView(origen.getCenter(), origen.getZoom(), { animate: false });
    sincronizando = false;
  });
}
sincronizar(mapA, mapB); sincronizar(mapB, mapA);

var av = aviso(mapA, 'Cargando mapas…');
var NOMBRES = {
  dens_vial: ['Densidad de vialidades primarias', 'ciudad'], tpi: ['Posición topográfica (zona baja)', 'relieve'],
  dens_pob: ['Densidad de población', 'ciudad'], dist_via: ['Distancia a vialidad primaria', 'ciudad'],
  pend: ['Pendiente del terreno', 'relieve'], elev: ['Altitud', 'relieve'], dist_desnivel: ['Distancia a paso a desnivel', 'ciudad'],
  hand: ['Altura sobre el drenaje (HAND)', 'relieve'], dist_rio: ['Distancia a ríos', 'agua'], lluvia_temp: ['Lluvia de temporada', 'agua'],
  dist_agua: ['Distancia a cuerpos de agua', 'agua'], depresion: ['Depresiones del terreno', 'relieve'], twi: ['Índice de humedad (TWI)', 'relieve'],
  logacc: ['Acumulación de flujo', 'relieve'], hundimiento: ['Zona de hundimiento', 'suelo'], zona_geo: ['Zona geotécnica', 'suelo']
};

Promise.all([getJSON('modelo.json'), getJSON('susceptibilidad.geojson'), getJSON('atlas_inundacion_ageb.geojson'),
             getJSON('rios.geojson'), getJSON('desniveles.geojson')])
.then(function (d) {
  MODELO = d[0];
  // Mapa 2a: IA
  var ia = capaSusceptibilidad(d[1], function (p, ll) { abrirCelda(mapA, p, ll); }).addTo(mapA);
  var riosA = capaRios(d[3]).addTo(mapA), desn = capaDesniveles(d[4]).addTo(mapA);
  L.control.layers(baseA, { 'Susceptibilidad (IA)': ia, 'Ríos y canales': riosA, 'Pasos a desnivel (OSM)': desn }, { collapsed: true }).addTo(mapA);
  leyendaDinamica(mapA, { ia: ia, rios: riosA, desn: desn });
  // Mapa 2b: Atlas
  var atlas = capaAtlas(d[2]).addTo(mapB), riosB = capaRios(d[3]).addTo(mapB);
  L.control.layers(baseB, { 'Atlas: peligro por inundación (AGEB)': atlas, 'Ríos y canales': riosB }, { collapsed: true }).addTo(mapB);
  leyendaDinamica(mapB, { atlas: atlas, rios: riosB });
  av.remove();

  // Importancia de variables
  var imp = MODELO.importancia, max = Math.max.apply(null, Object.values(imp));
  document.getElementById('importancia').innerHTML = Object.keys(imp).map(function (k) {
    var n = NOMBRES[k] || [k, 'relieve'];
    return '<div class="barra"><span class="nom">' + n[0] + '</span><span class="bar g-' + n[1] + '" style="width:' + Math.max(2, imp[k] / max * 140) + 'px"></span><span class="val">' + (imp[k] * 100).toFixed(1) + '</span></div>';
  }).join('') + '<p class="nota"><span class="chip g-ciudad"></span>ciudad <span class="chip g-relieve"></span>relieve <span class="chip g-agua"></span>agua <span class="chip g-suelo"></span>suelo</p>';

  // Métricas
  var M = MODELO;
  document.getElementById('metricas').innerHTML =
    '<p class="nota">Solo el ' + (M.prevalencia * 100).toFixed(1) + ' % de las celdas tiene reportes (clases desbalanceadas). Por eso, además del AUC, se reportan PR-AUC, precisión, exhaustividad (recall) y F1. Todas las métricas son de validación espacial.</p>' +
    '<table class="efic"><tr><th>Métrica</th><th>IA</th><th>Atlas oficial</th><th>Azar</th></tr>' +
    '<tr><td>AUC-ROC</td><td><b>' + M.auc_cv_espacial.toFixed(2) + '</b></td><td>' + M.auc_atlas.toFixed(2) + '</td><td>0.50</td></tr>' +
    '<tr><td>PR-AUC</td><td><b>' + M.pr_auc.toFixed(3) + '</b></td><td>' + M.pr_auc_atlas.toFixed(3) + '</td><td>' + M.prevalencia.toFixed(3) + '</td></tr></table>' +
    '<table class="efic"><tr><th>Si se marca como «riesgo»…</th><th>Precisión</th><th>Recall</th><th>F1</th></tr>' +
    Object.keys(M.umbrales).map(function (k) {
      var u = M.umbrales[k];
      return '<tr><td>' + k + (u.pct_area ? ' (' + u.pct_area + ' % del área)' : '') + '</td><td>' + u.precision.toFixed(2) + '</td><td>' + u.recall.toFixed(2) + '</td><td><b>' + u.f1.toFixed(2) + '</b></td></tr>';
    }).join('') + '</table>' +
    '<p class="nota">Lectura: la PR-AUC del modelo es ' + (M.pr_auc / M.prevalencia).toFixed(1) + ' veces la del azar y más del doble que la del Atlas. Marcando el 25 % de la ciudad se detecta el ' +
    Math.round(M.umbrales['Media o superior (25 % del área)'].recall * 100) + ' % de las celdas con reportes. La precisión es baja porque muchos lugares susceptibles no tuvieron reporte en 2016–2018, lo cual no significa que no se encharquen.</p>';
}).catch(function (e) { av.textContent = 'No se pudieron cargar los datos: ' + e; });
