# Paso 2: variables del terreno a partir del DEM (pendiente, TPI, acumulación de flujo, TWI, HAND)
import numpy as _np
if not hasattr(_np, "in1d"): _np.in1d = _np.isin
import numpy as np, rasterio
from pysheds.grid import Grid
from scipy import ndimage

grid = Grid.from_raster('dem_utm30.tif')
dem = grid.read_raster('dem_utm30.tif')
pit = grid.fill_pits(dem)
flooded = grid.fill_depressions(pit)
inflated = grid.resolve_flats(flooded)
fdir = grid.flowdir(inflated)
acc = grid.accumulation(fdir)
cell = 30.0

z = np.array(dem, dtype=np.float32)
nod = z < -9000
z[nod] = np.nan
gy, gx = np.gradient(np.where(nod, np.nanmean(z), z), cell)
slope = np.degrees(np.arctan(np.hypot(gx, gy))).astype(np.float32)

# TPI: elevación - media en ventana de ~1 km
zf = np.where(nod, np.nanmean(z), z)
tpi = (zf - ndimage.uniform_filter(zf, size=33)).astype(np.float32)

# Profundidad de depresión (cuánto se "llenaría" el terreno) – indica zonas bajas cerradas
depr = (np.array(inflated, dtype=np.float32) - np.array(dem, dtype=np.float32))
depr[nod] = np.nan

a = np.array(acc, dtype=np.float64) * cell * cell
tanb = np.tan(np.radians(np.maximum(slope, 0.1)))
twi = np.log((a / cell + 1) / tanb).astype(np.float32)

# HAND: altura sobre el drenaje más cercano (cauces con > 0.5 km2 de área de aporte)
streams = acc > (0.5e6 / (cell * cell))
hand = grid.compute_hand(fdir, inflated, streams)
hand = np.array(hand, dtype=np.float32)

with rasterio.open('dem_utm30.tif') as src:
    prof = src.profile
prof.update(count=6, nodata=np.nan, dtype='float32')
with rasterio.open('terreno_utm30.tif', 'w', **prof) as d:
    for i, (arr, name) in enumerate([(z, 'elev'), (slope, 'pend'), (tpi, 'tpi'), (np.log10(a + 1).astype(np.float32), 'logacc'), (twi, 'twi'), (hand, 'hand')], 1):
        arr = arr.astype(np.float32); arr[nod] = np.nan
        d.write(arr, i); d.set_band_description(i, name)
np.save('depresion.npy', depr)
print('ok', np.nanpercentile(hand, [5, 50, 95]), np.nanpercentile(twi, [5, 50, 95]))
