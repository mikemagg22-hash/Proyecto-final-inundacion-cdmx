// Página 1 · Panorama general (Global Overview)
const map = crearMapa('mapa1', [19.39, -99.13], 11);
const base = mapasBase(); base[BASE_GRIS].addTo(map);
if (LANG === 'en') document.title = '1 · Overview | Where does Mexico City flood?';
const av = aviso(map, T('Cargando mapa…', 'Loading map…'));
let LAGO = null, CAPAS = null, DATOS3D = null;

Promise.all([getJSON('data/modelo.json'), getJSON('data/susceptibilidad.geojson'), getJSON('data/alcaldias.geojson'), getJSON('data/encharcamientos.geojson'), getJSON('data/lago.geojson')])
.then(function (d) {
  MODELO = d[0];
  d[2].features.forEach(function (f) { ESTAD_ALC[f.properties.nombre] = f.properties; });
  const ia = capaSusceptibilidad(d[1], function (p, ll) { abrirCelda(map, p, ll); }).addTo(map);
  const alc = capaAlcaldias(d[2]).addTo(map);
  const ench = capaEncharcamientos(d[3]);
  // Relieve del MDT (30 m): pendiente por clases con sombreado multidireccional (procesamiento/12_relieve.py)
  const pr = map.createPane('relieve'); pr.style.zIndex = 250; pr.style.mixBlendMode = 'multiply';
  const relieve = L.imageOverlay('assets/relieve_mdt.webp?v=1', [[19.019755, -99.405830], [19.643042, -98.920417]], { pane: 'relieve', opacity: 0.85, interactive: false });
  L.control.layers(base, {
    [T('Relieve del MDT: sombreado y pendiente', 'DEM terrain: hillshade and slope')]: relieve,
    [T('Susceptibilidad (modelo de IA)', 'Susceptibility (AI model)')]: ia, [T('Límites de alcaldías', 'Borough boundaries')]: alc, [T('Encharcamientos 2016–2018', 'Floodings 2016–2018')]: ench
  }, { collapsed: true }).addTo(map);
  const capasLey = { ia: ia, alc: alc, ench: ench, relieve: relieve };
  leyendaDinamica(map, capasLey);
  LAGO = controlLago(map, d[4], function (on) { if (on && !map.hasLayer(ench)) map.addLayer(ench); });
  capasLey.lago = LAGO.capa;
  DATOS3D = { ia: d[1], lago: d[4], ench: d[3], alc: d[2] };
  const c3 = L.control({ position: 'topleft' });
  c3.onAdd = function () {
    let a = L.DomUtil.create('a', 'leaflet-bar ctl-boton'); a.href = '#'; a.title = T('Ver la cuenca en 3D', 'View the basin in 3D'); a.innerHTML = ico('montana');
    L.DomEvent.on(a, 'click', function (e) { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); abrir3D(DATOS3D); });
    return a;
  };
  c3.addTo(map);
  CAPAS = { ia: ia, alc: alc, ench: ench, relieve: relieve };
  map.fitBounds(ia.getBounds());
  av.remove();

  // Cifras clave
  const tab = MODELO.tabla_cv, tot = tab.reduce(function (a, r) { return a + r.ench; }, 0);
  const top25 = tab.filter(function (r) { return r.clase_cv >= 3; }).reduce(function (a, r) { return a + r.ench; }, 0) / tot * 100;
  document.getElementById('cifras').innerHTML =
    '<div class="cifra"><b class="cuenta">' + MODELO.encharcamientos.toLocaleString('es-MX') + '</b><span>' + T('encharcamientos en la zona urbana analizada (2016–2018)', 'floodings in the analyzed urban area (2016–2018)') + '</span></div>' +
    '<div class="cifra"><b class="cuenta">' + MODELO.celdas.toLocaleString('es-MX') + '</b><span>' + T('celdas de 200 m analizadas', '200 m cells analyzed') + '</span></div>' +
    '<div class="cifra"><b>16</b><span>' + T('variables de relieve, agua, suelo y ciudad', 'terrain, water, soil and city variables') + '</span></div>' +
    '<div class="cifra"><b class="cuenta">' + MODELO.auc_cv_espacial.toFixed(2) + '</b><span>' + T('AUC en zonas no vistas (Atlas oficial: ', 'AUC on unseen areas (official Atlas: ') + MODELO.auc_atlas.toFixed(2) + ')</span></div>' +
    '<div class="cifra destacada"><b class="cuenta">' + Math.round(top25) + ' %</b><span>' + T('de los encharcamientos cae en el 25 % de la ciudad que la IA marca como media, alta o muy alta', 'of floodings fall in the 25 % of the city the AI rates medium, high or very high') + '</span></div>';

  animarCifras(document.getElementById('cifras'));

  // Ranking de alcaldías
  const arr = d[2].features.map(function (f) { return f.properties; }).filter(function (p) { return p.celdas > 0; })
    .sort(function (a, b) { return b.alta - a.alta; });
  const max = arr[0].alta;
  document.getElementById('ranking').innerHTML = arr.slice(0, 8).map(function (p) {
    return '<div class="barra"><span class="nom">' + p.nombre + '</span><span class="bar g-relieve" style="width:' + (p.alta / max * 140) + 'px;background:#2c7fb8"></span><span class="val">' + p.alta.toFixed(1) + ' %</span></div>';
  }).join('');
}).catch(function (e) { av.textContent = T('No se pudieron cargar los datos: ', 'Data could not be loaded: ') + e; });


