"""Çalışan Compose servislerini değiştirmeden uçtan uca karşılaştırır."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

CORE = "http://127.0.0.1:8010"
AGENT = "http://127.0.0.1:8011"


def request(url, question=None):
    body = json.dumps({"soru": question, "yerel": True}).encode() if question else None
    with urlopen(Request(url, body, {"Content-Type": "application/json"}), timeout=15) as response:
        return json.load(response)


def check(case):
    place, hour, vehicle = case
    query = urlencode({"kaynak": place["id"], "saat": hour, "arac": vehicle})
    route = request(CORE + "/api/rota?" + query)
    name = "ambulans" if vehicle == "4x4" else "standart araç"
    question = f'{place["ad"]} için saat {hour}:00, {name} ile hangi hastaneye gidilir?'
    reply = request(AGENT + "/sor", question)
    assert reply["rota"] == route["yollar"], case
    assert reply["hedef"] == route["hedef"], case
    assert reply["maliyet"] == route["maliyet"], case
    assert reply["gerekce"] and reply["cevap"] and reply["hava_verisi"], case


if __name__ == "__main__":
    for url in (CORE, AGENT):
        assert request(url + "/health")["status"] == "ok"
    try:
        request(CORE + "/internal/plan?kaynak=K06&saat=10&arac=4x4")
        raise AssertionError("Anahtarsız erişim kabul edildi")
    except HTTPError as error:
        assert error.code == 401
    data = Path(__file__).resolve().parents[1] / "shared/data/competition/yerlesimler.json"
    locations = json.loads(data.read_text(encoding="utf-8-sig"))
    places = locations["merkezler"] + locations["koyler"]
    hours = range(24) if "--all" in sys.argv else [3, 10]
    cases = [(p, h, v) for p in places for h in hours for v in ("standart", "4x4")]
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(check, cases))
    print(f"{len(cases)} sorguda ajan ve çekirdek aynı sonucu verdi.")
