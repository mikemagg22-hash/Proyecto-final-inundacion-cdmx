# Paso 5: exportar capas ligeras para el visor web (GeoJSON en WGS84, coordenadas redondeadas)
import json, numpy as np, pandas as pd, geopandas as gpd
from shapely.geometry import mapping

OUT = 'web2/data/'
import os; os.makedirs(OUT, exist_ok=True)


import re as _re, json as _json
_ALC = _json.load(open('alc_map.json', encoding='utf-8'))
def fixalc(s):
    return _ALC.get(_re.sub('[^A-Za-z .]', '?', s), s) if isinstance(s, str) else s

def fix(s):
    if isinstance(s, str):
        for enc in ('latin1', 'cp1252'):
            try: return s.encode(enc).decode('utf8')
            except Exception: pass
    return s

def rnd(geom, d=5):
    m = mapping(geom)
    def r(c):
        if isinstance(c[0], (list, tuple)): return [r(x) for x in c]
        return [round(c[0], d), round(c[1], d)]
    return {'type': m['type'], 'coordinates': r(m['coordinates'])}

def guardar(nombre, gdf, props, d=5):
    feats = [{'type': 'Feature', 'properties': {k: (None if pd.isna(row[k]) else (row[k] if isinstance(row[k], (int, float, str)) else (row[k].strftime('%d/%m/%Y') if hasattr(row[k], 'strftime') else str(row[k])))) for k in props},
              'geometry': rnd(row.geometry, d)} for _, row in gdf.iterrows()]
    s = json.dumps({'type': 'FeatureCollection', 'features': feats}, ensure_ascii=False, separators=(',', ':'))
    open(OUT + nombre, 'w', encoding='utf-8').write(s)
    print(nombre, len(feats), round(len(s) / 1e6, 2), 'MB')

# 1) Malla de susceptibilidad
m = gpd.read_file('malla_resultado.gpkg')
m = m[np.load('mascara_display.npy')].to_crs('EPSG:4326')   # quita celdas sueltas del borde (solo visualización)
m['p'] = (m['prob'] * 100).round(1)
m['c'] = m['clase_n']
m['e'] = m['elev'].round(0).astype(int)
m['h'] = m['hand'].round(1)
m['pe'] = m['pend'].round(1)
m['dv'] = m['dist_via'].round(0).astype(int)
m['dd'] = m['dist_desnivel'].round(0).astype(int)
m['dr'] = m['dist_rio'].round(0).astype(int)
m['ll'] = m['lluvia_temp'].round(0).astype(int)
m['zg'] = m['zona_geo'].astype(int)
m['n'] = m['n_ench'].astype(int)
m['a'] = m['alcaldia'].map(fixalc)
guardar('susceptibilidad.geojson', m, ['p', 'c', 'e', 'h', 'pe', 'dv', 'dd', 'dr', 'll', 'zg', 'n', 'a'], 4)

# Percentiles de cada variable (para explicar "por qué" en el visor)
pct = {v: [round(float(x), 2) for x in np.percentile(m[v].dropna(), [10, 25, 50, 75, 90])]
       for v in ['elev', 'hand', 'pend', 'dist_via', 'dist_desnivel', 'dist_rio', 'lluvia_temp', 'tpi']}
# 2) Encharcamientos reportados
p = gpd.read_file('encharcamientos_2016_2018.geojson')
raw = []
for a in (2016, 2017, 2018):
    g = gpd.read_file(f'raw/geo/SPC_Encharcamientos_{a}.geojson').set_crs('EPSG:6365', allow_override=True).to_crs('EPSG:4326')
    g = g[g.geometry.notna() & ~g.geometry.is_empty]
    g['anio'] = a
    for c in ['FECHA', 'CALLE_Y_NU', 'COLONIA', 'DELEGACION']:
        g[c] = g[c].map(fix) if c in g else None
    raw.append(g[['anio', 'FECHA', 'CALLE_Y_NU', 'COLONIA', 'DELEGACION', 'geometry']])
e = pd.concat(raw).rename(columns={'FECHA': 'f', 'CALLE_Y_NU': 'calle', 'COLONIA': 'col', 'DELEGACION': 'alc'})
guardar('encharcamientos.geojson', gpd.GeoDataFrame(e, crs='EPSG:4326'), ['anio', 'f', 'calle', 'col', 'alc'])

# 3) Atlas de Riesgos: peligro por inundación por AGEB (simplificado)
ag = gpd.read_file('raw/geo/INDICADORES_AGEB.geojson').set_crs('EPSG:6365', allow_override=True)
ag['INUNDACION'] = ag['INUNDACION'].map(fix); ag['ALCALDIA'] = ag['ALCALDIA'].map(fixalc)
ag = ag.to_crs('EPSG:32614'); ag['geometry'] = ag.simplify(25); ag = ag.to_crs('EPSG:4326')
guardar('atlas_inundacion_ageb.geojson', ag, ['INUNDACION', 'ALCALDIA'])

# 4) Ríos y canales (simplificados, solo dentro del área de estudio)
r = gpd.read_file('raw/geo/SPC_Corrientes_Agua.geojson').set_crs('EPSG:6365', allow_override=True).to_crs('EPSG:32614')
area = gpd.read_file('malla_resultado.gpkg').geometry.union_all().buffer(500)
r = r[r.intersects(area)].copy(); r['geometry'] = r.simplify(30)
r['NOMBRE'] = r['NOMBRE'].map(fix); r['CONDICION'] = r['CONDICION'].map(fix)
guardar('rios.geojson', r.to_crs('EPSG:4326'), ['NOMBRE', 'CONDICION'])

# 5) Pasos a desnivel (vialidades en túnel / deprimidos) de OpenStreetMap
v = gpd.read_file('vias_primarias.geojson')
t = v[v.t == 1].to_crs('EPSG:32614'); t['geometry'] = t.simplify(10)
guardar('desniveles.geojson', t.to_crs('EPSG:4326'), ['h'])

res = json.load(open('resumen_modelo.json'))
res['percentiles'] = pct
json.dump(res, open(OUT + 'modelo.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(res['importancia'], ensure_ascii=False))
