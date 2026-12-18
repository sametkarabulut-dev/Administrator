"""SQLite dosyasını değiştirmeden çekirdeğin rota yanıtlarını Node kontrolüne aktar."""
import json
import subprocess
from pathlib import Path
from urllib.parse import urlencode

from backend.risk import hourly, nearest
from backend.s1 import read
from backend.store import DATA
from backend.weather import load

ROOT = Path(__file__).resolve().parents[1]


def cases():
    data = {"roads": read("yollar.json"), "history": []}
    locations = read("yerlesimler.json")
    places = locations["merkezler"] + [dict(p, hastane=False) for p in locations["koyler"]]
    weather = load(DATA / "hava.json")
    for s1, s4 in [(False, False), (True, False), (False, True), (True, True)]:
        for h in range(24):
            time = f"{h:02}:00"
            roads = hourly(data, time, s1, weather, s4=s4)
            for place in places:
                for vehicle in ("standart", "4x4"):
                    source = place["id"]
                    query = urlencode(dict(kaynak=source, arac=vehicle, saat=time,
                                           s1=str(s1).lower(), s4=str(s4).lower()))
                    yield query, nearest(places, roads, source, vehicle)


if __name__ == "__main__":
    subprocess.run(["node", "tools/check_demo.mjs"], cwd=ROOT, check=True,
                   input=json.dumps(list(cases())).encode())
