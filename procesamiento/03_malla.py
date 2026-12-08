# Paso 3: malla de 200 m sobre la zona urbana de la CDMX, variables por celda y etiquetas (encharcamientos)
import json, numpy as np, pandas as pd, geopandas as gpd, rasterio
from shapely.geometry import box
from rasterio.mask import mask

CRS = 'EPSG:32614'; TAM = 200

def fix(s):
    if isinstance(s, str):
        try: return s.encode('latin1').decode('utf8')
        except Exception: return s
    return s

def leer(n):
    g = gpd.read_file(f'raw/geo/{n}.geojson')
    g = g.set_crs('EPSG:6365', allow_override=True).to_crs(CRS)
    for c in g.columns:
        if g[c].dtype == object and c != 'geometry': g[c] = g[c].map(fix)
    return g

ageb = leer('INDICADORES_AGEB')
urbano = ageb.geometry.union_all() if hasattr(ageb.geometry, 'union_all') else ageb.unary_union
xmin, ymin, xmax, ymax = urbano.bounds
cells = [box(x, y, x + TAM, y + TAM) for x in np.arange(xmin, xmax, TAM) for y in np.arange(ymin, ymax, TAM)]
malla = gpd.GeoDataFrame(geometry=cells, crs=CRS)
sc = leer('SEDEMA_Suelo_Conservacion')
scu = sc.geometry.union_all()
malla = malla[malla.intersects(urbano)]
malla = malla[~malla.centroid.within(scu)].reset_index(drop=True)   # solo suelo urbano
malla['cid'] = malla.index
cent = malla.copy(); cent['geometry'] = malla.centroid
print('celdas', len(malla))

# --- Variables del terreno (media / mín por celda) a partir del ráster de 30 m
with rasterio.open('terreno_utm30.tif') as src:
    arr = src.read(); T = src.transform; nombres = list(src.descriptions)
dep = np.load('depresion.npy')
rows, cols = rasterio.transform.rowcol(T, cent.geometry.x.values, cent.geometry.y.values)
rows = np.array(rows); cols = np.array(cols)
r = 3  # ventana de 7x7 px (~210 m)
for b, nombre in enumerate(nombres):
    a = arr[b]; vals = []
    for i, j in zip(rows, cols):
        w = a[max(i - r, 0):i + r + 1, max(j - r, 0):j + r + 1]
        vals.append(np.nanmin(w) if nombre == 'hand' else (np.nanmax(w) if nombre in ('logacc', 'twi') else np.nanmean(w)))
    malla[nombre] = vals
malla['depresion'] = [np.nanmax(dep[max(i - r, 0):i + r + 1, max(j - r, 0):j + r + 1]) for i, j in zip(rows, cols)]

# --- Distancias a corrientes y cuerpos de agua
corr = leer('SPC_Corrientes_Agua'); cuer = leer('SPC_Cuerpos_Agua')
malla['dist_rio'] = cent.geometry.apply(lambda p: 0).values
ci = corr.sindex
malla['dist_rio'] = [corr.geometry.iloc[ci.nearest(p, return_all=False)[1][0]].distance(p) for p in cent.geometry]
cu = cuer.geometry.union_all() if hasattr(cuer.geometry, 'union_all') else cuer.unary_union
malla['dist_agua'] = cent.geometry.distance(cu).values

# --- Zonificación geotécnica (I Lomas=1, II Transición=2, III Lacustre=3)
geo = leer('SPC_Zonificacion_Geotecnica')
geo['zona_geo'] = geo['DESCRIPCIO'].str.extract(r'Zona (I{1,3})\.')[0].map({'I': 1, 'II': 2, 'III': 3})
j = gpd.sjoin(cent[['cid', 'geometry']], geo[['zona_geo', 'geometry']], how='left', predicate='within').drop_duplicates('cid')
malla['zona_geo'] = j.set_index('cid')['zona_geo'].reindex(malla.cid).fillna(2).values

# --- Lluvia de temporada (jun–sep, normales 1981–2010; límite superior del rango)
lluvia = np.zeros(len(malla))
for mes in ['Junio', 'Julio', 'Agosto', 'Septiembre']:
    p = leer(f'SPC_Pol_Precipitacion_{mes}')
    j = gpd.sjoin(cent[['cid', 'geometry']], p[['MAGNI_NUM', 'geometry']], how='left', predicate='within').drop_duplicates('cid')
    v = j.set_index('cid')['MAGNI_NUM'].reindex(malla.cid)
    lluvia += v.fillna(v.median()).values
malla['lluvia_temp'] = lluvia

# --- Hundimientos regionales (dentro / fuera)
h = leer('SPC_Hundimientos_ITRF')
hu = h.geometry.union_all() if hasattr(h.geometry, 'union_all') else h.unary_union
malla['hundimiento'] = cent.within(hu).astype(int).values

# --- Datos de población del AGEB (densidad) – exposición: más gente = más reportes
j = gpd.sjoin(cent[['cid', 'geometry']], ageb[['POB_TOT', 'AREA_M2', 'INUNDACION', 'ALCALDIA', 'geometry']], how='left', predicate='within').drop_duplicates('cid').set_index('cid').reindex(malla.cid)
malla['dens_pob'] = (j['POB_TOT'] / j['AREA_M2'] * 1e4).fillna(0).values  # hab/ha
malla['atlas_inund'] = j['INUNDACION'].values
malla['alcaldia'] = j['ALCALDIA'].values


# --- Vialidades primarias (OpenStreetMap): distancia, densidad y pasos a desnivel
import json as _j
from shapely.geometry import LineString
vias = _j.load(open('raw/osm_vias.json'))
gv = gpd.GeoDataFrame([{'h': v['h'], 'b': v['b'], 't': v['t']} for v in vias],
                      geometry=[LineString(v['g']) for v in vias], crs='EPSG:4326').to_crs(CRS)
vi = gv.sindex
malla['dist_via'] = [gv.geometry.iloc[vi.nearest(p)[1][0]].distance(p) for p in cent.geometry]
inter = gpd.overlay(gv[['geometry']], malla[['cid', 'geometry']], how='intersection', keep_geom_type=True)
inter['L'] = inter.length
malla['dens_vial'] = inter.groupby('cid').L.sum().reindex(malla.cid).fillna(0).values / (TAM * TAM) * 1e3  # km/km2
tun = gv[gv.t == 1]
ti = tun.sindex
malla['dist_desnivel'] = [tun.geometry.iloc[ti.nearest(p)[1][0]].distance(p) for p in cent.geometry]
gv.to_crs('EPSG:4326').to_file('vias_primarias.geojson', driver='GeoJSON')

# --- Etiquetas: encharcamientos 2016–2018
pts = pd.concat([leer(f'SPC_Encharcamientos_{a}')[['geometry']].assign(anio=a) for a in (2016, 2017, 2018)])
pts = pts[pts.geometry.notna() & ~pts.geometry.is_empty]
j = gpd.sjoin(pts, malla[['cid', 'geometry']], how='inner', predicate='within')
cnt = j.groupby('cid').size()
malla['n_ench'] = cnt.reindex(malla.cid).fillna(0).astype(int).values
malla['y'] = (malla['n_ench'] > 0).astype(int)
print('puntos', len(pts), 'en malla', len(j), 'celdas positivas', malla.y.sum())
pts.to_crs('EPSG:4326').to_file('encharcamientos_2016_2018.geojson', driver='GeoJSON')
malla.to_file('malla.gpkg', driver='GPKG')
print(malla.drop(columns='geometry').describe().T[['mean', 'min', 'max']])
