# Paso 11: comparación de modelos con Grid Search en CADA modelo y validación cruzada espacial anidada
# Bucle externo: los mismos 5 grupos de bloques de 3 km (evaluación honesta en zonas no vistas).
# Bucle interno: GridSearchCV (rejilla completa) solo con los grupos de entrenamiento, GroupKFold(3), optimizando PR-AUC.
# Modelos: Random Forest, regresión logística, Gradient Boosting, XGBoost, LightGBM,
#          K-means (clustering), MLP (deep learning), Deep Feature Extraction + Random Forest (híbrido)
#          y clasificación en cascada (filtrado con Random Forest + refinamiento con MLP).
import json, os, sys, time, warnings, numpy as np, geopandas as gpd
from sklearn.base import BaseEstimator, ClassifierMixin, clone
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from sklearn.cluster import KMeans
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GridSearchCV, GroupKFold
from sklearn.metrics import roc_auc_score, average_precision_score
from xgboost import XGBClassifier
from lightgbm import LGBMClassifier
warnings.filterwarnings('ignore')


class KMeansProb(BaseEstimator, ClassifierMixin):
    """Clustering: agrupa las celdas con K-means (variables estandarizadas) y asigna a cada grupo
    la proporción de celdas con encharcamiento observada en entrenamiento (suavizada)."""
    def __init__(self, k=50, suav=5):
        self.k, self.suav = k, suav
    def fit(self, X, y):
        self.classes_ = np.array([0, 1]); self.sc_ = StandardScaler().fit(X)
        self.km_ = KMeans(n_clusters=self.k, n_init=4, random_state=42).fit(self.sc_.transform(X))
        lab = self.km_.labels_; prev = y.mean()
        self.tasa_ = np.array([(y[lab == j].sum() + self.suav * prev) / ((lab == j).sum() + self.suav) for j in range(self.k)])
        return self
    def predict_proba(self, X):
        p = self.tasa_[self.km_.predict(self.sc_.transform(X))]
        return np.c_[1 - p, p]


def capas_ocultas(mlp, Xs):
    """Activaciones de la última capa oculta del MLP (rasgos profundos)."""
    a = Xs
    for W, b in zip(mlp.coefs_[:-1], mlp.intercepts_[:-1]):
        a = np.maximum(a @ W + b, 0)
    return a


class DeepFeaturesRF(BaseEstimator, ClassifierMixin):
    """Híbrido: un MLP aprende rasgos profundos; su última capa oculta se agrega a las 16 variables
    y con todo se entrena un Random Forest."""
    def __init__(self, capas=(64, 32), alpha=1e-3, hoja=25):
        self.capas, self.alpha, self.hoja = capas, alpha, hoja
    def fit(self, X, y):
        self.classes_ = np.array([0, 1]); self.sc_ = StandardScaler().fit(X); Xs = self.sc_.transform(X)
        self.mlp_ = MLPClassifier(hidden_layer_sizes=self.capas, alpha=self.alpha, early_stopping=True, n_iter_no_change=20,
                                  max_iter=500, random_state=42).fit(Xs, y)
        self.rf_ = RandomForestClassifier(n_estimators=300, min_samples_leaf=self.hoja, max_features=0.3,
                                          class_weight='balanced_subsample', n_jobs=-1, random_state=42)
        self.rf_.fit(np.c_[X, capas_ocultas(self.mlp_, Xs)], y)
        return self
    def predict_proba(self, X):
        Xs = self.sc_.transform(X)
        return self.rf_.predict_proba(np.c_[X, capas_ocultas(self.mlp_, Xs)])


class CascadaRFMLP(BaseEstimator, ClassifierMixin):
    """Cascada: (1) un Random Forest filtra la fracción q de celdas más susceptibles;
    (2) un MLP entrenado solo con esas celdas candidatas refina su orden. Las celdas filtradas
    conservan la probabilidad del Random Forest y siempre quedan por debajo de las candidatas."""
    def __init__(self, q=0.3, capas=(64, 32), alpha=1e-3):
        self.q, self.capas, self.alpha = q, capas, alpha
    def fit(self, X, y):
        self.classes_ = np.array([0, 1])
        self.rf_ = RandomForestClassifier(n_estimators=300, min_samples_leaf=25, max_features=0.3,
                                          class_weight='balanced_subsample', n_jobs=-1, random_state=42).fit(X, y)
        p = self.rf_.predict_proba(X)[:, 1]; self.umbral_ = np.quantile(p, 1 - self.q); cand = p >= self.umbral_
        self.mlp_ = make_pipeline(StandardScaler(), MLPClassifier(hidden_layer_sizes=self.capas, alpha=self.alpha,
                                  early_stopping=True, n_iter_no_change=20, max_iter=500, random_state=42)).fit(X[cand], y[cand])
        return self
    def predict_proba(self, X):
        p = self.rf_.predict_proba(X)[:, 1].copy(); cand = p >= self.umbral_
        if cand.any():
            p[cand] = self.umbral_ + (1 - self.umbral_) * self.mlp_.predict_proba(X[cand])[:, 1]
        return np.c_[1 - p, p]


malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()).values; y = malla['y'].values
c = malla.centroid
bloque = ((c.x // 3000).astype(int).astype(str) + '_' + (c.y // 3000).astype(int).astype(str))
rng = np.random.RandomState(42)
ub = bloque.unique(); grupo_de = dict(zip(ub, rng.randint(0, 5, len(ub))))
grupo = bloque.map(grupo_de).values
spw = float((y == 0).sum() / (y == 1).sum())

MODELOS = {
    'Random Forest': (RandomForestClassifier(n_estimators=300, class_weight='balanced_subsample', n_jobs=-1, random_state=42),
                      {'min_samples_leaf': [25, 50, 100], 'max_features': [0.3, 0.5, 0.7]}),
    'Regresión logística regularizada': (make_pipeline(StandardScaler(), LogisticRegression(class_weight='balanced', max_iter=2000, solver='saga')),
                      {'logisticregression__C': [0.01, 0.1, 1, 10], 'logisticregression__penalty': ['l1', 'l2']}),
    'K-means (clustering)': (KMeansProb(), {'k': [10, 25, 50, 100, 200]}),
    'MLP (deep learning)': (make_pipeline(StandardScaler(), MLPClassifier(early_stopping=True, n_iter_no_change=20, max_iter=500, random_state=42)),
                      {'mlpclassifier__hidden_layer_sizes': [(64, 32), (128, 64, 32)], 'mlpclassifier__alpha': [1e-3, 1e-1, 1], 'mlpclassifier__learning_rate_init': [1e-3, 1e-2]}),
    'Deep Feature Extraction + Random Forest': (DeepFeaturesRF(), {'capas': [(64, 32), (128, 64)], 'hoja': [25, 50]}),
    'Cascada (Random Forest + MLP)': (CascadaRFMLP(), {'q': [0.2, 0.4, 0.6], 'alpha': [1e-3, 1e-1]}),
    'XGBoost': (XGBClassifier(n_estimators=300, scale_pos_weight=spw, subsample=0.8, colsample_bytree=0.8, tree_method='hist', n_jobs=2, random_state=42, verbosity=0),
                {'learning_rate': [0.03, 0.1], 'max_depth': [3, 5], 'min_child_weight': [5, 10]}),
    'LightGBM': (LGBMClassifier(n_estimators=300, scale_pos_weight=spw, subsample=0.8, subsample_freq=1, colsample_bytree=0.8, n_jobs=2, random_state=42, verbose=-1),
                 {'learning_rate': [0.03, 0.1], 'num_leaves': [15, 31], 'min_child_samples': [50, 100]}),
    'Gradient Boosting (sklearn)': (HistGradientBoostingClassifier(class_weight='balanced', max_iter=300, l2_regularization=1, random_state=42),
                 {'learning_rate': [0.03, 0.1], 'max_leaf_nodes': [15, 31], 'min_samples_leaf': [50, 100]}),
}

SALIDA = 'comparacion_gridsearch.json'
res = json.load(open(SALIDA)) if os.path.exists(SALIDA) else {}
for nombre, (est, grid) in MODELOS.items():
    if nombre in res: continue
    t0 = time.time(); oof = np.zeros(len(y)); pr_f, auc_f, mejores = [], [], []
    n_comb = int(np.prod([len(v) for v in grid.values()]))
    for k in range(5):
        tr, te = grupo != k, grupo == k
        gs = GridSearchCV(clone(est), grid, scoring='average_precision', cv=GroupKFold(n_splits=3), n_jobs=1, refit=True)
        gs.fit(X[tr], y[tr], groups=grupo[tr]); mejores.append({k2: str(v) for k2, v in gs.best_params_.items()})
        oof[te] = gs.best_estimator_.predict_proba(X[te])[:, 1]
        pr_f.append(average_precision_score(y[te], oof[te])); auc_f.append(roc_auc_score(y[te], oof[te]))
        print(' ', nombre, 'grupo', k, round(pr_f[-1], 3), gs.best_params_, round(time.time() - t0), 's', flush=True)
    top25 = oof >= np.percentile(oof, 75)
    res[nombre] = {'pr_auc': round(float(average_precision_score(y, oof)), 3), 'pr_auc_media': round(float(np.mean(pr_f)), 3),
                   'pr_auc_de': round(float(np.std(pr_f)), 3), 'auc': round(float(roc_auc_score(y, oof)), 3),
                   'auc_media': round(float(np.mean(auc_f)), 3), 'auc_de': round(float(np.std(auc_f)), 3),
                   'recall_25': round(float(y[top25].sum() / y.sum()), 3), 'pr_auc_folds': [round(float(v), 3) for v in pr_f],
                   'auc_folds': [round(float(v), 3) for v in auc_f], 'combinaciones': n_comb,
                   'rejilla': {k2: [str(v) for v in vs] for k2, vs in grid.items()}, 'mejores': mejores, 'seg': round(time.time() - t0)}
    res['_prevalencia'] = round(float(y.mean()), 3)
    json.dump(res, open(SALIDA, 'w'), ensure_ascii=False, indent=1)
    print(nombre, {k2: v for k2, v in res[nombre].items() if k2 in ('pr_auc_media', 'pr_auc_de', 'auc_media', 'recall_25', 'seg')}, flush=True)
print('listo')
