# Paso 4: modelo de IA (Random Forest) para susceptibilidad a encharcamientos/inundación pluvial
import json, numpy as np, pandas as pd, geopandas as gpd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score, average_precision_score, precision_recall_fscore_support, precision_recall_curve
from sklearn.inspection import permutation_importance

malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()); y = malla['y'].values

# Validación cruzada espacial: bloques de 3 km asignados a 5 grupos
c = malla.centroid
bloque = ((c.x // 3000).astype(int).astype(str) + '_' + (c.y // 3000).astype(int).astype(str))
rng = np.random.RandomState(42)
ub = bloque.unique(); grupo_de = dict(zip(ub, rng.randint(0, 5, len(ub))))
grupo = bloque.map(grupo_de).values

# Ajuste de hiperparámetros con Grid Search: prueba TODAS las combinaciones de la rejilla con los mismos
# 5 grupos espaciales (PredefinedSplit) y elige la de mayor PR-AUC. Sustituye la elección manual.
# Tarda ~35 min; si ya existe gridsearch_rf.json se reutiliza (borrarlo para volver a correrlo).
import os, time
from sklearn.model_selection import GridSearchCV, PredefinedSplit
REJILLA = {'n_estimators': [100, 200, 500, 1000], 'min_samples_leaf': [25, 50, 100], 'max_features': [0.3, 0.5, 0.7]}
if os.path.exists('gridsearch_rf.json'):
    gsr = json.load(open('gridsearch_rf.json')); mejores = gsr['mejores']
    print('Grid Search reutilizado:', mejores, 'PR-AUC', gsr['mejor_pr_auc'])
else:
    t0 = time.time()
    gs = GridSearchCV(RandomForestClassifier(class_weight='balanced_subsample', n_jobs=-1, random_state=42), REJILLA,
                      scoring={'pr_auc': 'average_precision', 'auc': 'roc_auc'}, refit=False, cv=PredefinedSplit(grupo), n_jobs=1)
    gs.fit(X, y)
    r = pd.DataFrame(gs.cv_results_)
    tabla = r[['param_n_estimators', 'param_min_samples_leaf', 'param_max_features', 'mean_test_pr_auc', 'std_test_pr_auc', 'mean_test_auc', 'rank_test_pr_auc']]
    tabla.columns = ['arboles', 'hoja_min', 'var_por_division', 'pr_auc', 'pr_auc_de', 'auc', 'rango']
    tabla = tabla.sort_values('rango'); g = tabla.iloc[0]
    mejores = {'n_estimators': int(g.arboles), 'min_samples_leaf': int(g.hoja_min), 'max_features': float(g.var_por_division)}
    json.dump({'rejilla': REJILLA, 'mejores': mejores, 'mejor_pr_auc': round(float(g.pr_auc), 4), 'combinaciones': len(tabla),
               'tabla': tabla.round(4).to_dict('records'), 'seg': round(time.time() - t0)}, open('gridsearch_rf.json', 'w'), indent=1)
params = dict(**mejores, class_weight='balanced_subsample', n_jobs=-1, random_state=42)
print('Hiperparámetros elegidos por el Grid Search:', params)
oof = np.zeros(len(y)); aucs = []
for k in range(5):
    tr, te = grupo != k, grupo == k
    m = RandomForestClassifier(**params).fit(X[tr], y[tr])
    oof[te] = m.predict_proba(X[te])[:, 1]
    aucs.append(roc_auc_score(y[te], oof[te]))
auc_global = roc_auc_score(y, oof)
pr_auc = average_precision_score(y, oof)
prev = y.mean()
umbrales = {}
for nombre, pc in [('Alta o Muy alta (10 % del área)', 90), ('Media o superior (25 % del área)', 75)]:
    pred = oof >= np.percentile(oof, pc)
    pr, rc, f1, _ = precision_recall_fscore_support(y, pred, average='binary', zero_division=0)
    umbrales[nombre] = {'precision': round(float(pr), 3), 'recall': round(float(rc), 3), 'f1': round(float(f1), 3)}
P, R, T = precision_recall_curve(y, oof)
F = 2 * P * R / np.maximum(P + R, 1e-9); k = int(np.nanargmax(F[:-1]))
umbrales['Umbral de F1 máximo'] = {'precision': round(float(P[k]), 3), 'recall': round(float(R[k]), 3), 'f1': round(float(F[k]), 3),
                                    'pct_area': round(float((oof >= T[k]).mean() * 100), 1)}
print('PR-AUC', round(pr_auc, 3), 'prevalencia', round(prev, 3), umbrales)
print('AUC por bloque', np.round(aucs, 3), 'AUC global (CV espacial)', round(auc_global, 3))

modelo = RandomForestClassifier(**params).fit(X, y)
imp = permutation_importance(modelo, X, y, scoring='roc_auc', n_repeats=5, random_state=0, n_jobs=-1)
importancia = pd.Series(imp.importances_mean, index=VARS).sort_values(ascending=False)
print(importancia.round(4))

# Mapa de susceptibilidad: se fija la densidad de población en la mediana para quitar el sesgo de reporte
Xp = X.copy(); Xp['dens_pob'] = X['dens_pob'].median()
p = modelo.predict_proba(Xp)[:, 1]
malla['prob'] = p
cortes = np.percentile(p, [50, 75, 90, 97])
etiquetas = ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta']
malla['clase'] = pd.cut(p, [-1] + list(cortes) + [2], labels=etiquetas).astype(str)
malla['clase_n'] = pd.cut(p, [-1] + list(cortes) + [2], labels=[1, 2, 3, 4, 5]).astype(int)

# ¿Qué % de encharcamientos cae en cada clase? Se evalúa con las predicciones fuera de muestra (CV espacial)
malla['clase_cv'] = np.digitize(oof, np.percentile(oof, [50, 75, 90, 97])) + 1
tab = malla.groupby('clase_cv').agg(celdas=('cid', 'size'), ench=('n_ench', 'sum'))
tab['pct_area'] = (tab.celdas / tab.celdas.sum() * 100).round(1)
tab['pct_ench'] = (tab.ench / tab.ench.sum() * 100).round(1)
print(tab)

# Comparación con el Atlas de Riesgos (peligro por inundación por AGEB)
orden = {'Muy Bajo': 1, 'Bajo': 2, 'Medio': 3, 'Alto': 4, 'Muy Alto': 5}
a = malla['atlas_inund'].map(orden)
ok = a.notna()
rho = pd.Series(malla.loc[ok, 'clase_n']).corr(a[ok], method='spearman')
print('Spearman vs Atlas', round(rho, 3))
a0 = a.fillna(0)
auc_atlas = roc_auc_score(y, a0); pr_auc_atlas = average_precision_score(y, a0)
print('Atlas AUC', round(auc_atlas, 3), 'PR-AUC', round(pr_auc_atlas, 3))

resumen = {
    'celdas': int(len(malla)), 'tam_celda_m': 200, 'encharcamientos': int(malla.n_ench.sum()),
    'celdas_con_ench': int(y.sum()), 'auc_cv_espacial': round(float(auc_global), 3),
    'auc_bloques': [round(float(a_), 3) for a_ in aucs],
    'importancia': {k: round(float(v), 4) for k, v in importancia.items()},
    'tabla_cv': tab.reset_index().to_dict(orient='records'),
    'spearman_atlas': round(float(rho), 3), 'pr_auc': round(float(pr_auc), 3), 'prevalencia': round(float(prev), 3),
    'umbrales': umbrales, 'hiperparametros': {k: params[k] for k in ('n_estimators', 'min_samples_leaf', 'max_features')}, 'pr_auc_atlas': round(float(pr_auc_atlas), 3), 'auc_atlas': round(float(auc_atlas), 3), 'cortes_prob': [round(float(c_), 4) for c_ in cortes]
}
json.dump(resumen, open('resumen_modelo.json', 'w'), ensure_ascii=False, indent=1)
malla.to_file('malla_resultado.gpkg', driver='GPKG')
