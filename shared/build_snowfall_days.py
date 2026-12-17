"""Open-Meteo ERA5 günlük kar toplamlarından tam ayları sayar."""

import calendar
import json
import math
import subprocess
from datetime import date
from pathlib import Path
from urllib.parse import urlencode

DATA = Path(__file__).parent / "data/real"
YEARS = [2023, 2024, 2025]
THRESHOLD_CM = 0.1


def archive_url(points):
    params = {
        "latitude": ",".join(str(lat) for lon, lat in points.values()),
        "longitude": ",".join(str(lon) for lon, lat in points.values()),
        "daily": "snowfall_sum",
        "start_date": f"{YEARS[0]}-01-01",
        "end_date": f"{YEARS[-1]}-12-31",
        "models": "era5",
        "timezone": "Europe/Istanbul",
        "cell_selection": "land",
    }
    return "https://archive-api.open-meteo.com/v1/archive?" + urlencode(params, safe=",/")


def count_days(daily, year, month):
    # Eksik günü sıfır kabul etmek, ay ortalamasını yapay olarak düşürür.
    count = 0
    for day in range(1, calendar.monthrange(year, month)[1] + 1):
        amount = daily.get(date(year, month, day).isoformat())
        if amount is None:
            return None
        if not math.isfinite(amount) or amount < 0:
            raise ValueError("Geçersiz kar yağışı miktarı")
        if amount >= THRESHOLD_CM:
            count += 1
    return count


def summarize(name, record):
    if record["daily_units"]["snowfall_sum"] != "cm" or record["utc_offset_seconds"] != 10800:
        raise ValueError("Kar birimi veya gün sınırı değişmiş")
    raw = record["daily"]
    daily = dict(zip(raw["time"], raw["snowfall_sum"], strict=True))
    if len(daily) != len(raw["time"]):
        raise ValueError("Aynı gün birden fazla kaydedilmiş")
    yearly = [[count_days(daily, y, m) for m in range(1, 13)] for y in YEARS]
    means = []
    for month in zip(*yearly):
        complete = [n for n in month if n is not None]
        means.append(round(sum(complete) / len(complete), 1) if complete else None)
    return {
        "name": name, "cell": [record["longitude"], record["latitude"]],
        "elevation": record["elevation"], "yearly": yearly, "means": means,
    }


if __name__ == "__main__":
    points = json.loads((DATA / "bitlis.json").read_text(encoding="utf-8"))["points"]
    url = archive_url(points)
    records = json.loads(subprocess.check_output([
        "curl", "-fsSL", "--max-time", "40", "--retry", "2", "--retry-all-errors", url,
    ]))
    results = []
    for i, (name, record) in enumerate(zip(points, records, strict=True)):
        if record.get("location_id", 0) != i:
            raise ValueError("Konum sıralaması değişmiş")
        results.append(summarize(name, record))
    result = {"source": url, "years": YEARS, "thresholdCm": THRESHOLD_CM, "districts": results}
    (DATA / "snowfall-days.json").write_text(json.dumps(result, ensure_ascii=False) + "\n", encoding="utf-8")
