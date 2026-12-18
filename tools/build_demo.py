"""Statik demoyu yalnızca yarışma dosyalarından, boş bir geçici depoda üretir."""
import json
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "frontend/dist-jury"


def export_scenario():
    from backend.risk import risk
    from backend.snow import forecast
    from backend.store import DATA, snapshot
    from backend.weather import load

    weather = load(DATA / "hava.json")
    data = snapshot()
    roads = data["roads"]

    def score(road, hour, s4):
        # Manuel durum ziyaretçinin tarayıcısında değişebilir.
        row = weather[road["hava_bolgesi"], f"{hour:02}:00"]
        result = risk({**road, "durum": "acik"}, row, s4=s4)
        return {key: result[key] for key in ("hava", "puanlar", "skor", "durum")}

    forecasts = {
        r["id"]: {state: [forecast({**r, "durum": state}, level) for level in range(4)]
                  for state in ("acik", "riskli", "kapali")}
        for r in roads
    }
    hourly = [{r["id"]: [score(r, h, s4) for h in range(24)] for r in roads}
              for s4 in (False, True)]
    return dict(settlements=data["settlements"], roads=roads, forecasts=forecasts, hourly=hourly)


def build():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit("Node.js ve npm gerekli.")
    subprocess.run([npm, "run", "build",
                    "--", "--mode", "jury", "--outDir", OUTPUT.name], cwd=ROOT / "frontend", check=True)
    city = ROOT / "shared/data/real/city"
    shutil.copytree(city / "terrain", OUTPUT / "city/terrain", dirs_exist_ok=True)
    for name in ("buildings.geojson", "CDLA-Permissive-2.0.txt"):
        shutil.copyfile(city / name, OUTPUT / "city" / name)
    with TemporaryDirectory() as folder:
        os.environ["DATA_DIR"] = folder
        os.environ.pop("WEATHER_FILE", None)
        scenario = export_scenario()
        (OUTPUT / "scenario.json").write_text(
            json.dumps(scenario, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


if __name__ == "__main__":
    build()
