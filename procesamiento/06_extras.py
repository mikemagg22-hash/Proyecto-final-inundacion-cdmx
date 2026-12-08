# Paso 6: capa de alcaldías con estadísticas e imágenes de apoyo para el sitio
import json, numpy as np, pandas as pd, geopandas as gpd, rasterio
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LightSource, ListedColormap
import os

W = 'web2/'; os.makedirs(W + 'data', exist_ok=True); os.makedirs(W + 'img', exist_ok=True)


import re as _re, json as _json
_ALC = _json.load(open('alc_map.json', encoding='utf-8'))
def fixalc(s):
    return _ALC.get(_re.sub('[^A-Za-z .]', '?', s), s) if isinstance(s, str) else s

def fix(s):
    if isinstance(s, str):
        try: return s.encode('latin1').decode('utf8')
        except Exception: return s
    return s

# ---------- Alcaldías (disolviendo AGEB) + estadísticas del modelo ----------
ag = gpd.read_file('raw/geo/INDICADORES_AGEB.geojson').set_crs('EPSG:6365', allow_override=True).to_crs('EPSG:32614')
ag['ALCALDIA'] = ag['ALCALDIA'].map(fixalc)
alc = ag.dissolve('ALCALDIA', as_index=False)[['ALCALDIA', 'geometry']]
alc['geometry'] = alc.buffer(30).buffer(-30).simplify(40)
m = gpd.read_file('malla_resultado.gpkg')
m = m[np.load('mascara_display.npy')]
m['ALCALDIA'] = m['alcaldia'].map(fixalc)
st = m.groupby('ALCALDIA').agg(celdas=('cid', 'size'), ench=('n_ench', 'sum'), alta=('clase_n', lambda s: (s >= 4).mean() * 100),
                               media_mas=('clase_n', lambda s: (s >= 3).mean() * 100), prob=('prob', 'mean'))
alc = alc.merge(st, left_on='ALCALDIA', right_index=True, how='left')
alc['area_km2'] = (alc.area / 1e6).round(1)
for c in ['alta', 'media_mas']: alc[c] = alc[c].round(1)
alc['prob'] = (alc['prob'] * 100).round(1)
alc = alc.to_crs('EPSG:4326')
feats = []
for _, r in alc.iterrows():
    g = json.loads(gpd.GeoSeries([r.geometry]).to_json())['features'][0]['geometry']
    def rd(c):
        return [rd(x) for x in c] if isinstance(c[0], list) else [round(c[0], 5), round(c[1], 5)]
    g['coordinates'] = rd(g['coordinates'])
    feats.append({'type': 'Feature', 'geometry': g, 'properties': {
        'nombre': r.ALCALDIA, 'celdas': int(r.celdas) if pd.notna(r.celdas) else 0, 'ench': int(r.ench) if pd.notna(r.ench) else 0,
        'alta': float(r.alta) if pd.notna(r.alta) else 0, 'media_mas': float(r.media_mas) if pd.notna(r.media_mas) else 0,
        'prob': float(r.prob) if pd.notna(r.prob) else 0, 'area': float(r.area_km2)}})
