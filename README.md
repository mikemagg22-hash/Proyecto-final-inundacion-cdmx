# ¿Dónde se encharca la CDMX?

**Mapa web de susceptibilidad a encharcamientos e inundación pluvial en la Ciudad de México, estimada con inteligencia artificial.**

Proyecto final del curso **Web Mapping 2026** (Universidad Estatal de Geodesia y Cartografía de Moscú, MIIGAiK) · **Miguel Ángel González García** · Ingeniería Topográfica y Fotogramétrica, ESIA Ticomán, IPN.

| | |
|---|---|
| **Sitio en vivo** | https://mikemagg22-hash.github.io/Proyecto-final-inundacion-cdmx/ |
| **Modo presentación** (con pantalla de bienvenida) | https://mikemagg22-hash.github.io/Proyecto-final-inundacion-cdmx/?intro |
| **Versión en inglés** | https://mikemagg22-hash.github.io/Proyecto-final-inundacion-cdmx/?lang=en |

![Vista previa del sitio](assets/og.jpg)

## Resumen

Cada temporada de lluvias la CDMX registra cientos de encharcamientos; entre 2016 y 2018 el Atlas de Riesgos documentó **1,163**. Este proyecto divide la zona urbana (~620 km²) en **15,918 celdas de 200 m**, describe cada una con **16 variables** de relieve, agua, suelo y ciudad, y entrena un **Random Forest** cuyos hiperparámetros elige un **Grid Search** (1000 árboles, hoja mínima de 25 celdas, 30 % de variables por división), con **validación cruzada espacial** (bloques de 3 km). En zonas que el modelo no vio al entrenar:

| Métrica | IA (Random Forest) | Atlas oficial | Azar (línea base) |
|---|---|---|---|
| AUC-ROC | **0.743** | 0.582 | 0.500 |
| PR-AUC | **0.132** | 0.059 | 0.049 |

Las clases Media, Alta y Muy alta (25 % del área urbana) reúnen el **60 %** de los encharcamientos. La antigua zona lacustre ocupa el 38 % del área y concentra el 47 % de los eventos.

## Estructura del sitio (narrativa de lo global a lo local)

| Página | Archivo | Contenido |
|---|---|---|
| 1 · Panorama general | `index.html` | Bienvenida, recorrido guiado de 6 pasos con narración por voz, cortina «la ciudad que fue lago» con la carta hidrográfica de 1862, relieve del MDT (sombreado y pendiente), vista 3D de la cuenca, cifras y ranking de alcaldías |
| 2 · Factores y validación | `factores.html` | Mapas sincronizados IA vs. Atlas, flujo del modelo, importancia de variables, métricas, comparación de modelos y mapa de confianza |
| 3 · Explorador local | `explorador.html` | Buscador de colonias, filtros, fichas por celda, animación de la temporada de lluvias y descarga de datos |

**Funciones principales:** leyenda dinámica, 3 mapas base, pantalla completa, medición de distancias, fichas con pestañas (datos, explicación SHAP y lluvia de NASA POWER), confianza por celda (acuerdo entre los 1000 árboles), vista 3D con MapLibre GL JS, enlace para compartir una celda, idioma español/inglés, código QR y diseño para celular.

## Estructura del repositorio

```
├── index.html, factores.html, explorador.html   Páginas del sitio (GitHub Pages)
├── css/style.css                                Estilos (incluye diseño para celular)
├── js/
│   ├── comun.js       Funciones compartidas: capas, leyenda, fichas, SHAP, confianza, medición, idioma, QR
│   ├── pagina1.js     Página 1: recorrido guiado, bienvenida, cortina del lago, control con teclado
│   ├── pagina2.js     Página 2: mapas sincronizados, métricas, comparación de modelos, confianza
│   ├── pagina3.js     Página 3: buscador, filtros, animación de la temporada, enlace compartido
│   └── vista3d.js     Vista 3D de la Cuenca de México (MapLibre GL JS, se carga bajo demanda)
├── data/              Capas GeoJSON (WGS84, EPSG:4326), resultados del modelo (JSON) y tablas CSV
├── assets/            Figuras, logo, favicon, imagen de vista previa y código QR
└── procesamiento/     Scripts de Python que generan los datos (pasos 01 a 09)
```

## Datos

