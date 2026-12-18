from fastapi.testclient import TestClient

from backend.main import MapFiles, app


def test_cache_only_versioned_assets(tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets/map-abc12345.js").write_text("let x=1")
    (tmp_path / "index.html").write_text("home")
    (tmp_path / "terrain.png").write_bytes(b"tile")
    client = TestClient(MapFiles(directory=tmp_path, html=True))
    path = "/assets/map-abc12345.js"
    response = client.get(path)
    assert "immutable" in response.headers["cache-control"]
    cached = client.get(path, headers={"If-None-Match": response.headers["etag"]})
    assert cached.status_code == 304
    assert cached.headers["cache-control"] == response.headers["cache-control"]
    assert client.get("/").headers["cache-control"] == "no-cache"
    assert client.get("/terrain.png").headers["cache-control"] == "public, max-age=300"


def test_compression_preserves_network():
    client = TestClient(app)
    compressed = client.get("/api/network", headers={"Accept-Encoding": "gzip"})
    plain = client.get("/api/network", headers={"Accept-Encoding": "identity"})
    assert compressed.headers["content-encoding"] == "gzip"
    assert "content-encoding" not in plain.headers
    assert compressed.content == plain.content
    assert "immutable" not in compressed.headers.get("cache-control", "")
