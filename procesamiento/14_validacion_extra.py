# Paso 14: validación complementaria sugerida por el profesor (referencias de Saito, Hirzel, Chung y Fabbri, Chicco, Dal Pozzolo, Niculescu-Mizil)
# Recalcula las predicciones fuera de muestra (mismos 5 grupos espaciales y mismos hiperparámetros) y obtiene:
# curva de tasa de éxito, índice de Boyce continuo, MCC por umbral y calibración de la probabilidad.
import json, numpy as np, geopandas as gpd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import matthews_corrcoef, brier_score_loss, roc_auc_score, average_precision_score
from sklearn.isotonic import IsotonicRegression
from sklearn.calibration import calibration_curve
malla = gpd.read_file('malla.gpkg')
VARS = ['elev', 'pend', 'tpi', 'logacc', 'twi', 'hand', 'depresion', 'dist_rio', 'dist_agua',
        'zona_geo', 'lluvia_temp', 'hundimiento', 'dens_pob', 'dist_via', 'dens_vial', 'dist_desnivel']
X = malla[VARS].astype(float).fillna(malla[VARS].median()).values; y = malla['y'].values
c = malla.centroid
bloque = ((c.x // 3000).astype(int).astype(str) + '_' + (c.y // 3000).astype(int).astype(str))
rng = np.random.RandomState(42); ub = bloque.unique(); grupo = bloque.map(dict(zip(ub, rng.randint(0, 5, len(ub))))).values
hp = json.load(open('resumen_modelo.json'))['hiperparametros']
oof = np.zeros(len(y))
for k in range(5):
    tr, te = grupo != k, grupo == k
    m = RandomForestClassifier(**hp, class_weight='balanced_subsample', n_jobs=-1, random_state=42).fit(X[tr], y[tr])
    oof[te] = m.predict_proba(X[te])[:, 1]
np.save('oof.npy', oof)
prev = y.mean()
# 1) Curva de tasa de éxito (Chung y Fabbri, 2003): % acumulado de celdas positivas vs % de área ordenada por susceptibilidad
o = np.argsort(-oof); cum = np.cumsum(y[o]) / y.sum(); area = np.arange(1, len(y) + 1) / len(y)
auc_exito = float(np.trapezoid(cum, area))
curva = {str(p): round(float(cum[int(p / 100 * len(y)) - 1] * 100), 1) for p in (5, 10, 15, 20, 25, 30, 40, 50)}
# 2) Índice de Boyce continuo (Hirzel et al., 2006): razón P/E en ventanas móviles y correlación de Spearman
from scipy.stats import spearmanr
pres = oof[y == 1]; vmin, vmax = oof.min(), oof.max(); ancho = (vmax - vmin) / 10
cent_v = np.linspace(vmin + ancho / 2, vmax - ancho / 2, 101); pe = []
for v in cent_v:
    a, b = v - ancho / 2, v + ancho / 2
    p = ((pres >= a) & (pres <= b)).mean(); e = ((oof >= a) & (oof <= b)).mean()
    pe.append(p / e if e > 0 else np.nan)
pe = np.array(pe); ok = ~np.isnan(pe)
boyce = float(spearmanr(cent_v[ok], pe[ok]).correlation)
# 3) MCC por umbral (Chicco y Jurman, 2020)
mcc = {}
for pc, nom in ((90, 'alta_muy_alta_10'), (75, 'media_o_mas_25')):
    mcc[nom] = round(float(matthews_corrcoef(y, oof >= np.percentile(oof, 100 - (100 - pc)))), 3)
ths = np.percentile(oof, np.arange(50, 99.5, 0.5)); mccs = [matthews_corrcoef(y, oof >= t) for t in ths]
i = int(np.argmax(mccs)); mcc['max'] = round(float(mccs[i]), 3); mcc['max_pct_area'] = round(float((oof >= ths[i]).mean() * 100), 1)
# 4) Calibración: class_weight balanceado infla la probabilidad (Wallace y Dahabreh, 2014; Dal Pozzolo et al., 2015)
beta = prev / (1 - prev)                       # razón positivos/negativos usada al balancear
pcorr = beta * oof / (beta * oof - oof + 1)     # corrección bayesiana de Dal Pozzolo et al. (2015)
iso = np.zeros(len(y))                          # calibración isotónica fuera de muestra (Niculescu-Mizil y Caruana, 2005)
for k in range(5):
    tr, te = grupo != k, grupo == k
    iso[te] = IsotonicRegression(out_of_bounds='clip').fit(oof[tr], y[tr]).predict(oof[te])
cal = {'brier_sin_calibrar': round(float(brier_score_loss(y, oof)), 4), 'brier_dal_pozzolo': round(float(brier_score_loss(y, pcorr)), 4),
       'brier_isotonica': round(float(brier_score_loss(y, iso)), 4), 'brier_prevalencia': round(float(brier_score_loss(y, np.full(len(y), prev))), 4),
       'media_sin_calibrar': round(float(oof.mean()), 3), 'media_dal_pozzolo': round(float(pcorr.mean()), 3), 'prevalencia': round(float(prev), 3)}
fr, mp = calibration_curve(y, oof, n_bins=10, strategy='quantile')
cal['curva_sin_calibrar'] = [[round(float(a), 3), round(float(b), 3)] for a, b in zip(mp, fr)]
for p in (0.5, 0.805, 0.9): cal[f'p{p}_corregida'] = round(float(beta * p / (beta * p - p + 1)), 3)
res = {'auc_tasa_exito': round(auc_exito, 3), 'tasa_exito_pct': curva, 'boyce_continuo': round(boyce, 3), 'mcc': mcc, 'calibracion': cal,
       'control': {'auc': round(float(roc_auc_score(y, oof)), 3), 'pr_auc': round(float(average_precision_score(y, oof)), 3)}}
json.dump(res, open('validacion_extra.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False, indent=1))