| Archivo (`data/`) | Contenido |
|---|---|
| `susceptibilidad.geojson` | Malla de 200 m con índice de susceptibilidad 0–100 (`p`), clase (`c`) y variables de cada celda |
| `encharcamientos.geojson` | Reportes 2016–2018 del Atlas de Riesgos CDMX |
| `atlas_inundacion_ageb.geojson` | Peligro por inundación del Atlas por AGEB |
| `rios.geojson`, `desniveles.geojson`, `alcaldias.geojson`, `lago.geojson` | Ríos y canales, pasos a desnivel (OSM), alcaldías y antigua zona lacustre (Zona III) |
| `modelo.json` | Métricas, importancia de variables y umbrales |
| `shap.json`, `confianza.json` | Explicación SHAP y confianza por celda |
| `comparacion_modelos.json` | Comparación de 9 algoritmos con Grid Search y validación cruzada espacial anidada |
| `validacion_extra.json` | Tasa de éxito, índice de Boyce, MCC y calibración |
| `gridsearch_rf.json` | Resultados de las 36 combinaciones del Grid Search del Random Forest |
| `celdas_susceptibilidad.csv`, `resumen_alcaldias.csv` | Tablas para Excel |

**Fuentes:** [Atlas de Riesgos de la CDMX – datos abiertos](https://www.atlas.cdmx.gob.mx/datosabiertos.html) · [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [OpenStreetMap](https://www.openstreetmap.org) (Overpass y Nominatim) · [NASA POWER](https://power.larc.nasa.gov) · mapas base de Esri · *Carta hidrográfica del Valle de México* (1862, F. Díaz Covarrubias; escala 1:80,000), [Harvard Map Collection](https://hgl.harvard.edu/catalog/harvard-g4412-m4s12-1862-a5), georreferenciada por Harvard (RMS ≈ 336 m; uso educativo y no comercial).

**Sistemas de referencia:** el Atlas viene en EPSG:6365; el análisis se hizo en UTM 14N sobre el mismo marco ITRF2008 (EPSG:6369, Mexico ITRF2008 / UTM zone 14N) para medir en metros sin cambiar de marco de referencia; el visor usa WGS84 (EPSG:4326) mostrado en Web Mercator (EPSG:3857).

## Metodología (carpeta `procesamiento/`)

| Paso | Script | Qué hace |
|---|---|---|
| 1 | `01_dem.py` | Modelo digital de elevación de 30 m a partir de Terrain Tiles |
| 2 | `02_hidro.py` | Hidrología con pysheds: acumulación de flujo, TWI, HAND y depresiones |
| 3 | `03_malla.py` | Malla de 200 m y 16 variables por celda |
| 4 | `04_modelo.py` | Grid Search de hiperparámetros (36 combinaciones), Random Forest con validación cruzada espacial y métricas |
| 5 | `05_exportar.py` | Exportación a GeoJSON para el visor |
| 6 | `06_extras.py` | Alcaldías, figuras y tablas |
| 7 | `07_shap.py` | Explicación SHAP (TreeExplainer) por celda |
| 8 | `08_confianza.py` | Confianza: dispersión de las predicciones de los 1000 árboles |
| 10 | `10_tablas_descarga.py` | Tablas CSV para descarga |
| 11 | `11_comparacion_gridsearch.py` | Comparación de 9 algoritmos (árboles, lineal, K-means, MLP e híbridos) con Grid Search en cada uno |
| 12 | `12_relieve.py` | Capa de relieve del MDT de 30 m: pendiente por clases con sombreado multidireccional |
| 13 | `13_carta1862.py` | Carta hidrográfica del Valle de México de 1862 para la cortina «Antes / Hoy» |
| 14 | `14_validacion_extra.py` | Curva de tasa de éxito, índice de Boyce continuo, MCC y calibración del índice |

Requisitos: `pip install -r procesamiento/requirements.txt`. Los datos crudos del Atlas no se incluyen por su tamaño; se descargan del portal de datos abiertos.

## ¿Es Random Forest el mejor modelo?

Se compararon **9 algoritmos** (`procesamiento/11_comparacion_gridsearch.py`). A **cada uno** se le aplicó **Grid Search** (rejilla completa) dentro de una **validación cruzada espacial anidada**: el bucle externo usa los mismos 5 grupos de bloques de 3 km y el bucle interno evalúa la rejilla solo con los grupos de entrenamiento (GroupKFold de 3), optimizando PR-AUC, sin fuga de datos. Valores = media ± desviación estándar de los 5 grupos.

| Modelo | Tipo | Combinaciones | PR-AUC | AUC | Recall en 25 % del área |
|---|---|---|---|---|---|
| Regresión logística regularizada | Lineal | 8 | 0.147 ± 0.012 | 0.737 | 59 % |
| XGBoost | Ensamble de árboles (boosting) | 8 | 0.142 ± 0.010 | 0.740 | 56 % |
| Gradient Boosting (sklearn) | Ensamble de árboles (boosting) | 8 | 0.142 ± 0.017 | 0.745 | 57 % |
| Deep Feature Extraction + Random Forest | Híbrido: rasgos de un MLP + Random Forest | 4 | 0.140 ± 0.008 | 0.746 | 56 % |
| LightGBM | Ensamble de árboles (boosting) | 8 | 0.137 ± 0.007 | 0.740 | 56 % |
| **Random Forest ★** | **Ensamble de árboles** | **9** | **0.135 ± 0.013** | **0.750** | **56 %** |
| MLP (deep learning) | Red neuronal multicapa | 12 | 0.131 ± 0.016 | 0.706 | 53 % |
| Cascada (Random Forest + MLP) | Híbrido: filtrado ML + refinamiento DL | 6 | 0.105 ± 0.016 | 0.737 | 56 % |
| K-means (clustering) | Clustering: tasa de encharcamiento por grupo | 5 | 0.084 ± 0.013 | 0.641 | 47 % |
| *Azar (línea base)* | | | *0.049* | *0.500* | *25 %* |

★ Algoritmo usado en el mapa. Para el mapa, `04_modelo.py` aplica a todos los datos un Grid Search de 36 combinaciones (árboles 100/200/500/1000 × hoja mínima 25/50/100 × variables por división 0.3/0.5/0.7) con los mismos 5 grupos espaciales; eligió 1000 árboles, hoja mínima de 25 y 30 % de variables (resultados en `data/gridsearch_rf.json`).

Los ensambles de árboles, la regresión logística y el híbrido con rasgos profundos quedan entre 0.135 y 0.147, diferencias menores que la variación entre bloques. El MLP y sobre todo el clustering quedan por debajo: con 16 variables tabulares y 779 celdas con reporte, la red no supera a los árboles, y agrupar sin usar los reportes pierde su relación con los encharcamientos. La cascada conserva el AUC pero baja la PR-AUC porque la red, entrenada con pocas celdas, desordena las más susceptibles. Se usa el Random Forest: mejor AUC (supera a la regresión logística y al Gradient Boosting en 4 de 5 bloques), PR-AUC equivalente a los mejores, capta relaciones no lineales y permite medir la confianza (dispersión de sus árboles) y explicar cada celda con SHAP. Que un modelo lineal casi lo iguale indica que el límite está en los datos, no en el algoritmo.

Todo se hizo en Python con scikit-learn, XGBoost y LightGBM sobre la tabla de celdas (no con imágenes ni Google Earth Engine), por eso no se usa OBIA: la unidad de análisis ya es la celda de 200 m.

## Limitaciones

- Los encharcamientos son reportes ciudadanos: tienen **sesgo hacia avenidas y zonas pobladas**. Para reducirlo, en el mapa final la densidad de población se fijó en su mediana.
- El inventario cubre solo **2016–2018**; el mapa refleja ese periodo y conviene actualizarlo con reportes recientes.
- El modelo cubre la **zona urbana**; el suelo de conservación del sur no se modeló.
- El mapa muestra 15,471 de las 15,918 celdas: se ocultaron 447 celdas sueltas del borde urbano (con 3 encharcamientos). Las métricas usan todas.

## Ver el sitio localmente

```bash
git clone https://github.com/mikemagg22-hash/Proyecto-final-inundacion-cdmx.git
cd Proyecto-final-inundacion-cdmx
python -m http.server 8000
# abrir http://localhost:8000
```

Los mapas base, la lluvia de NASA POWER, el buscador y la vista 3D necesitan conexión a internet.

## Tecnologías

HTML, CSS y JavaScript ES6+ · [Leaflet 1.9.4](https://leafletjs.com) · [MapLibre GL JS 4.7.1](https://maplibre.org) · Python (GeoPandas, rasterio, pysheds, scikit-learn, XGBoost, LightGBM, SHAP) · GitHub Pages.

---
Ejercicio académico. No sustituye al Atlas de Riesgos oficial de la Ciudad de México.
