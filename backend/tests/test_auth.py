import time
from typing import Annotated

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import OKPAlgorithm

from app import auth

AUTH_URL = "http://auth.test"


def make_key(kid: str) -> tuple[Ed25519PrivateKey, dict]:
    private_key = Ed25519PrivateKey.generate()
    public_jwk = OKPAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    return private_key, {**public_jwk, "kid": kid, "alg": "EdDSA"}


def make_token(private_key: Ed25519PrivateKey, kid: str, **overrides) -> str:
    claims = {
        "sub": "user-1",
        "iss": AUTH_URL,
        "aud": AUTH_URL,
        "exp": int(time.time()) + 900,
        **overrides,
    }
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, private_key, algorithm="EdDSA", headers={"kid": kid})


# A tiny app so these tests don't need a database.
probe = FastAPI()


@probe.get("/whoami")
def whoami(user_id: Annotated[str, Depends(auth.get_current_user_id)]):
    return {"user_id": user_id}


@pytest.fixture
def jwks(monkeypatch) -> dict:
    """Serves a test key set in place of the auth service's /api/auth/jwks."""
    key_set = {"keys": [], "fetches": 0}

    def fetch_data(self):
        key_set["fetches"] += 1
        return {"keys": key_set["keys"]}

    monkeypatch.setenv("BETTER_AUTH_URL", AUTH_URL + "/")
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fetch_data)
    auth.jwks_client.cache_clear()
    yield key_set
    auth.jwks_client.cache_clear()


@pytest.fixture
def signing_key(jwks) -> Ed25519PrivateKey:
    private_key, public_jwk = make_key("key-1")
    jwks["keys"].append(public_jwk)
    return private_key


def get_whoami(token: str | None):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    return TestClient(probe).get("/whoami", headers=headers)


def test_accepts_a_valid_token(signing_key):
    res = get_whoami(make_token(signing_key, "key-1"))
    assert res.status_code == 200
    assert res.json() == {"user_id": "user-1"}


def test_caches_keys_between_requests(jwks, signing_key):
    get_whoami(make_token(signing_key, "key-1"))
    get_whoami(make_token(signing_key, "key-1"))
    assert jwks["fetches"] == 1


def test_refetches_keys_after_rotation(jwks, signing_key):
    get_whoami(make_token(signing_key, "key-1"))
    new_key, new_jwk = make_key("key-2")
    jwks["keys"].append(new_jwk)

    res = get_whoami(make_token(new_key, "key-2"))
    assert res.status_code == 200
    assert jwks["fetches"] == 2


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": int(time.time()) - 60},
        {"iss": "http://evil.test"},
        {"aud": "http://evil.test"},
        {"sub": None},
        {"sub": ""},
        {"exp": None},
    ],
    ids=[
        "expired",
        "wrong-issuer",
        "wrong-audience",
        "no-subject",
        "empty-subject",
        "no-expiry",
    ],
)
def test_rejects_bad_claims(signing_key, claims):
    res = get_whoami(make_token(signing_key, "key-1", **claims))
    assert res.status_code == 401
    assert res.headers["WWW-Authenticate"] == "Bearer"


def test_rejects_a_token_signed_by_another_key(signing_key):
    other_key, _ = make_key("key-1")
    assert get_whoami(make_token(other_key, "key-1")).status_code == 401


def test_rejects_an_unknown_key_id(signing_key):
    assert get_whoami(make_token(signing_key, "key-unknown")).status_code == 401


def test_rejects_an_unsigned_token(signing_key):
    token = jwt.encode(
        {
            "sub": "user-1",
            "iss": AUTH_URL,
            "aud": AUTH_URL,
            "exp": int(time.time()) + 900,
        },
        None,
        algorithm="none",
        headers={"kid": "key-1"},
    )
    assert get_whoami(token).status_code == 401


@pytest.mark.parametrize("token", [None, "not-a-jwt"])
def test_rejects_missing_or_malformed_tokens(signing_key, token):
    assert get_whoami(token).status_code == 401


def test_rejects_non_bearer_schemes(signing_key):
    token = make_token(signing_key, "key-1")
    res = TestClient(probe).get("/whoami", headers={"Authorization": f"Basic {token}"})
    assert res.status_code == 401


def test_returns_503_when_the_auth_service_is_down(monkeypatch):
    def fail(self):
        raise jwt.PyJWKClientConnectionError("connection refused")

    monkeypatch.setenv("BETTER_AUTH_URL", AUTH_URL)
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", fail)
    auth.jwks_client.cache_clear()
    private_key, _ = make_key("key-1")

    assert get_whoami(make_token(private_key, "key-1")).status_code == 503
    auth.jwks_client.cache_clear()
