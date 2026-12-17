"""Manuel yol güncellemesinin giriş kontrolleri."""


def validate_change(body: dict) -> tuple[str, str, str]:
    status = body.get("status")
    actor = body.get("actor")
    reason = body.get("reason")
    if status not in ("acik", "riskli", "kapali"):
        raise ValueError("Durum acik, riskli veya kapali olmalı")
    if not all(isinstance(value, str) and value.strip() for value in (actor, reason)):
        raise ValueError("İşlemi yapan kişi ve gerekçe zorunlu")
    return status, actor.strip(), reason.strip()
