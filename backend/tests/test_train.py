import json
import math
from datetime import datetime, timedelta

import pytest

from models.train import DATA, ROAD, WEATHER, closure_samples, split


def test_exported_forecast_on_held_out_year():
    archive = json.loads((DATA / "snow-model.json").read_bytes())
    model, series = archive["model"], archive["series"]
    assert set(series) == set(json.loads((DATA / "bitlis.json").read_bytes())["points"])
    assert model["fields"] == WEATHER and len(model["weights"]) == 5
    losses = []
    positives = 0
    for rows in series.values():
        assert len(rows) == 1459
        for row in rows:
            z = model["intercept"] + sum(
                w * (row[i] - model["mean"][i]) / model["scale"][i]
                for i, w in enumerate(model["weights"])
            )
            outcome = int(row[5] >= 1)
            positives += outcome
            losses.append((1 / (1 + math.exp(-z)) - outcome) ** 2)
    assert positives == model["positives"]
    assert len(losses) == model["test"]
    assert sum(losses) / len(losses) == pytest.approx(model["brier"])
    assert model["brier"] < model["baselineBrier"]


def test_no_training_target_reaches_test_year():
    cutoff = datetime(2025, 1, 1)
    rows = [(cutoff + timedelta(hours=h), None, [], y)
            for h in (-12, -6, -1, 0) for y in (0, 1)]
    assert split(rows, cutoff) == (rows[:2], rows[-2:])


def test_require_verified_closures(tmp_path):
    path = tmp_path / "roads.csv"
    fields = ",".join(ROAD)
    header = f"time_tr,road_id,source,initial,{fields},snow_closed_next6h\n"
    row = "2024-12-01T12:00,A,test,riskli,2,-4,11,81,1,1700,4,1,"
    path.write_text(header + row + "0")
    assert list(closure_samples(path))[0][3] == 0
    with pytest.raises(ValueError):
        list(closure_samples(path, predict=True))
    for bad in (row, row + "2", row.replace("test", "") + "0",
                row.replace("riskli", "kapali") + "1", row + "0\n" + row + "1"):
        path.write_text(header + bad)
        with pytest.raises(ValueError):
            list(closure_samples(path))
    path.write_text(header + row)
    assert list(closure_samples(path, predict=True))[0][3] is None
