"""Çalışan Compose servislerini değiştirmeden uçtan uca karşılaştırır."""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

CORE = "http://127.0.0.1:8010"
AGENT = "http://127.0.0.1:8011"


def request(url, question=None, *, local=True):
    body = json.dumps({"soru": question, "yerel": local}).encode() if question else None
    with urlopen(Request(url, body, {"Content-Type": "application/json"}), timeout=15) as response:
        return json.load(response)


def check(case, question=None, *, local=True, s4=False):
    place, hour, vehicle = case
    query = urlencode({"kaynak": place["id"], "saat": hour, "arac": vehicle, "s4": s4})
    route = request(CORE + "/api/rota?" + query)
    name = "ambulans" if vehicle == "4x4" else "standart araç"
    question = question or f'{place["ad"]} için saat {hour}:00, {name} ile hangi hastaneye gidilir?'
    reply = request(AGENT + "/sor", question, local=local)
    assert (reply["kaynak"], reply["saat"], reply["arac"]) == (
        place["id"], f"{hour:02}:00", vehicle
    ), (question, reply)
    assert reply["rota"] == route["yollar"], case
    assert reply["hedef"] == route["hedef"], case
    assert reply["maliyet"] == route["maliyet"], case
    assert reply["gerekce"] and reply["cevap"] and reply["hava_verisi"], case
    costs = re.findall(r"(\d+(?:[.,]\d+)?)\s+birim maliyet", reply["cevap"])
    if route["maliyet"] is None:
        assert not costs and "ULAŞILAMAZ" in reply["cevap"], reply
    else:
        assert len(costs) == 1 and float(costs[0].replace(",", ".")) == route["maliyet"], (route, reply)
    return route, reply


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
    village = next(p for p in places if p["id"] == "K08")
    for h in (5, 6, 7):
        question = f"S4 geçerli. Sarıçiçek'ten saat {h:02}:00'de ambulans hangi hastaneye gider?"
        _, reply = check((village, h, "4x4"), question, s4=True)
        assert reply["s4"] == "true" and all("undefined" not in s for s in reply["gerekce"])
    print("S6 için üç saat S4 etkinleştirilerek doğrulandı.")
