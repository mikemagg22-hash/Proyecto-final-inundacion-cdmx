// Página 2 · Factores y validación: dos mapas sincronizados (IA vs. Atlas)
const mapA = crearMapa('mapa2a', [19.40, -99.12], 12);
const mapB = crearMapa('mapa2b', [19.40, -99.12], 12);
const baseA = mapasBase(), baseB = mapasBase();
baseA[BASE_GRIS].addTo(mapA); baseB[BASE_GRIS].addTo(mapB);
if (LANG === 'en') document.title = '2 · Factors & validation | Where does Mexico City flood?';

// Sincronización de vistas entre los dos mapas
let sincronizando = false;
function sincronizar(origen, destino) {
  origen.on('move', function () {
    if (sincronizando) return;
    sincronizando = true;
    destino.setView(origen.getCenter(), origen.getZoom(), { animate: false });
    sincronizando = false;
  });
}
sincronizar(mapA, mapB); sincronizar(mapB, mapA);

const av = aviso(mapA, T('Cargando mapas…', 'Loading maps…'));
const NOMBRES = LANG === 'en' ? {
  dens_vial: ['Main-road density', 'ciudad'], tpi: ['Topographic position (low area)', 'relieve'],
  dens_pob: ['Population density', 'ciudad'], dist_via: ['Distance to main road', 'ciudad'],
  pend: ['Terrain slope', 'relieve'], elev: ['Elevation', 'relieve'], dist_desnivel: ['Distance to underpass', 'ciudad'],
  hand: ['Height above drainage (HAND)', 'relieve'], dist_rio: ['Distance to rivers', 'agua'], lluvia_temp: ['Rainy-season rainfall', 'agua'],
  dist_agua: ['Distance to water bodies', 'agua'], depresion: ['Terrain depressions', 'relieve'], twi: ['Wetness index (TWI)', 'relieve'],
  logacc: ['Flow accumulation', 'relieve'], hundimiento: ['Subsidence zone', 'suelo'], zona_geo: ['Geotechnical zone', 'suelo']
} : {
  dens_vial: ['Densidad de vialidades primarias', 'ciudad'], tpi: ['Posición topográfica (zona baja)', 'relieve'],
  dens_pob: ['Densidad de población', 'ciudad'], dist_via: ['Distancia a vialidad primaria', 'ciudad'],
  pend: ['Pendiente del terreno', 'relieve'], elev: ['Altitud', 'relieve'], dist_desnivel: ['Distancia a paso a desnivel', 'ciudad'],
  hand: ['Altura sobre el drenaje (HAND)', 'relieve'], dist_rio: ['Distancia a ríos', 'agua'], lluvia_temp: ['Lluvia de temporada', 'agua'],
  dist_agua: ['Distancia a cuerpos de agua', 'agua'], depresion: ['Depresiones del terreno', 'relieve'], twi: ['Índice de humedad (TWI)', 'relieve'],
  logacc: ['Acumulación de flujo', 'relieve'], hundimiento: ['Zona de hundimiento', 'suelo'], zona_geo: ['Zona geotécnica', 'suelo']
};

Promise.all([getJSON('data/modelo.json'), getJSON('data/susceptibilidad.geojson'), getJSON('data/atlas_inundacion_ageb.geojson'),
             getJSON('data/rios.geojson'), getJSON('data/desniveles.geojson'), cargarConf()])
