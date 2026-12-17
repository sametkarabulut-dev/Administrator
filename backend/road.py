"""Modül 2 için tek bir yolun saatlik durum kararı."""


def road_status(score: int, manual: str) -> str:
    """Hava hesabı, yetkilinin koyduğu kısıtlamayı hafifletemez."""
    if score >= 5 or manual == "kapali":
        return "kapali"
    if score >= 3 or manual == "riskli":
        return "riskli"
    return "acik"
