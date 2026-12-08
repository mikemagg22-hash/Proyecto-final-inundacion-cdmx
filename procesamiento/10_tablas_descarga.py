# Paso 10: tablas CSV para descarga (celdas con sus 3 factores principales y resumen por alcaldía)
import json, csv
from shapely.geometry import shape
D = 'web2/data/'
g = json.load(open(D + 'susceptibilidad.geojson')); s = json.load(open('web2/shap.json')); a = json.load(open(D + 'alcaldias.geojson'))
NOM = {'elev': 'Altitud', 'pend': 'Pendiente', 'tpi': 'Posición en el relieve (TPI)', 'logacc': 'Acumulación de flujo', 'twi': 'Índice de humedad (TWI)',
       'hand': 'Altura sobre el drenaje', 'depresion': 'Depresión del terreno', 'dist_rio': 'Cercanía a río o canal', 'dist_agua': 'Cercanía a cuerpo de agua',
       'zona_geo': 'Zona geotécnica', 'lluvia_temp': 'Lluvia de temporada', 'hundimiento': 'Hundimiento del suelo', 'dist_via': 'Cercanía a vialidad primaria',
       'dens_vial': 'Densidad de avenidas', 'dist_desnivel': 'Cercanía a paso a desnivel'}
CL = {1: 'Muy baja', 2: 'Baja', 3: 'Media', 4: 'Alta', 5: 'Muy alta'}
with open(D + 'celdas_susceptibilidad.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f)
    w.writerow(['id', 'latitud', 'longitud', 'alcaldia', 'probabilidad_ia_pct', 'clase', 'encharcamientos_2016_2018', 'altitud_m',
                'factor_1', 'aporte_1_pp', 'factor_2', 'aporte_2_pp', 'factor_3', 'aporte_3_pp'])
    for i, ft in enumerate(g['features']):
        p = ft['properties']; c = shape(ft['geometry']).centroid
        fila = [i, round(c.y, 5), round(c.x, 5), p['a'], p['p'], CL[p['c']], p['n'], p['e']]
        for k, v in sorted(zip(s['vars'], s['v'][i]), key=lambda t: -abs(t[1]))[:3]: fila += [NOM[k], round(v / 10, 1)]
        w.writerow(fila)
CAB = {'nombre': 'alcaldia', 'celdas': 'celdas_200m', 'ench': 'encharcamientos_2016_2018', 'alta': 'pct_area_alta_o_muy_alta',
       'media_mas': 'pct_area_media_o_mas', 'prob': 'probabilidad_media_ia_pct', 'area': 'area_urbana_km2'}
with open(D + 'resumen_alcaldias.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f); keys = list(a['features'][0]['properties'].keys())
    w.writerow([CAB.get(k, k) for k in keys])
    for ft in a['features']: w.writerow([ft['properties'][k] for k in keys])
print('CSV listos')
