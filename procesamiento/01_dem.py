# Paso 1: mosaico del DEM (Terrarium z13) -> GeoTIFF UTM 14N a 30 m
import json, math, numpy as np
from PIL import Image
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling, calculate_default_transform

m = json.load(open('raw/tiles/meta.json'))
z, x0, x1, y0, y1 = m['z'], m['x0'], m['x1'], m['y0'], m['y1']
W = (x1 - x0 + 1) * 256; H = (y1 - y0 + 1) * 256
dem = np.zeros((H, W), dtype=np.float32)
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        a = np.asarray(Image.open(f'raw/tiles/{x}_{y}.png').convert('RGB')).astype(np.float32)
        e = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        dem[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = e

R = 6378137.0; orig = math.pi * R; ts = 2 * orig / 2 ** z
minx = -orig + x0 * ts; maxx = -orig + (x1 + 1) * ts
maxy = orig - y0 * ts; miny = orig - (y1 + 1) * ts
tr = from_bounds(minx, miny, maxx, maxy, W, H)
dst_crs = 'EPSG:32614'
t2, w2, h2 = calculate_default_transform('EPSG:3857', dst_crs, W, H, minx, miny, maxx, maxy, resolution=30)
out = np.zeros((h2, w2), dtype=np.float32)
reproject(dem, out, src_transform=tr, src_crs='EPSG:3857', dst_transform=t2, dst_crs=dst_crs,
          resampling=Resampling.bilinear, dst_nodata=-9999)
with rasterio.open('dem_utm30.tif', 'w', driver='GTiff', height=h2, width=w2, count=1, dtype='float32',
                   crs=dst_crs, transform=t2, nodata=-9999) as d:
    d.write(out, 1)
print('DEM', out.shape, np.nanmin(out[out > -9000]), out.max())
