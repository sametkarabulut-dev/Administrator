import calendar
import json
from pathlib import Path
from struct import unpack_from

import pytest

DATA = Path(__file__).resolve().parents[2] / "shared/data"
IMAGERY = DATA / "real/imagery"


def read(path):
    return json.loads((DATA / path).read_text(encoding="utf-8"))


def test_scenes_and_scl_masks():
    meta = read("real/imagery/metadata.json")
    assert meta["clear"]["date"] < meta["snow"]["date"]
    assert 0 <= meta["clear"]["snowPct"] < meta["snow"]["snowPct"]
    for key in ("clear", "snow"):
        scene = meta[key]
        assert scene["datetime"][:10] == scene["date"]
        assert 0 <= scene["cloudPct"] <= scene["unknownPct"] <= 100 - scene["snowPct"]
        jpg = (IMAGERY / f"{key}.jpg").read_bytes()
        assert jpg.startswith(b"\xff\xd8") and jpg.endswith(b"\xff\xd9")
        mask = (IMAGERY / f"{key}-scl.png").read_bytes()
        assert mask.startswith(b"\x89PNG\r\n\x1a\n") and mask[-8:-4] == b"IEND"
        assert unpack_from(">IIBB", mask, 16) == (960, 1280, 8, 0)  # Tek kanallı SCL


def test_satellite_segments_follow_city_roads():
    meta = read("real/imagery/metadata.json")
    (west, north), (east, _), (_, south), _ = meta["coordinates"]
    roads = read("real/city/streets.geojson")["features"]
    assert len(roads) == meta["roadCount"]
    covered = {i for i, r in enumerate(roads) if r["properties"].get("covered")}
    assert len(covered) == meta["coveredRoadCount"] == 11
    km = {"snow": 0, "other": 0, "unknown": 0}
    ends, snowy = {}, set()
    for segment in read("real/imagery/roads.geojson")["features"]:
        p = segment["properties"]
        i, state = p["road"], p["state"]
        road = roads[i]
        assert p["highway"] == road["properties"]["highway"] and "durum" not in p
        assert p.get("covered", False) == (i in covered)
        if i in covered:
            assert state == "unknown"
        if state == "snow":
            snowy.add(i)
        points = segment["geometry"]["coordinates"]
        assert len(points) >= 2 and p["meters"] > 0
        assert all(west <= x <= east and south <= y <= north for x, y in points)
        assert points[0] == ends.get(i, road["geometry"]["coordinates"][0])
        ends[i] = points[-1]
        km[state] += p["meters"] / 1000
    assert ends == {i: r["geometry"]["coordinates"][-1] for i, r in enumerate(roads)}
    assert len(snowy) == meta["snowRoadCount"]
    for state, length in km.items():
        assert length == pytest.approx(meta[state + "Km"], abs=0.001)
    assert sum(km.values()) == pytest.approx(meta["totalKm"], abs=0.001)


def test_monthly_snow_distinguishes_zero_from_missing():
    grid = read("real/snow-monthly.json")
    assert [m["month"] for m in grid["months"]] == list(range(1, 13))
    for month in grid["months"]:
        assert len(month["counts"]) == len(month["values"]) == grid["cols"] * grid["rows"]
        for count, value in zip(month["counts"], month["values"]):
            assert 0 <= count <= len(grid["years"])
            assert (value is None) == (count == 0)
            assert value is None or 0 <= value <= 100


def test_snowfall_days_are_monthly_means_for_real_districts():
    data = read("real/snowfall-days.json")
    assert {r["name"] for r in data["districts"]} == set(read("real/bitlis.json")["points"])
    assert data["thresholdCm"] > 0
    for district in data["districts"]:
        assert len(district["means"]) == 12
        for year, counts in zip(data["years"], district["yearly"], strict=True):
            assert len(counts) == 12
            for month, n in enumerate(counts, 1):
                assert n is None or 0 <= n <= calendar.monthrange(year, month)[1]
        for i, mean in enumerate(district["means"]):
            valid = [year[i] for year in district["yearly"] if year[i] is not None]
            assert mean == (round(sum(valid) / len(valid), 1) if valid else None)


def test_field_records_and_competition_are_separate():
    events = read("real/field-records.json")
    roads = read("competition/yollar.json")
    grid = read("real/snow-monthly.json")
    assert len({e["id"] for e in events}) == len(events) == 30
    assert sum(bool(e.get("point")) for e in events) == 23
    assert {e["id"] for e in events}.isdisjoint(r["id"] for r in roads)
    assert all("durum" in r and not {"state", "road", "covered"}.intersection(r) for r in roads)
    for e in events:
        assert "durum" not in e and e["source"].startswith("https://")
        assert e["months"] and all(1 <= month <= 12 for month in e["months"])
        if e.get("point"):
            lon, lat = e["point"]
            assert e["note"] and e["ref"]
            assert grid["west"] <= lon <= grid["west"] + grid["cols"] * grid["step"]
            assert grid["north"] - grid["rows"] * grid["step"] <= lat <= grid["north"]
