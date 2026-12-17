"""ESA WorldCover sınıflarını Web Mercator XYZ karolarına dönüştürür. Bkz. LAND.md."""

from math import asinh, floor, pi, radians, tan
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image

SOURCE = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
BOUNDS = (41.45, 37.85, 43.30, 39.30)
COLORS = {
    10: (66, 118, 83), 20: (135, 152, 88), 30: (182, 191, 125), 40: (201, 204, 139),
    50: (215, 192, 167), 60: (193, 174, 145), 70: (244, 247, 246), 80: (52, 150, 172),
    90: (111, 165, 138), 95: (81, 130, 94), 100: (168, 169, 132),
}
# Z8'de kenar karoları da bütünüyle kapsayan kaynak penceresi.
WEST, SOUTH, EAST, NORTH = 40.78, 37.71, 43.60, 39.92
SCALE = 12000  # Bir derecedeki kaynak pikseli sayısı


def read_cover():
    index = np.full(256, 255, dtype="uint8")
    index[list(COLORS)] = np.arange(len(COLORS))
    cover = np.full((round((NORTH - SOUTH) * SCALE), round((EAST - WEST) * SCALE)), 255, dtype="uint8")
    for lat in (36, 39):
        for lon in (39, 42):
            url = SOURCE + f"ESA_WorldCover_10m_2021_v200_N{lat}E{lon:03d}_Map.tif"
            with rasterio.open(url) as source:
                assert source.crs.to_epsg() == 4326 and source.shape == (36000, 36000)
                w, s = max(WEST, lon), max(SOUTH, lat)
                e, n = min(EAST, lon + 3), min(NORTH, lat + 3)
                r, c = round((lat + 3 - n) * SCALE), round((w - lon) * SCALE)
                h, b = round((n - s) * SCALE), round((e - w) * SCALE)
                i, j = round((NORTH - n) * SCALE), round((w - WEST) * SCALE)
                data = source.read(1, window=((r, r + h), (c, c + b)))
                cover[i:i+h, j:j+b] = index[data]
    if cover.max() >= len(COLORS):
        raise ValueError("Kaynakta eksik veya bilinmeyen sınıf var")
    return cover


def tile(cover, z, x, y):
    # Çıkış piksellerinin merkezlerini kaynak boylam ve enlemine dönüştür.
    k = 1 if z == 12 else 3 if z >= 10 else 5
    pos = (np.arange(512 * k) + .5) / (512 * k)
    lon = (x + pos) * 360 / 2**z - 180
    lat = np.degrees(np.arctan(np.sinh(pi * (1 - 2 * (y + pos) / 2**z))))
    cols = np.floor((lon - WEST) * SCALE).astype(int)
    rows = np.floor((NORTH - lat) * SCALE).astype(int)
    values = cover[np.ix_(rows, cols)]
    if k == 1:
        return values

    # Her k × k bölgede en sık sınıfı al. Eşitlikte merkeze öncelik ver.
    samples = values.reshape(512, k, 512, k).transpose(0, 2, 1, 3).reshape(512, 512, k*k)
    center = samples[:, :, k*k//2]
    result, best = center.copy(), np.zeros_like(center)
    for code in np.unique(samples):
        score = 2 * (samples == code).sum(axis=2, dtype="uint8") + (center == code)
        result[score > best] = code
        np.maximum(best, score, out=best)
    return result


def build(folder):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="3",
                      GDAL_HTTP_MULTIRANGE="SERIAL", CPL_VSIL_CURL_CHUNK_SIZE="262144"):
        cover = read_cover()
    palette = bytes(c for color in COLORS.values() for c in color)
    west, south, east, north = BOUNDS
    for z in range(8, 13):
        left, right = [floor((a + 180) / 360 * 2**z) for a in (west, east)]
        top, bottom = [floor((1 - asinh(tan(radians(a))) / pi) * 2**(z-1)) for a in (north, south)]
        for x in range(left, right + 1):
            dest = folder / str(z) / str(x)
            dest.mkdir(parents=True, exist_ok=True)
            for y in range(top, bottom + 1):
                image = Image.fromarray(tile(cover, z, x, y))
                image.putpalette(palette)
                image.save(dest / f"{y}.png", bits=4, compress_level=8)


if __name__ == "__main__":
    build(Path(__file__).with_name("land"))
