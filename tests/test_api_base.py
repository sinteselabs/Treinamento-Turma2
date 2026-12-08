from fastapi.testclient import TestClient

from app.main import app


def test_t003_health():
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_t003_openapi_describes_health():
    with TestClient(app) as client:
        response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "get" in response.json()["paths"]["/health"]


def test_t003_unknown_route_returns_not_found():
    with TestClient(app) as client:
        response = client.get("/missing")

    assert response.status_code == 404