json.dump({'type': 'FeatureCollection', 'features': feats}, open(W + 'data/alcaldias.geojson', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(alc[['ALCALDIA', 'celdas', 'ench', 'alta', 'media_mas']].sort_values('alta', ascending=False).to_string())

# ---------- Figura 1: relieve de la CDMX con zona lacustre y área de estudio ----------
with rasterio.open('dem_utm30.tif') as src:
    dem = src.read(1).astype(float); T = src.transform
dem[dem < -9000] = np.nan
ext = [T.c, T.c + T.a * dem.shape[1], T.f + T.e * dem.shape[0], T.f]
ls = LightSource(azdeg=315, altdeg=45)
z = np.nan_to_num(dem, nan=np.nanmin(dem))
rgb = ls.shade(z, cmap=plt.cm.gist_earth, vert_exag=3, blend_mode='soft', vmin=2000, vmax=4000)
geo = gpd.read_file('raw/geo/SPC_Zonificacion_Geotecnica.geojson').set_crs('EPSG:6365', allow_override=True).to_crs('EPSG:32614')
geo['DESCRIPCIO'] = geo['DESCRIPCIO'].map(fix)
lac = geo[geo['DESCRIPCIO'].str.contains('Zona III', na=False)]
area = m.dissolve()
fig, ax = plt.subplots(figsize=(7, 8), dpi=130)
ax.imshow(rgb, extent=ext)
lac.boundary.plot(ax=ax, color='#0b3954', linewidth=0.8)
lac.plot(ax=ax, color='#3c91e6', alpha=0.25)
area.boundary.plot(ax=ax, color='#e4572e', linewidth=1.2)
alc.to_crs('EPSG:32614').boundary.plot(ax=ax, color='k', linewidth=0.3, alpha=0.6)
ax.set_xlim(T.c + 3000, T.c + T.a * dem.shape[1] - 3000); ax.set_ylim(T.f + T.e * dem.shape[0] + 4000, T.f - 4000)
ax.set_axis_off()
from matplotlib.patches import Patch
from matplotlib.lines import Line2D
ax.legend(handles=[Patch(facecolor='#3c91e6', alpha=0.35, edgecolor='#0b3954', label='Zona III lacustre (antiguo lago)'),
                   Line2D([0], [0], color='#e4572e', lw=1.5, label='Zona urbana analizada'),
                   Line2D([0], [0], color='k', lw=0.5, label='Alcaldías')], loc='lower left', fontsize=8, framealpha=0.9)
ax.set_title('Relieve de la Ciudad de México (MDE 30 m)', fontsize=11)
plt.tight_layout(); plt.savefig(W + 'img/relieve_cdmx.png', bbox_inches='tight'); plt.close()

# ---------- Figura 2: variables que "ve" la IA (4 mapas pequeños) ----------
mm = m.copy()
fig, axs = plt.subplots(2, 2, figsize=(8, 8.6), dpi=110)
for ax, (v, t, cm, rev) in zip(axs.flat, [('elev', 'Altitud (m)', 'terrain', False), ('hand', 'Altura sobre el drenaje, HAND (m)', 'viridis', False),
                                          ('dens_vial', 'Vialidades primarias (km/km²)', 'magma_r', False), ('prob', 'Probabilidad según la IA', 'YlGnBu', False)]):
    vals = mm[v].clip(upper=mm[v].quantile(0.98))
    mm.assign(_v=vals).plot(column='_v', cmap=cm, ax=ax, legend=True, legend_kwds={'shrink': 0.6})
    ax.set_title(t, fontsize=10); ax.set_axis_off()
plt.suptitle('Cómo «ve» la IA la ciudad: algunas variables por celda de 200 m', fontsize=11)
plt.tight_layout(); plt.savefig(W + 'img/variables.png', bbox_inches='tight'); plt.close()

# ---------- Figura 3: eficacia por clase (% área vs % encharcamientos) ----------
res = json.load(open('resumen_modelo.json'))
tab = pd.DataFrame(res['tabla_cv'])
nombres = ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta']
cols = ['#ffffcc', '#a1dab4', '#41b6c4', '#2c7fb8', '#253494']
fig, ax = plt.subplots(figsize=(7, 3.6), dpi=130)
x = np.arange(5)
ax.bar(x - 0.2, tab.pct_area, 0.4, color='#c9d1d9', label='% del área urbana')
ax.bar(x + 0.2, tab.pct_ench, 0.4, color=cols, edgecolor='#333', label='% de encharcamientos')
for i, (a, e) in enumerate(zip(tab.pct_area, tab.pct_ench)):
    ax.text(i + 0.2, e + 0.8, f'{e:.0f}%', ha='center', fontsize=8)
ax.set_xticks(x); ax.set_xticklabels(nombres); ax.set_ylabel('%')
ax.legend(fontsize=8); ax.spines[['top', 'right']].set_visible(False)
ax.set_title('Validación espacial: las clases altas concentran más encharcamientos que área', fontsize=10)
plt.tight_layout(); plt.savefig(W + 'img/eficacia.png', bbox_inches='tight'); plt.close()
print('ok')