// =====================================================================
// Recorrido guiado: del antiguo lago a una calle que se encharca
// =====================================================================
const REC = { activo: false, i: 0, pausa: false, timer: null, t0: 0, dur: 0, restante: 0, voz: false };
try { REC.voz = localStorage.getItem('voz') === '1'; } catch (e) {}

// Narración con voz (Web Speech API del navegador: no usa archivos de audio)
const VOZ_OK = 'speechSynthesis' in window;
function textoPlano(html) { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); }
function vozIdioma() {
  const vs = speechSynthesis.getVoices(), pref = LANG === 'en' ? ['en-US', 'en-GB', 'en'] : ['es-MX', 'es-US', 'es-419', 'es-ES', 'es'];
  for (const p of pref) { const v = vs.find(function (x) { return x.lang && x.lang.replace('_', '-').indexOf(p) === 0; }); if (v) return v; }
  return null;
}
function narrar(p) {
  if (!VOZ_OK) return;
  speechSynthesis.cancel();
  if (!REC.voz) return;
  const u = new SpeechSynthesisUtterance(textoPlano(p.tit + '. ' + p.txt));
  const v = vozIdioma(); if (v) u.voice = v;
  u.lang = LANG === 'en' ? 'en-US' : 'es-MX'; u.rate = 1.02;
  speechSynthesis.speak(u);
}
function duracionPaso(p) {   // con voz, el paso dura al menos lo que tarda la narración (~14 caracteres por segundo)
  if (!p.dur) return 0;
  return REC.voz ? Math.max(p.dur, Math.round(textoPlano(p.tit + '. ' + p.txt).length * 72) + 1500) : p.dur;
}
if (VOZ_OK) speechSynthesis.getVoices();
const PASOS = [
  { tit: T('Hace 500 años, aquí había un lago', '500 years ago, there was a lake here'),
    txt: T('La Cuenca de México no tiene salida natural al mar. Así la dibujó la <b>Carta hidrográfica del Valle de México de 1862</b>: los lagos de <b>Texcoco, Xochimilco y Chalco</b> todavía cubrían el fondo del valle. La línea azul marca la antigua zona lacustre.', 'The Basin of Mexico has no natural outlet to the sea. This is how the <b>1862 Hydrographic map of the Valley of Mexico</b> drew it: lakes <b>Texcoco, Xochimilco and Chalco</b> still covered the valley floor. The blue line marks the former lakebed.'),
    ir: function () { mostrar({ lago: 1, ench: false }); map.flyTo([19.42, -99.08], 10.4, { duration: 2.5 }); }, dur: 12000 },
  { tit: T('Hoy la ciudad está encima del lago', 'Today the city sits on the lake'),
    txt: T('Arrastra la cortina: a la izquierda el mapa de 1862, a la derecha la ciudad de hoy. Los puntos son los <b>1,163 encharcamientos</b> de 2016–2018. El antiguo lago ocupa el 38 % de la zona urbana, pero ahí ocurrió el <b>47 %</b> de ellos.', 'Drag the curtain: the 1862 map on the left, the city of today on the right. The dots are the <b>1,163 floodings</b> of 2016–2018. The former lake covers 38 % of the urban area, yet <b>47 %</b> of them happened there.'),
    ir: function () { mostrar({ lago: 1, ench: true }); map.flyTo([19.39, -99.11], 11.2, { duration: 2 }); setTimeout(function () { LAGO.animarA(0.5, 2200); }, 1200); }, dur: 11000 },
  { tit: T('La IA estima dónde es más probable', 'The AI estimates where it is most likely'),
    txt: T('Un <b>Random Forest</b> afinado con Grid Search combina 16 variables de relieve, agua, suelo y ciudad en celdas de 200 m. Las celdas más oscuras son las más susceptibles. En zonas que no vio al entrenar acierta mejor que el Atlas oficial (<b>AUC 0.74 vs 0.58</b>).', 'A <b>Random Forest</b> tuned with Grid Search combines 16 terrain, water, soil and city variables in 200 m cells. Darker cells are more susceptible. On areas it did not see in training it beats the official Atlas (<b>AUC 0.74 vs 0.58</b>).'),
    ir: function () { mostrar({ lago: 0, ench: false }); map.flyToBounds(CAPAS.ia.getBounds(), { duration: 2 }); }, dur: 10000 },
  { tit: T('El centro y el oriente, los más expuestos', 'The center and east are most exposed'),
    txt: T('<b>Cuauhtémoc, Benito Juárez y Venustiano Carranza</b> juntan suelo lacustre plano, muchas avenidas y pasos a desnivel. Las celdas oscuras siguen las vialidades primarias: el agua corre por el asfalto y se junta en los bajos.', '<b>Cuauhtémoc, Benito Juárez and Venustiano Carranza</b> combine flat lakebed soil, many avenues and underpasses. Dark cells follow the main roads: water runs over the asphalt and pools in low spots.'),
    ir: function () { mostrar({ lago: 0, ench: true }); map.flyTo([19.415, -99.125], 13, { duration: 2.5 }); }, dur: 10000 },
  { tit: T('Una calle de Iztacalco', 'A street in Iztacalco'),
    txt: T('Esta celda tiene un índice de <b>80</b> sobre 100 y <b>8 encharcamientos</b> reportados. La IA explica por qué: la <b>densidad de avenidas</b> le suma 24 puntos y estar a 10 m de una <b>vialidad primaria</b>, otros 12. No es una caja negra: cada celda trae su explicación.', 'This cell scores <b>80</b> out of 100 and has <b>8 reported floodings</b>. The AI explains why: <b>main-road density</b> adds 24 points and being 10 m from a <b>main road</b> another 12. It is not a black box: every cell comes with its explanation.'),
    ir: function () {
      mostrar({ lago: 0, ench: true }); const ll = L.latLng(19.4088, -99.0976);
      map.flyTo(ll, 16, { duration: 3 });
      map.once('moveend', function () { if (!REC.activo) return; const c = celdaEn(CAPAS.ia, ll); if (c) abrirCelda(map, c.feature.properties, ll, 'Iztacalco', 'porque'); });
    }, dur: 12000 },
  { tit: T('Ahora busca tu colonia', 'Now find your neighborhood'),
    txt: T('Con este mapa se pueden priorizar coladeras, cárcamos y desazolve antes de la temporada de lluvias. En el <a href="explorador.html">Explorador local</a> puedes buscar tu calle, filtrar por alcaldía y consultar cualquier celda.', 'This map can help prioritize drains, pumping stations and cleaning before the rainy season. In the <a href="explorador.html">Local explorer</a> you can search your street, filter by borough and check any cell.'),
    ir: function () { map.closePopup(); mostrar({ lago: 0, ench: false }); map.flyToBounds(CAPAS.ia.getBounds(), { duration: 2.5 }); }, dur: 0 }
];
function mostrar(o) {
  LAGO.poner(!!o.lago); if (o.lago) LAGO.fijar(o.lago);
  if (!map.hasLayer(CAPAS.ia)) map.addLayer(CAPAS.ia);
  if (o.ench) map.addLayer(CAPAS.ench); else map.removeLayer(CAPAS.ench);
}
const tarjeta = L.DomUtil.create('div', 'tarjeta-rec', map.getContainer()); tarjeta.style.display = 'none';
L.DomEvent.disableClickPropagation(tarjeta); L.DomEvent.disableScrollPropagation(tarjeta);
function pintarTarjeta() {
  const p = PASOS[REC.i];
  tarjeta.innerHTML = '<div class="paso">' + T('Recorrido · ', 'Tour · ') + (REC.i + 1) + T(' de ', ' of ') + PASOS.length + '</div><h3>' + p.tit + '</h3><p>' + p.txt + '</p>' +
    '<div class="ctl"><button data-a="ant" title="' + T('Anterior', 'Previous') + '">◀</button><button data-a="pausa">' + (REC.pausa ? T('▶ Seguir', '▶ Resume') : T('⏸ Pausa', '⏸ Pause')) + '</button>' +
    '<button data-a="sig" title="' + T('Siguiente', 'Next') + '">▶▶</button>' +
    (VOZ_OK ? '<button data-a="voz" class="btn-voz' + (REC.voz ? ' on' : '') + '" title="' + (REC.voz ? T('Quitar la narración', 'Turn narration off') : T('Escuchar la narración', 'Listen to the narration')) + '" aria-pressed="' + REC.voz + '">' + (REC.voz ? '🔊' : '🔈') + '</button>' : '') +
    '<button data-a="salir" title="' + T('Salir del recorrido', 'Exit tour') + '">✕ ' + T('Salir', 'Exit') + '</button>' +
    '<span class="puntos">' + PASOS.map(function (x, k) { return '<i class="' + (k <= REC.i ? 'on' : '') + '"></i>'; }).join('') + '</span></div>' +
    (p.dur ? '<div class="barra-t"><span id="barraT"></span></div>' : '');
  REC.dur = duracionPaso(p);
}
function programar(ms) {
  clearTimeout(REC.timer); REC.restante = ms; REC.t0 = performance.now();
  let b = document.getElementById('barraT');
  if (b) { b.style.transition = 'none'; b.style.width = (100 * (1 - ms / REC.dur)) + '%'; b.offsetWidth; b.style.transition = 'width ' + ms + 'ms linear'; b.style.width = '100%'; }
  REC.timer = setTimeout(function () { irPaso(REC.i + 1); }, ms);
}
function irPaso(i) {
  if (i < 0 || i >= PASOS.length) return;
  REC.i = i; REC.pausa = false; clearTimeout(REC.timer);
  pintarTarjeta(); map.closePopup(); PASOS[i].ir(); narrar(PASOS[i]);
  if (PASOS[i].dur) programar(REC.dur);
}
function iniciarRecorrido() {
  if (!CAPAS) return;
  REC.activo = true; map.getContainer().classList.add('en-recorrido'); tarjeta.style.display = 'block';
  document.body.classList.add('en-rec'); setTimeout(function () { map.invalidateSize(); }, 60);
  setTimeout(function () { irPaso(0); }, 90);
}
function salirRecorrido() {
  REC.activo = false; clearTimeout(REC.timer); tarjeta.style.display = 'none'; if (VOZ_OK) speechSynthesis.cancel();
  map.getContainer().classList.remove('en-recorrido'); map.closePopup(); mostrar({ lago: 0, ench: false });
  document.body.classList.remove('en-rec'); setTimeout(function () { map.invalidateSize(); }, 60);
  map.flyToBounds(CAPAS.ia.getBounds(), { duration: 1.5 });
}
tarjeta.addEventListener('click', function (e) {
  let a = e.target.getAttribute('data-a'); if (!a) return;
  if (a === 'sig') irPaso(REC.i + 1);
  else if (a === 'ant') irPaso(REC.i - 1);
  else if (a === 'salir') salirRecorrido();
  else if (a === 'voz') {
    REC.voz = !REC.voz; try { localStorage.setItem('voz', REC.voz ? '1' : '0'); } catch (err) {}
    if (REC.voz) irPaso(REC.i);   // vuelve a empezar el paso para narrarlo completo
    else { speechSynthesis.cancel(); const b = e.target; b.classList.remove('on'); b.textContent = '🔈'; b.title = T('Escuchar la narración', 'Listen to the narration'); }
  }
  else if (a === 'pausa' && PASOS[REC.i].dur) {
    REC.pausa = !REC.pausa;
    if (VOZ_OK) { if (REC.pausa) speechSynthesis.pause(); else speechSynthesis.resume(); }
    if (REC.pausa) { clearTimeout(REC.timer); REC.restante -= performance.now() - REC.t0; let b = document.getElementById('barraT'); if (b) { b.style.transition = 'none'; b.style.width = getComputedStyle(b).width; } pintarTarjetaPausa(); }
    else { pintarTarjeta(); programar(Math.max(REC.restante, 300)); }
  }
});
function pintarTarjetaPausa() {
  const w = document.getElementById('barraT') ? (100 * (1 - REC.restante / REC.dur)) : 0;
  pintarTarjeta(); let b = document.getElementById('barraT'); if (b) { b.style.transition = 'none'; b.style.width = w + '%'; }
}
document.getElementById('btnRec').addEventListener('click', function (e) { e.stopPropagation(); iniciarRecorrido(); });
document.getElementById('btnRec2').addEventListener('click', iniciarRecorrido);
L.DomEvent.disableClickPropagation(document.getElementById('btnRec'));

