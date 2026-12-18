"""S4 gece kuralı. Saat, senaryo gününün yerel saatidir."""


def night_points(elevation_m: int, hour: int) -> int:
    return int(elevation_m >= 1800 and (hour >= 22 or hour < 6))
