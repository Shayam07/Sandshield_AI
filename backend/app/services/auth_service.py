"""Small dependency-free account helpers: PBKDF2 password hashing and signed tokens."""

import base64
import hashlib
import hmac
import os
import secrets
import time
from typing import Optional

from app.core.config import settings

TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30  # 30 days
_FALLBACK_SECRET = secrets.token_hex(32)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"pbkdf2_sha256${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt_hex, digest_hex = stored.split("$", 2)
    except ValueError:
        return False
    if scheme != "pbkdf2_sha256":
        return False
    salt = bytes.fromhex(salt_hex)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return hmac.compare_digest(digest.hex(), digest_hex)


def _secret() -> bytes:
    configured = (settings.AUTH_SECRET or "").strip()
    return (configured or _FALLBACK_SECRET).encode("utf-8")


def _sign(value: str) -> str:
    key = _secret()
    return hmac.new(key, value.encode("utf-8"), hashlib.sha256).hexdigest()


def create_token(user_id: int) -> str:
    raw = f"{user_id}:{int(time.time()) + TOKEN_TTL_SECONDS}"
    encoded = base64.urlsafe_b64encode(raw.encode("utf-8")).decode("ascii").rstrip("=")
    return f"{encoded}.{_sign(raw)}"


def decode_token(token: str) -> Optional[int]:
    try:
        encoded, signature = token.split(".", 1)
        padding = "=" * (-len(encoded) % 4)
        raw = base64.urlsafe_b64decode(encoded + padding).decode("utf-8")
    except Exception:
        return None
    if not hmac.compare_digest(_sign(raw), signature):
        return None
    user_id_str, _, expires_str = raw.partition(":")
    try:
        if int(expires_str) < time.time():
            return None
        return int(user_id_str)
    except ValueError:
        return None