.then(function (d) {
  MODELO = d[0];
  // Mapa 2a: IA
  const ia = capaSusceptibilidad(d[1], function (p, ll) { abrirCelda(mapA, p, ll); }).addTo(mapA);
  const riosA = capaRios(d[3]).addTo(mapA), desn = capaDesniveles(d[4]).addTo(mapA);
  const conf = capaConfianza(d[1]);
  L.control.layers(baseA, { [T('Susceptibilidad (IA)', 'Susceptibility (AI)')]: ia, [T('Confianza de la IA', 'AI confidence')]: conf,
    [T('Ríos y canales', 'Rivers and canals')]: riosA, [T('Pasos a desnivel (OSM)', 'Underpasses (OSM)')]: desn }, { collapsed: true }).addTo(mapA);
  leyendaDinamica(mapA, { ia: ia, conf: conf, rios: riosA, desn: desn });
  const btnC = document.getElementById('btnConf');
  btnC.addEventListener('click', function () {
    const ver = !mapA.hasLayer(conf);
    if (ver) { mapA.removeLayer(ia); mapA.addLayer(conf); } else { mapA.removeLayer(conf); mapA.addLayer(ia); }
    btnC.innerHTML = ver ? T('◀ Volver al mapa de susceptibilidad', '◀ Back to the susceptibility map') : ico('diana') + ' ' + T('Ver el mapa de confianza', 'Show the confidence map');
    if (window.innerWidth <= 900) document.getElementById('mapa2a').scrollIntoView();
  });
  // Mapa 2b: Atlas
  const atlas = capaAtlas(d[2]).addTo(mapB), riosB = capaRios(d[3]).addTo(mapB);
  L.control.layers(baseB, { [T('Atlas: peligro por inundación (AGEB)', 'Atlas: flood hazard (census tract)')]: atlas, [T('Ríos y canales', 'Rivers and canals')]: riosB }, { collapsed: true }).addTo(mapB);
  leyendaDinamica(mapB, { atlas: atlas, rios: riosB });
  av.remove();

  // Importancia de variables
  const imp = MODELO.importancia, max = Math.max.apply(null, Object.values(imp));
  document.getElementById('importancia').innerHTML = Object.keys(imp).map(function (k) {
    const n = NOMBRES[k] || [k, 'relieve'];
    return '<div class="barra"><span class="nom">' + n[0] + '</span><span class="bar g-' + n[1] + '" style="width:' + Math.max(2, imp[k] / max * 140) + 'px"></span><span class="val">' + (imp[k] * 100).toFixed(1) + '</span></div>';
  }).join('') + '<p class="nota"><span class="chip g-ciudad"></span>' + T('ciudad', 'city') + ' <span class="chip g-relieve"></span>' + T('relieve', 'terrain') + ' <span class="chip g-agua"></span>' + T('agua', 'water') + ' <span class="chip g-suelo"></span>' + T('suelo', 'soil') + '</p>';

  // Métricas
  const M = MODELO;
  document.getElementById('metricas').innerHTML =
    '<p class="nota">' + T('Solo el ' + (M.prevalencia * 100).toFixed(1) + ' % de las celdas tiene reportes (clases desbalanceadas). Por eso, además del AUC, se reportan PR-AUC, precisión, exhaustividad (recall) y F1. Todas las métricas son de validación espacial.',
      'Only ' + (M.prevalencia * 100).toFixed(1) + ' % of cells have reports (imbalanced classes). So besides AUC we report PR-AUC, precision, recall and F1. All metrics come from spatial validation.') + '</p>' +
    '<table class="efic"><tr><th>' + T('Métrica', 'Metric') + '</th><th>' + T('IA', 'AI') + '</th><th>' + T('Atlas oficial', 'Official Atlas') + '</th><th>' + T('Azar (línea base)', 'Random (baseline)') + '</th></tr>' +
    '<tr><td>AUC-ROC</td><td><b>' + M.auc_cv_espacial.toFixed(2) + '</b></td><td>' + M.auc_atlas.toFixed(2) + '</td><td>0.50</td></tr>' +
    '<tr><td>PR-AUC</td><td><b>' + M.pr_auc.toFixed(3) + '</b></td><td>' + M.pr_auc_atlas.toFixed(3) + '</td><td>' + M.prevalencia.toFixed(3) + '</td></tr></table>' +
    '<p class="nota">' + T('<b>Línea base del PR-AUC = ' + M.prevalencia.toFixed(3) + '</b>: es la proporción de celdas con reporte, lo que obtendría un modelo al azar. Por eso un PR-AUC de ' + M.pr_auc.toFixed(3) + ' es bueno aunque parezca bajo.',
      '<b>PR-AUC baseline = ' + M.prevalencia.toFixed(3) + '</b>: the share of cells with reports, what a random model would score. So a PR-AUC of ' + M.pr_auc.toFixed(3) + ' is good even if it looks low.') + '</p>' +
    '<table class="efic"><tr><th>' + T('Si se marca como «riesgo»…', 'If flagged as "risk"…') + '</th><th>' + T('Precisión', 'Precision') + '</th><th>Recall</th><th>F1</th></tr>' +
    Object.keys(M.umbrales).map(function (k) {
      const u = M.umbrales[k];
      const kk = LANG === 'en' ? ({ 'Alta o Muy alta (10 % del área)': 'High or Very high (10 % of area)', 'Media o superior (25 % del área)': 'Medium or above (25 % of area)', 'Umbral de F1 máximo': 'Max-F1 threshold' }[k] || k) : k;
      return '<tr><td>' + kk + (u.pct_area ? ' (' + u.pct_area + T(' % del área)', ' % of area)') : '') + '</td><td>' + u.precision.toFixed(2) + '</td><td>' + u.recall.toFixed(2) + '</td><td><b>' + u.f1.toFixed(2) + '</b></td></tr>';
    }).join('') + '</table>' +
    '<p class="nota">' + T('Lectura: la PR-AUC del modelo es ' + (M.pr_auc / M.prevalencia).toFixed(1) + ' veces la del azar y más del doble que la del Atlas. Marcando el 25 % de la ciudad se detecta el ' +
    Math.round(M.umbrales['Media o superior (25 % del área)'].recall * 100) + ' % de las celdas con reportes. La precisión es baja porque muchos lugares susceptibles no tuvieron reporte en 2016–2018, lo cual no significa que no se encharquen.',
    'Reading: the model PR-AUC is ' + (M.pr_auc / M.prevalencia).toFixed(1) + ' times that of random and more than twice the Atlas. Flagging 25 % of the city catches ' +
    Math.round(M.umbrales['Media o superior (25 % del área)'].recall * 100) + ' % of cells with reports. Precision is low because many susceptible places had no report in 2016–2018, which does not mean they never flood.') + '</p>' +
    '<p class="nota aviso">' + T('<b>Sesgo y vigencia de los datos:</b> los encharcamientos son reportes ciudadanos, que se concentran en avenidas y zonas pobladas (sesgo de reporte urbano), y el inventario abarca solo 2016–2018. El mapa refleja ese periodo y conviene actualizarlo con reportes recientes.',
      '<b>Data bias and validity:</b> floodings are citizen reports, concentrated on avenues and populated areas (urban reporting bias), and the inventory covers only 2016–2018. The map reflects that period and should be updated with recent reports.') + '</p>';
}).catch(function (e) { av.textContent = T('No se pudieron cargar los datos: ', 'Data could not be loaded: ') + e; });

