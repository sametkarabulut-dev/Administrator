"""Altı saatlik kar yağışı ve doğrulanmış yol kapanışı için ayrı deneyler."""
import argparse
import csv
import json
import math
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "shared/data/real"
SOURCE = "https://archive-api.open-meteo.com/v1/archive?latitude=38.393799,38.490898,38.757622,38.80545,38.223343,38.409153,38.575562&longitude=42.12318,42.294861,42.50312,42.747429,42.420372,41.922329,42.022488&hourly=snowfall,temperature_2m,wind_speed_10m,relative_humidity_2m,pressure_msl&start_date=2023-01-01&end_date=2025-12-31&models=era5&timezone=Europe/Istanbul&cell_selection=land"
WEATHER = ["snow6_cm", "temperature_c", "wind_kmh", "humidity_pct", "pressure_change6_hpa"]
ROAD = WEATHER + ["altitude_m", "grade_pct", "unpaved"]
HORIZON = timedelta(hours=6)


def weather_samples(path):
    series = json.loads(path.read_bytes())
    districts = list(json.loads((DATA / "bitlis.json").read_bytes())["points"])
    if len(series) != len(districts):
        raise ValueError("Yedi ilçe gerekli")
    for i, station in enumerate(series):
        hourly = station["hourly"]
        times = [datetime.fromisoformat(t) for t in hourly["time"]]
        if (station.get("location_id", 0) != i or station["utc_offset_seconds"] != 10800
                or station["hourly_units"]["snowfall"] != "cm"
                or station["hourly_units"]["wind_speed_10m"] != "km/h"
                or len(times) != 26304 or times[0] != datetime(2023, 1, 1)
                or any(b - a != timedelta(hours=1) for a, b in zip(times, times[1:]))):
            raise ValueError("Kaynağın sırası, birimleri veya saatleri değişti")
        snow = hourly["snowfall"]
        pressure = hourly["pressure_msl"]
        for j in range(6, len(times) - 6, 6):
            # Saatlik yağış geride kalan saati kapsar. Hedef j+1 ile başlar.
            x = [round(sum(snow[j-5:j+1]), 3), hourly["temperature_2m"][j],
                 hourly["wind_speed_10m"][j], hourly["relative_humidity_2m"][j],
                 round(pressure[j] - pressure[j-6], 2)]
            future = round(sum(snow[j+1:j+7]), 3)
            yield times[j], districts[i], x, int(future >= 1), future


def closure_samples(path, *, predict=False):
    """Yalnız başlangıçta geçilebilir yollar. Bilinmeyen sonuç negatif sayılmaz."""
    seen = set()
    with path.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            time = datetime.strptime(row["time_tr"], "%Y-%m-%dT%H:%M")
            road = row["road_id"].strip()
            if not road or (road, time) in seen or not row["source"].strip():
                raise ValueError("Yol ve kaynak zorunlu, yol-saat çifti tekil olmalı")
            seen.add((road, time))
            if row["initial"] not in ("acik", "riskli"):
                raise ValueError("Başlangıçta geçilebilir yol gerekli")
            y = row.get("snow_closed_next6h", "").strip()
            if predict and y:
                raise ValueError("Tahmin girdisinde sonuç bulunamaz")
            if not predict and y not in ("0", "1"):
                raise ValueError("Doğrulanmış 0 veya 1 gerekli")
            x = [float(row[key]) for key in ROAD]
            if (not all(map(math.isfinite, x)) or x[0] < 0 or x[2] < 0 or not 0 <= x[3] <= 100
                    or x[6] < 0 or x[7] not in (0, 1)):
                raise ValueError("Geçersiz yol veya hava ölçümü")
            yield time, road, x, None if predict else int(y), None


def split(rows, cutoff):
    # Sınırı aşan hedef pencerelerini eğitimden çıkar.
    train = [r for r in rows if r[0] + HORIZON < cutoff]
    test = [r for r in rows if r[0] >= cutoff]
    for part in (train, test):
        if {r[3] for r in part} != {0, 1}:
            raise ValueError("Eğitim ve test dönemlerinin her birinde iki sınıf da gerekli")
    return train, test


def fit(rows, cutoff, fields):
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import average_precision_score, brier_score_loss
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    train, test = split(rows, cutoff)
    y = [r[3] for r in train]
    truth = [r[3] for r in test]
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    model.fit([r[2] for r in train], y)
    scores = model.predict_proba([r[2] for r in test])[:, 1]
    scaler, classifier = model.steps[0][1], model.steps[1][1]
    report = {
        "fields": fields, "cutoff": cutoff.isoformat(), "train": len(train), "test": len(test),
        "positives": sum(truth), "averagePrecision": float(average_precision_score(truth, scores)),
        "brier": float(brier_score_loss(truth, scores)),
        "baselineBrier": float(brier_score_loss(truth, [sum(y) / len(y)] * len(test))),
        "mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist(),
        "weights": classifier.coef_[0].tolist(), "intercept": float(classifier.intercept_[0]),
    }
    return model, report, test


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kind", choices=["snow", "closure"])
    parser.add_argument("input", type=Path)
    parser.add_argument("--cutoff", default="2025-01-01")
    parser.add_argument("--predict", type=Path)
    args = parser.parse_args()
    if args.kind == "snow":
        if args.predict or args.cutoff != "2025-01-01":
            parser.error("Kar arşivi yalnız 2025 test dönemini kullanır")
        _, report, test = fit(list(weather_samples(args.input)), datetime(2025, 1, 1), WEATHER)
        series = {}
        for time, name, x, _, future in test:
            series.setdefault(name, []).append(x + [future])
        result = {"source": SOURCE, "model": report, "series": series}
        (DATA / "snow-model.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    else:
        model, report, test = fit(list(closure_samples(args.input)), datetime.fromisoformat(args.cutoff), ROAD)
        if args.predict:
            current = list(closure_samples(args.predict, predict=True))
            if not current or min(r[0] for r in current) <= max(r[0] for r in test) + HORIZON:
                parser.error("Tahmin zamanı test pencerelerinin sonrasına ait olmalı")
            scores = model.predict_proba([r[2] for r in current])[:, 1]
            report["experimentalScores"] = sorted(
                [{"time": row[0].isoformat(), "road": row[1], "score": float(score)}
                 for row, score in zip(current, scores)], key=lambda item: -item["score"])
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
