"""Clerk session JWT check. Demo mode (no CLERK_JWKS_URL): everyone is "demo-user"."""

import os
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

DEMO_USER = "demo-user"
bearer = HTTPBearer(auto_error=False)


def cors_origins() -> list[str]:
    existing = os.getenv("CORS_ORIGINS", "http://localhost:3000")
    additional = os.getenv("CORS_ADDITIONAL_ORIGINS", "")
    return [o.strip() for o in f"{existing},{additional}".split(",") if o.strip()]


@lru_cache
def jwks_client(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, cache_keys=True)


def verify(token: str) -> str:
    """Return the Clerk user id (sub) of a valid session token, else raise HTTP 401."""
    issuer = os.getenv("CLERK_ISSUER")
    if not issuer:
        raise HTTPException(500, "CLERK_ISSUER must be set when CLERK_JWKS_URL is set")
    try:
        key = (
            jwks_client(os.environ["CLERK_JWKS_URL"])
            .get_signing_key_from_jwt(token)
            .key
        )
        claims = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            issuer=issuer,
            options={"require": ["exp", "nbf", "iss", "sub"]},
        )
    except jwt.PyJWTError as e:
        raise HTTPException(401, f"Invalid session token: {e}") from e
    azp = claims.get("azp")
    if (
        azp and azp not in cors_origins()
    ):  # Clerk: azp is the origin that minted the token
        raise HTTPException(401, "Invalid session token: azp not allowed")
    return claims["sub"]


def current_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    response: Response,
) -> str:
    response.headers["Cache-Control"] = "private, no-store"
    if not os.getenv("CLERK_JWKS_URL"):
        if "VERCEL" in os.environ:  # fail closed: never share one demo account online
            raise HTTPException(
                500,
                "Add CLERK_JWKS_URL and CLERK_ISSUER in Vercel → Project → Settings → "
                "Environment Variables (values in docs/TEAM_TASKS.md, Task 2).",
            )
        if creds is not None:
            raise HTTPException(503, "Account storage is unavailable in demo mode")
        return DEMO_USER
    if creds is None:
        raise HTTPException(401, "Missing bearer token")
    return verify(creds.credentials)
