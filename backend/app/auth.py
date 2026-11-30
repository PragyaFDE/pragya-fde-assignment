"""Login: password hashing, tokens, and 'who is asking?' for protected routes."""
import hashlib
import hmac
import os
import secrets
import time

import jwt
from fastapi import Header, HTTPException

from .db import query_one

JWT_SECRET = os.environ["JWT_SECRET"]
TOKEN_DAYS = 7


def hash_password(password: str) -> str:
    """scrypt is slow on purpose, so stolen hashes are hard to crack. A random salt per player."""
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    _, salt_hex, digest_hex = stored.split("$")
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1)
    return hmac.compare_digest(digest.hex(), digest_hex)  # constant-time compare


def new_field_key() -> str:
    """The player's personal API key for the curl quest."""
    return "fdk_" + secrets.token_urlsafe(18)


def make_token(player_id: int) -> str:
    """A signed token the frontend sends back on every request: 'I am player 7'."""
    payload = {"sub": str(player_id), "exp": int(time.time()) + TOKEN_DAYS * 86400}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def current_player(authorization: str | None = Header(default=None)) -> dict:
    """FastAPI dependency: reads 'Authorization: Bearer <token>' and loads the player, or replies 401."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Log in first.")
    try:
        payload = jwt.decode(authorization.removeprefix("Bearer "), JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session expired. Log in again.")
    player = query_one("SELECT * FROM players WHERE id = %s", (int(payload["sub"]),))
    if not player:
        raise HTTPException(401, "Player not found.")
    return player
