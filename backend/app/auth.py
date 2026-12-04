import os
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)


def better_auth_url() -> str:
    url = os.environ.get("BETTER_AUTH_URL")
    if not url:
        raise RuntimeError("BETTER_AUTH_URL is not set. See README.md.")
    return url.rstrip("/")


@lru_cache
def jwks_client() -> jwt.PyJWKClient:
    # Caches the auth service's public keys and refetches on an unknown key ID.
    return jwt.PyJWKClient(f"{better_auth_url()}/api/auth/jwks")


def unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user_id(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    """Returns the Better Auth user ID from a valid bearer token, or raises 401."""
    if credentials is None:
        raise unauthorized()
    token = credentials.credentials

    try:
        key = jwks_client().get_signing_key_from_jwt(token)
    except jwt.PyJWKClientConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth service unavailable",
        ) from exc
    except jwt.PyJWTError as exc:
        raise unauthorized() from exc

    try:
        claims = jwt.decode(
            token,
            key,
            # Only the algorithm of the key the token names, never one the token picks.
            algorithms=[key.algorithm_name],
            issuer=better_auth_url(),
            audience=better_auth_url(),
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise unauthorized() from exc

    user_id = claims["sub"]
    if not isinstance(user_id, str) or not user_id:
        raise unauthorized()
    return user_id
