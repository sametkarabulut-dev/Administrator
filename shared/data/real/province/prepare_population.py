"""Clip Meta HRSL 2020 Turkey to Bitlis, retaining populated cell centres.
Source and attribution in roads.md. Pass the original HDX GeoTIFF zip as argv[1].
"""
import json
from pathlib import Path
import sys
from zipfile import ZipFile

import numpy as np
import rasterio
from rasterio.mask import mask

ROOT = Path(__file__).parent
archive = Path(sys.argv[1]).resolve()
with ZipFile(archive) as z:
    name = next(p for p in z.namelist() if p.lower().endswith(".tif") and not p.startswith("__"))
boundary = json.loads((ROOT / "boundary.geojson").read_text(encoding="utf8"))["geometry"]
with rasterio.open(f"zip://{archive.as_posix()}!{name}") as src:
    if src.crs.to_epsg() != 4326:
        raise ValueError(src.crs)
    image, transform = mask(src, [boundary], crop=True, filled=False, indexes=1)
    rows, cols = np.where(image.filled(0) > 0)
    xs, ys = rasterio.transform.xy(transform, rows, cols)
    cells = np.column_stack([xs, ys, image[rows, cols]]).round(6).tolist()
print(len(cells), round(sum(c[2] for c in cells)))
(ROOT / "population2020.json").write_text(json.dumps(cells, separators=(",", ":")), encoding="utf8")
