# Paso 7: explicación local del modelo (SHAP, TreeExplainer) para cada celda del mapa
import json, time, numpy as np, pandas as pd, geopandas as gpd, shap
from sklearn.ensemble import RandomForestClassifier

malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()); y = malla['y'].values
params = dict(**json.load(open('resumen_modelo.json'))['hiperparametros'], class_weight='balanced_subsample', n_jobs=-1, random_state=42)
modelo = RandomForestClassifier(**params).fit(X, y)
Xp = X.copy(); Xp['dens_pob'] = X['dens_pob'].median()
p = modelo.predict_proba(Xp)[:, 1]
ref = gpd.read_file('malla_resultado.gpkg')['prob'].values
print('máx. diferencia con el modelo publicado:', np.abs(p - ref).max())

t = time.time()
ex = shap.TreeExplainer(modelo)
sv = ex.shap_values(Xp, check_additivity=False)
sv = sv[:, :, 1] if np.ndim(sv) == 3 else sv[1]
base = float(np.ravel(ex.expected_value)[1])
print('SHAP listo en', round(time.time() - t), 's; error de aditividad máx.', np.abs(base + sv.sum(1) - p).max())

mask = np.load('mascara_display.npy')
i_d = VARS.index('dens_pob')
base_d = base + sv[:, i_d]          # densidad fijada en la mediana: su aporte es igual en todas las celdas, se suma a la base
otras = [v for v in VARS if v != 'dens_pob']
S = np.delete(sv, i_d, axis=1)[mask]
print('aporte constante de dens_pob:', np.round(sv[:, i_d].min(), 5), np.round(sv[:, i_d].max(), 5))
json.dump({'vars': otras, 'base': round(float(base_d[mask].mean()) * 100, 1),
           'v': np.round(S * 1000).astype(int).tolist()},   # décimas de punto porcentual
          open('web2/shap.json', 'w'), separators=(',', ':'))
imp = pd.Series(np.abs(S).mean(0), index=otras).sort_values(ascending=False)
print((imp * 100).round(2))