// Control con teclado para presentar: → siguiente, ← anterior, espacio pausa, Esc salir, R iniciar
document.addEventListener('keydown', function (e) {
  if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
  if (!REC.activo) { if (e.key === 'r' || e.key === 'R') { iniciarRecorrido(); e.preventDefault(); } return; }
  const accion = { ArrowRight: 'sig', PageDown: 'sig', ArrowLeft: 'ant', PageUp: 'ant', ' ': 'pausa', Escape: 'salir', v: 'voz', V: 'voz' }[e.key];
  if (!accion) return;
  e.preventDefault();
  const b = tarjeta.querySelector('[data-a="' + accion + '"]'); if (b) b.click();
});
document.getElementById('btn3d2').addEventListener('click', function () { if (DATOS3D) { if (REC.activo) salirRecorrido(); abrir3D(DATOS3D); } });

// =====================================================================
// Pantalla de bienvenida (una vez por sesión; con ?intro se fuerza)
// =====================================================================
(function () {
  let forzar = /[?&]intro/.test(location.search), vista = false;
  try { vista = sessionStorage.getItem('bienvenida') === '1'; } catch (e) {}
  if (vista && !forzar) return;
  const bv = document.createElement('div'); bv.id = 'bienvenida';
  bv.innerHTML = '<div class="bv-caja"><img class="bv-logo" src="assets/logo_magg.png" alt="MÁGG"><div>' +
    '<p class="bv-kicker">' + T('Proyecto final · Web Mapping 2026 · MIIGAiK', 'Final project · Web Mapping 2026 · MIIGAiK') + '</p>' +
    '<h1>' + T('¿Dónde se encharca la CDMX?', 'Where does Mexico City flood?') + '</h1>' +
    '<p class="bv-sub">' + T('Un modelo de inteligencia artificial que combina relieve, agua, suelo y ciudad para anticipar dónde es más probable que se acumule el agua de lluvia.',
                             'An artificial intelligence model that combines terrain, water, soil and city data to anticipate where rainwater is most likely to pool.') + '</p>' +
    '<div class="bv-datos"><div class="bv-dato"><b class="cuenta">1,163</b><span>' + T('encharcamientos documentados (2016–2018)', 'documented floodings (2016–2018)') + '</span></div>' +
    '<div class="bv-dato"><b class="cuenta">15,918</b><span>' + T('celdas de 200 m analizadas', '200 m cells analyzed') + '</span></div>' +
    '<div class="bv-dato"><b class="cuenta">0.74</b><span>' + T('AUC de la IA (Atlas: 0.58)', 'AI AUC (Atlas: 0.58)') + '</span></div></div>' +
    '<div class="bv-botones"><button class="bv-prim" id="bvRec">' + ico('play') + T('Ver recorrido guiado', 'Play guided tour') + '</button>' +
    '<button class="bv-sec" id="bvExp">' + T('Explorar el mapa', 'Explore the map') + '</button></div>' +
    '<p class="bv-autor">Miguel Ángel González García · ' + T('Ingeniería Topográfica y Fotogramétrica', 'Surveying & Photogrammetry Engineering') + ' · ESIA Ticomán, IPN</p>' +
    '</div></div>';
  document.body.appendChild(bv);
  animarCifras(bv);
  function cerrar(despues) {
    try { sessionStorage.setItem('bienvenida', '1'); } catch (e) {}
    bv.classList.add('saliendo'); setTimeout(function () { bv.remove(); if (despues) despues(); }, 650);
  }
  bv.querySelector('#bvExp').onclick = function () { cerrar(); };
  bv.querySelector('#bvRec').onclick = function () { cerrar(function () { (function intentar() { if (CAPAS) iniciarRecorrido(); else setTimeout(intentar, 200); })(); }); };
  document.addEventListener('keydown', function k(e) {
    if (!document.body.contains(bv)) { document.removeEventListener('keydown', k, true); return; }
    if (e.key === 'Escape' || e.key === 'Enter') { e.stopImmediatePropagation(); cerrar(); }
    else if (e.key === 'r' || e.key === 'R') { e.stopImmediatePropagation(); bv.querySelector('#bvRec').click(); }
  }, true);
})();
