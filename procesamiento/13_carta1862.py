# Paso 13: Carta hidrográfica del Valle de México (1862) para la cortina "Antes / Hoy".
# Fuente: Harvard Map Collection (G4412_M4S12_1862_A5.tif, georreferenciada en Web Mercator EPSG:3857, RMS ≈ 336 m).
# Uso educativo y no comercial. Se reduce a la mitad de resolución (~16.6 m/píxel) y se guarda en WebP con transparencia.
import rasterio, numpy as np
from rasterio.enums import Resampling
from PIL import Image
from pyproj import Transformer

r = rasterio.open('G4412_M4S12_1862_A5.tif')
w, h = r.width // 2, r.height // 2
a = r.read(out_shape=(4, h, w), resampling=Resampling.average)
Image.fromarray(np.moveaxis(a, 0, 2), 'RGBA').save('web2/carta1862.webp', 'WEBP', quality=72, method=6)
t = Transformer.from_crs(3857, 4326, always_xy=True); b = r.bounds
print('límites para Leaflet (SO, NE):', t.transform(b.left, b.bottom), t.transform(b.right, b.top))
