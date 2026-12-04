import importlib

from fastapi.testclient import TestClient

import app.main

FRONTEND = "http://localhost:5173"


def preflight(client: TestClient, origin: str):
    return client.options(
        "/profiles/me",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )


def test_allows_only_the_frontend_origin(monkeypatch):
    monkeypatch.setenv("FRONTEND_URL", FRONTEND + "/")
    client = TestClient(importlib.reload(app.main).app)

    allowed = preflight(client, FRONTEND)
    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == FRONTEND

    blocked = preflight(client, "http://evil.test")
    assert "access-control-allow-origin" not in blocked.headers


def test_sends_no_cors_headers_without_frontend_url(monkeypatch):
    monkeypatch.delenv("FRONTEND_URL", raising=False)
    client = TestClient(importlib.reload(app.main).app)

    assert "access-control-allow-origin" not in preflight(client, FRONTEND).headers