// =====================================================================
// Comparación de modelos: Grid Search en cada modelo dentro de una validación cruzada espacial anidada
// (ver procesamiento/11_comparacion_gridsearch.py)
getJSON('data/comparacion_modelos.json').then(function (R) {
  const INFO = {
    'Random Forest': ['Random Forest', 'Ensamble de árboles', 'Tree ensemble'],
    'Regresión logística regularizada': ['Regularized logistic regression', 'Lineal', 'Linear'],
    'Gradient Boosting (sklearn)': ['Gradient Boosting (sklearn)', 'Ensamble de árboles (boosting)', 'Tree ensemble (boosting)'],
    'XGBoost': ['XGBoost', 'Ensamble de árboles (boosting)', 'Tree ensemble (boosting)'],
    'LightGBM': ['LightGBM', 'Ensamble de árboles (boosting)', 'Tree ensemble (boosting)'],
    'K-means (clustering)': ['K-means (clustering)', 'Clustering: tasa de encharcamiento por grupo', 'Clustering: flooding rate per cluster'],
    'MLP (deep learning)': ['MLP (deep learning)', 'Red neuronal multicapa', 'Multilayer neural network'],
    'Deep Feature Extraction + Random Forest': ['Deep Feature Extraction + Random Forest', 'Híbrido: rasgos de la red + Random Forest', 'Hybrid: network features + Random Forest'],
    'Cascada (Random Forest + MLP)': ['Cascade (Random Forest + MLP)', 'Híbrido: filtrado ML + refinamiento DL', 'Hybrid: ML filtering + DL refinement']
  };
  const filas = Object.keys(R).filter(function (k) { return k.charAt(0) !== '_'; })
    .sort(function (a, b) { return R[b].pr_auc_media - R[a].pr_auc_media; });
  document.getElementById('modelos').innerHTML =
    '<table class="efic modelos"><tr><th>' + T('Modelo', 'Model') + '</th><th>PR-AUC<br><small>' + T('media ± d.e.', 'mean ± s.d.') + '</small></th><th>AUC</th><th>' + T('Recall en 25 % del área', 'Recall in 25 % of area') + '</th></tr>' +
    filas.map(function (k) {
      const r = R[k], pub = k === 'Random Forest', inf = INFO[k] || [k, '', ''];
      return '<tr class="' + (pub ? 'publicado' : '') + '"><td>' + (LANG === 'en' ? inf[0] : k) + (pub ? ' ★' : '') +
        '<br><small class="tipo">' + T(inf[1], inf[2]) + ' · ' + r.combinaciones + T(' combinaciones', ' combinations') + '</small></td><td><b>' + r.pr_auc_media.toFixed(3) + '</b> ± ' + r.pr_auc_de.toFixed(3) +
        '</td><td>' + r.auc_media.toFixed(3) + '</td><td>' + Math.round(r.recall_25 * 100) + ' %</td></tr>';
    }).join('') + '</table>' +
    '<p class="nota">' + T('★ Algoritmo usado en el mapa. Cada modelo se ajustó con Grid Search (rejilla completa) dentro de cada grupo de entrenamiento, así que los valores no son optimistas. Línea base (azar): PR-AUC = ' + R._prevalencia.toFixed(3) + '. Cada valor es el promedio de los 5 grupos de validación espacial y su desviación estándar.',
      '★ Algorithm used on the map. Each model was tuned with Grid Search (full grid) inside each training group, so the scores are not optimistic. Baseline (random): PR-AUC = ' + R._prevalencia.toFixed(3) + '. Each value is the mean over the 5 spatial validation groups and its standard deviation.') + '</p>';
}).catch(function () { const el = document.getElementById('modelos'); if (el) el.textContent = T('No se pudo cargar la comparación.', 'The comparison could not be loaded.'); });
