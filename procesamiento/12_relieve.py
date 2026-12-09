# Paso 12: capa de relieve para la web (MDT de 30 m en EPSG:6369).
# Pendiente por clases (DEM suavizado) multiplicada por un sombreado multidireccional, reproyectada a Web Mercator.
import rasterio, numpy as np
from scipy.ndimage import gaussian_filter
from rasterio.warp import calculate_default_transform, reproject, Resampling
from PIL import Image

r = rasterio.open('dem_utm30.tif'); z = r.read(1).astype('float32'); m = z == -9999; z[m] = np.nan
zf = np.where(m, np.nanmean(z), z); dx = 30
gy, gx = np.gradient(zf, dx); sy, sx = np.gradient(gaussian_filter(zf, 2.5), dx)
pend = np.degrees(np.arctan(np.hypot(sx, sy))); asp = np.arctan2(-gx, gy)
def sombra(az, alt):
    az = np.radians(360 - az + 90); alt = np.radians(alt); sl = np.arctan(np.hypot(gx, gy) * 1.5)
    return np.clip(np.sin(alt) * np.cos(sl) + np.cos(alt) * np.sin(sl) * np.cos(az - asp), 0, 1)
h = gaussian_filter(sombra(315, 45) * 0.55 + sombra(270, 45) * 0.2 + sombra(0, 45) * 0.15 + sombra(225, 45) * 0.1, 0.6)
colores = np.array([[246, 243, 230], [230, 218, 176], [208, 172, 112], [166, 116, 70], [112, 72, 48]], float)
k = np.digitize(pend, [2, 5, 15, 30])          # <2°, 2–5°, 5–15°, 15–30°, >30°
rgb = np.clip(colores[k] * (0.42 + 0.68 * h[..., None]), 0, 255).astype('uint8')
src = np.concatenate([np.moveaxis(rgb, 2, 0), np.where(m, 0, 255).astype('uint8')[None]], 0)
tr, W, H = calculate_default_transform(r.crs, 'EPSG:3857', r.width, r.height, *r.bounds, resolution=38)
dst = np.zeros((4, H, W), 'uint8')
for b in range(4):
    reproject(src[b], dst[b], src_transform=r.transform, src_crs=r.crs, dst_transform=tr, dst_crs='EPSG:3857', resampling=Resampling.bilinear)
Image.fromarray(np.moveaxis(dst, 0, 2), 'RGBA').save('web2/relieve_mdt.webp', 'WEBP', quality=75, method=6)
