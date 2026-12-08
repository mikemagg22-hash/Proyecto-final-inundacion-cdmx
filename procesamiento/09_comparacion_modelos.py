# Paso 9: comparación sistemática de modelos con validación cruzada espacial ANIDADA
# Bucle externo: los mismos 5 grupos de bloques de 3 km del modelo publicado (evaluación honesta).
# Bucle interno: ajuste de hiperparámetros (búsqueda aleatoria) solo con los grupos de entrenamiento,
# dejando fuera un grupo a la vez (GroupKFold), optimizando PR-AUC (average precision). Así no hay fuga de datos.
import json, time, warnings, numpy as np, pandas as pd, geopandas as gpd
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import RandomizedSearchCV, GroupKFold
from sklearn.metrics import roc_auc_score, average_precision_score
from xgboost import XGBClassifier
from lightgbm import LGBMClassifier
warnings.filterwarnings('ignore')

malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()).values; y = malla['y'].values
c = malla.centroid
bloque = ((c.x // 3000).astype(int).astype(str) + '_' + (c.y // 3000).astype(int).astype(str))
rng = np.random.RandomState(42)
ub = bloque.unique(); grupo_de = dict(zip(ub, rng.randint(0, 5, len(ub))))
grupo = bloque.map(grupo_de).values
spw = float((y == 0).sum() / (y == 1).sum())   # peso de la clase minoritaria (~19.4)

MODELOS = {
    'Random Forest (publicado, sin ajuste)': (
        RandomForestClassifier(n_estimators=500, min_samples_leaf=50, max_features=0.5, class_weight='balanced_subsample', n_jobs=-1, random_state=42), None, 0),
    'Random Forest (ajustado)': (
        RandomForestClassifier(n_estimators=200, class_weight='balanced_subsample', n_jobs=-1, random_state=42),
        {'min_samples_leaf': [10, 25, 50, 100], 'max_features': [0.3, 0.5, 0.7], 'max_depth': [None, 12, 20]}, 8),
    'Gradient Boosting (sklearn)': (
        HistGradientBoostingClassifier(class_weight='balanced', random_state=42),
        {'learning_rate': [0.03, 0.06, 0.1], 'max_leaf_nodes': [15, 31, 63], 'min_samples_leaf': [20, 50, 100], 'l2_regularization': [0, 1, 5], 'max_iter': [200, 400]}, 10),
    'XGBoost': (
        XGBClassifier(n_estimators=400, scale_pos_weight=spw, eval_metric='aucpr', tree_method='hist', n_jobs=2, random_state=42, verbosity=0),
        {'learning_rate': [0.03, 0.06, 0.1], 'max_depth': [3, 4, 6], 'min_child_weight': [1, 5, 10], 'subsample': [0.7, 0.9], 'colsample_bytree': [0.6, 0.8, 1.0]}, 10),
    'LightGBM': (
        LGBMClassifier(n_estimators=400, scale_pos_weight=spw, n_jobs=2, random_state=42, verbose=-1),
        {'learning_rate': [0.03, 0.06, 0.1], 'num_leaves': [15, 31, 63], 'min_child_samples': [20, 50, 100], 'subsample': [0.7, 0.9], 'subsample_freq': [1], 'colsample_bytree': [0.6, 0.8, 1.0], 'reg_lambda': [0, 1, 5]}, 10),
    'Regresión logística regularizada': (
        make_pipeline(StandardScaler(), LogisticRegression(class_weight='balanced', max_iter=2000, solver='saga')),
        {'logisticregression__C': [0.01, 0.03, 0.1, 0.3, 1, 3], 'logisticregression__penalty': ['l1', 'l2']}, 8),
}

res = {}
for nombre, (est, grid, n_iter) in MODELOS.items():
    t0 = time.time(); oof = np.zeros(len(y)); pr_f, auc_f, mejores = [], [], []
    for k in range(5):
        tr, te = grupo != k, grupo == k
        if grid:
            bus = RandomizedSearchCV(est, grid, n_iter=n_iter, scoring='average_precision', cv=GroupKFold(n_splits=4),
                                     random_state=k, n_jobs=1, refit=True)
            bus.fit(X[tr], y[tr], groups=grupo[tr]); m = bus.best_estimator_; mejores.append(bus.best_params_)
        else:
            m = est.fit(X[tr], y[tr])
        oof[te] = m.predict_proba(X[te])[:, 1]
        pr_f.append(average_precision_score(y[te], oof[te])); auc_f.append(roc_auc_score(y[te], oof[te]))
    top25 = oof >= np.percentile(oof, 75)
    res[nombre] = {'pr_auc': round(float(average_precision_score(y, oof)), 3), 'pr_auc_media': round(float(np.mean(pr_f)), 3),
                   'pr_auc_de': round(float(np.std(pr_f)), 3), 'auc': round(float(roc_auc_score(y, oof)), 3),
                   'auc_media': round(float(np.mean(auc_f)), 3), 'auc_de': round(float(np.std(auc_f)), 3),
                   'recall_25': round(float(y[top25].sum() / y.sum()), 3), 'pr_auc_folds': [round(float(v), 3) for v in pr_f],
                   'mejores': [str(b) for b in mejores], 'seg': round(time.time() - t0)}
    print(nombre, {k: v for k, v in res[nombre].items() if k not in ('mejores',)}, flush=True)
res['_prevalencia'] = round(float(y.mean()), 3)
json.dump(res, open('comparacion_modelos.json', 'w'), ensure_ascii=False, indent=1)
print('listo')
