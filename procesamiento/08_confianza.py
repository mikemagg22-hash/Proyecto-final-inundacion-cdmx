# Paso 8: confianza del modelo = qué tanto coinciden los 500 árboles del Random Forest en cada celda
import json, numpy as np, geopandas as gpd
from sklearn.ensemble import RandomForestClassifier
malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()); y = malla['y'].values
m = RandomForestClassifier(**json.load(open('resumen_modelo.json'))['hiperparametros'], class_weight='balanced_subsample', n_jobs=-1, random_state=42).fit(X, y)
Xp = X.copy(); Xp['dens_pob'] = X['dens_pob'].median()
P = np.stack([t.predict_proba(Xp.values)[:, 1] for t in m.estimators_])     # 500 x celdas
media, de = P.mean(0), P.std(0)
q10, q90 = np.percentile(P, 10, axis=0), np.percentile(P, 90, axis=0)
mask = np.load('mascara_display.npy')
de_d = de[mask]
cortes = np.percentile(de_d, [33.3, 66.7])
clase = np.digitize(de_d, cortes)            # 0 = alta confianza, 1 = media, 2 = baja
print('desv. estándar entre árboles (pp): mediana', round(np.median(de_d) * 100, 1), 'cortes', np.round(cortes * 100, 1))
print('máx diferencia media de árboles vs prob publicada:', np.abs(media - gpd.read_file('malla_resultado.gpkg')['prob'].values).max())
json.dump({'cortes_pp': [round(float(c) * 100, 1) for c in cortes],
           'de': np.round(de_d * 1000).astype(int).tolist(),
           'q10': np.round(q10[mask] * 100).astype(int).tolist(), 'q90': np.round(q90[mask] * 100).astype(int).tolist()},
          open('web2/confianza.json', 'w'), separators=(',', ':'))
# ¿dónde duda más? por clase de susceptibilidad
c = gpd.read_file('malla_resultado.gpkg')['clase_n'].values[mask]
for k in range(1, 6): print('clase', k, 'de mediana pp', round(np.median(de_d[c == k]) * 100, 1), ' % baja confianza', round((clase[c == k] == 2).mean() * 100))
