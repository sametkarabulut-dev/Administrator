"""Aynı Sentinel-2B karesinden yerel görüntü ve yol kesişimlerini yeniden üret."""
import json
import math
from pathlib import Path

import numpy as np
import rasterio as rio
from rasterio.warp import Resampling, reproject, transform, transform_bounds

HERE = Path(__file__).resolve().parent
WEST, SOUTH, EAST, NORTH = BOUNDS = (42.01, 38.31, 42.23, 38.54)
PROJECTED = transform_bounds(4326, 3857, *BOUNDS)
DATES = {"clear": "2026-10-10T08:09:19.181000Z", "snow": "2026-11-09T08:09:20.295000Z"}
ROOT = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/38/S/KH"


def sample_grid(url, width, height, method):
    """MapLibre'ın görüntü dörtgenine oturması için Web Mercator ızgarası kullan."""
    with rio.open(url) as src:
        bounds = transform_bounds(4326, src.crs, *BOUNDS)
        crop = rio.windows.from_bounds(*bounds, transform=src.transform).round_offsets()
        window = rio.windows.Window(crop.col_off - 2, crop.row_off - 2,
                                    int(crop.width) + 6, int(crop.height) + 6)
        result = np.empty((height, width), dtype=src.dtypes[0])
        reproject(
            src.read(1, window=window), result, src_crs=src.crs,
            src_transform=src.window_transform(window), dst_crs="EPSG:3857",
            dst_transform=rio.transform.from_bounds(*PROJECTED, width, height),
            resampling=method,
        )
    return result


def save_raster(name, driver, bands, **options):
    count, height, width = bands.shape
    with rio.open(HERE / name, "w", driver=driver, count=count, width=width, height=height,
                  dtype="uint8", **options) as output:
        output.write(bands)


def scene(label, timestamp):
    date = timestamp[:10]
    item = "S2B_38SKH_" + date.replace("-", "") + "_0_L2A"
    base = f"{ROOT}/2026/{date[5:7]}/{item}"
    # Kar ve gölgeler birlikte seçilebilsin diye iki tarihe aynı parlaklık eğrisini uygula.
    rgb = np.stack([sample_grid(f"{base}/B0{n}.tif", 1920, 2560, Resampling.bilinear) for n in (4, 3, 2)])
    pixels = np.arcsinh(rgb.astype("float32") / 400) * (255 / np.arcsinh(30))
    save_raster(label + ".jpg", "JPEG", np.clip(pixels, 0, 255).astype("uint8"), quality=90)

    scl = sample_grid(base + "/SCL.tif", 960, 1280, Resampling.nearest)
    save_raster(label + "-scl.png", "PNG", scl[None])
    counts = np.bincount(scl.ravel(), minlength=12)
    return {
        "id": item, "date": date, "datetime": timestamp,
        "source": "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/" + item,
        "snowPct": round(100 * counts[11] / scl.size, 4),
        "cloudPct": round(100 * counts[8:11].sum() / scl.size, 4),
        "unknownPct": round(100 * counts[[0, 1, 2, 3, 7, 8, 9, 10]].sum() / scl.size, 4),
    }


def crossings(a, b):
    """Bir eksende a ile b arasındaki ızgara sınırlarına varış oranları."""
    for k in range(math.floor(min(a, b)) + 1, math.ceil(max(a, b))):
        yield (k - a) / (b - a)


def road_parts(points, grid, inverse):
    # Özgün 20 m karosunda kesişimleri bul. Bir parçanın ortası tek bir pikselde kalır.
    xs, ys = transform(4326, 32638, *zip(*points))
    cells = [inverse * xy for xy in zip(xs, ys)]
    for i, ((u, v), (x, y)) in enumerate(zip(cells, cells[1:])):
        length = math.hypot(xs[i+1] - xs[i], ys[i+1] - ys[i])
        if not length:
            continue
        cuts = sorted({0, 1, *crossings(u, x), *crossings(v, y)})
        for a, b in zip(cuts, cuts[1:]):
            t = (a + b) / 2
            code = grid[int(v + t * (y - v)), int(u + t * (x - u))]
            state = "snow" if code == 11 else "other" if code in (4, 5, 6) else "unknown"
            end = [round(p + b * (q - p), 8) for p, q in zip(points[i], points[i+1])]
            yield state, end, (b - a) * length, b == 1


def roads(item):
    source = json.loads((HERE.parent / "city/streets.geojson").read_text(encoding="utf8"))
    with rio.open(f"{ROOT}/2026/11/{item}/SCL.tif") as src:
        assert src.crs.to_epsg() == 32638 and src.res == (20, 20)
        grid, inverse = src.read(1), ~src.transform
    features = []
    totals = {"snow": 0, "other": 0, "unknown": 0}
    snowy = set()
    covered = set()
    for index, road in enumerate(source["features"]):
        points = road["geometry"]["coordinates"]
        properties = road["properties"]
        if properties.get("covered") or properties.get("tunnel") == "yes" or "tünel" in properties.get("name", "").lower():
            covered.add(index)
        # Aynı durumdaki ardışık parçaları birleştir. Kaynak viraj noktalarını koru.
        previous, start = None, points[0]
        for state, end, length, corner in road_parts(points, grid, inverse):
            if index in covered:
                state = "unknown"  # Uydu tünelin üzerindeki yüzeyi görür.
            if state != previous:
                if previous and start != line[-1]:
                    line.append(start)
                props = {**properties, "road": index, "state": state, "meters": 0}
                if index in covered:
                    props["covered"] = True
                line = [start]
                features.append({"type": "Feature", "properties": props,
                                 "geometry": {"type": "LineString", "coordinates": line}})
            if state == "snow":
                snowy.add(index)
            props["meters"] += length
            totals[state] += length
            if corner and end != line[-1]:
                line.append(end)
            previous, start = state, end
    for f in features:
        f["properties"]["meters"] = round(f["properties"]["meters"], 3)
    save_json("roads.geojson", {"type": "FeatureCollection", "features": features})
    return {
        "roadCount": len(source["features"]), "snowRoadCount": len(snowy),
        "coveredRoadCount": len(covered),
        "totalKm": round(sum(totals.values()) / 1000, 3),
        **{key + "Km": round(meters / 1000, 3) for key, meters in totals.items()},
    }


def save_json(name, data):
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"), indent=2 if name == "metadata.json" else None)
    (HERE / name).write_text(text + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="3", GDAL_HTTP_MULTIRANGE="SERIAL"):
        metadata = {label: scene(label, date) for label, date in DATES.items()}
        metadata["coordinates"] = [[WEST, NORTH], [EAST, NORTH], [EAST, SOUTH], [WEST, SOUTH]]
        metadata.update(roads(metadata["snow"]["id"]))
        save_json("metadata.json", metadata)
