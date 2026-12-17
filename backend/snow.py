"""Öğretim amaçlı senaryo. Puanlar saha verisi ile kalibre edilmedi."""

from .access import unreachable


def forecast(road, level):
    """Kar senaryosu kayıtlı bir kısıtlamayı hafifletemez."""
    if level == 0 or road["durum"] == "kapali":
        return road["durum"], "Kayıtlı yol durumu"

    # Varsayım: yüksek geçit ve asfaltsız zemin birer ek puan getirir.
    altitude = int(road["en_yuksek_rakim_m"] >= 2000)
    surface = int(road["tip"] != "asfalt")
    score = level + altitude + surface
    if score >= 4:
        state = "kapali"
    elif score >= 3 or road["durum"] == "riskli":
        state = "riskli"
    else:
        state = "acik"
    reason = f"Kar {level} + rakım {altitude} + zemin {surface} = {score} puan"
    if score < 3 and state == "riskli":
        reason += " · Kayıtlı risk korunuyor"
    return state, reason


def analyze(data, level):
    points = {p["id"]: p for p in data["settlements"]}
    hospitals = [key for key, p in points.items() if p.get("hastane")]
    roads = []
    edges = []
    for road in data["roads"]:
        state, reason = forecast(road, level)
        roads.append({**road, "scenario": state, "explanation": reason})
        edges.append({"id": road["id"], "start": road["baslangic"], "end": road["bitis"]})

    recorded = {r["id"] for r in roads if r["durum"] == "kapali"}
    closed = {r["id"] for r in roads if r["scenario"] == "kapali"}
    before = set(unreachable(points, edges, recorded, hospitals))
    isolated = set(unreachable(points, edges, closed, hospitals))
    lost = isolated - before

    # Bir yolu tek başına açınca yeniden hastaneye ulaşan köyler.
    for road in roads:
        if road["id"] in closed:
            remaining = unreachable(points, edges, closed - {road["id"]}, hospitals)
            restored = isolated.difference(remaining)
            road["restored"] = [key for key in points if key in restored]

    return {
        **data, "roads": roads, "level": level,
        "isolated": sorted(isolated), "newly_isolated": sorted(lost),
        "population": sum(points[key]["nufus"] for key in isolated),
        "new_population": sum(points[key]["nufus"] for key in lost),
        "new_closures": len(closed - recorded),
    }
