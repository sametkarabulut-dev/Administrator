# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==13.0.0"]
# ///
"""NASA GIBS karolarından Bitlis çevresinin 2023–2025 aylık kar örtüsünü üret."""

import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image

YEARS = [2023, 2024, 2025]
WEST, NORTH, STEP = 41.5, 39.25, 0.05
COLS, ROWS = 34, 27
LAYER = "MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct"
GIBS = "https://gibs.earthdata.nasa.gov"
LEGEND = f"{GIBS}/colormaps/v1.3/MODIS_NDSI_Snow_Cover.xml"
TILE = f"{GIBS}/wmts/epsg4326/best/{LAYER}/default/{{date}}-01/2km/5/5/24.png"
OUTPUT = Path(__file__).parent / "data/real/snow-monthly.json"


def read(url, filename):
    # İsteğe bağlı yerel arşiv, aynı 36 karoyla çevrimdışı doğrulamayı sağlar.
    if len(sys.argv) > 1:
        return (Path(sys.argv[1]) / filename).read_bytes()
    return subprocess.check_output([
        "curl", "-fsSL", "--max-time", "30", "--retry", "3", "--retry-all-errors", url
    ])


def color_values():
    legend = ElementTree.fromstring(read(LEGEND, "legend.xml"))
    colors = {}
    for entry in legend.iter("ColorMapEntry"):
        rgb = tuple(map(int, entry.attrib["rgb"].split(",")))
        alpha = 0 if entry.attrib["transparent"] == "true" else 255
        value = int(entry.attrib["sourceValue"].strip("[]"))
        # Saydam yeşil gerçek sıfırdır. Bulut, su ve diğer maskeler de saydamdır.
        colors[(*rgb, alpha)] = value if 0 <= value <= 100 else None
    if set(colors.values()) != set(range(101)) | {None}:
        raise ValueError("NASA renk tablosu değişmiş")
    return colors


def sample(date, colors):
    image = read(TILE.format(date=date), date + ".png")
    with Image.open(BytesIO(image)) as tile:
        if tile.size != (512, 512) or tile.mode != "P":
            raise ValueError(f"{date} karosu beklenen palet biçiminde değil")
        pixels = tile.convert("RGBA").load()
    # EPSG:4326 z5 karo 24/5, 36°–45° doğu ve 36°–45° kuzey aralığıdır.
    # Her 0,05° hücrenin merkezine düşen piksel okunur. Renkler karıştırılmaz.
    values = []
    for row in range(ROWS):
        lat = NORTH - (row + 0.5) * STEP
        y = int((45 - lat) * 512 / 9)
        for col in range(COLS):
            lon = WEST + (col + 0.5) * STEP
            x = int((lon - 36) * 512 / 9)
            values.append(colors[pixels[x, y]])
    return values


def monthly_average(month, colors):
    samples = [sample(f"{year}-{month:02d}", colors) for year in YEARS]
    values, counts = [], []
    for cell in zip(*samples, strict=True):
        valid = [v for v in cell if v is not None]
        counts.append(len(valid))
        values.append(round(sum(valid) / len(valid), 1) if valid else None)
    return {"month": month, "values": values, "counts": counts}


if __name__ == "__main__":
    palette = color_values()
    result = {
        "source": LAYER,
        "doi": "https://doi.org/10.5067/MODIS/MOD10CM.061",
        "years": YEARS,
        "west": WEST, "north": NORTH, "step": STEP, "cols": COLS, "rows": ROWS,
        "months": [monthly_average(month, palette) for month in range(1, 13)],
    }
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")
