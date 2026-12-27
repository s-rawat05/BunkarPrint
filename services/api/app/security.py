"""Cooperative API keys (argon2-hashed) and the admin bootstrap key.

Key format: ``bpk_<prefix>_<secret>``. The 8-hex-char prefix is stored in clear to find the
cooperative; the whole key is verified against its argon2 hash. Raw keys are shown exactly once.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import time
import uuid

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.models import Cooperative

_ph = PasswordHasher()
_cache: dict[str, tuple[str, float]] = {}  # sha256(key) -> (coop id, expiry)
CACHE_TTL_S = 300


def new_api_key() -> tuple[str, str, str]:
    """Return (raw_key, prefix, argon2_hash)."""
    prefix = secrets.token_hex(4)
    raw = f"bpk_{prefix}_{secrets.token_urlsafe(24)}"
    return raw, prefix, _ph.hash(raw)


def _parse_prefix(raw: str) -> str | None:
    parts = raw.split("_", 2)
    if len(parts) != 3 or parts[0] != "bpk" or len(parts[1]) != 8:
        return None
    return parts[1]


def authenticate(db: Session, raw: str) -> Cooperative | None:
    digest = hashlib.sha256(raw.encode()).hexdigest()
    hit = _cache.get(digest)
    if hit and hit[1] > time.time():
        return db.get(Cooperative, uuid.UUID(hit[0]))
    prefix = _parse_prefix(raw)
    if not prefix:
        return None
    coop = db.scalar(select(Cooperative).where(Cooperative.api_key_prefix == prefix))
    if coop is None:
        _ph.hash("timing-equaliser")  # keep timing similar for unknown prefixes
        return None
    try:
        _ph.verify(coop.api_key_hash, raw)
    except (VerificationError, InvalidHashError):
        return None
    _cache[digest] = (str(coop.id), time.time() + CACHE_TTL_S)
    return coop


def require_coop(x_coop_key: str | None = Header(default=None, alias="X-Coop-Key"),
                 db: Session = Depends(get_db)) -> Cooperative:
    if not x_coop_key:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing X-Coop-Key header")
    coop = authenticate(db, x_coop_key.strip())
    if coop is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid cooperative key")
    return coop


def require_admin(x_admin_key: str | None = Header(default=None, alias="X-Admin-Key")) -> None:
    expected = get_settings().admin_bootstrap_key
    if not expected or expected.startswith("replace-me"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin bootstrap is disabled on this server")
    if not x_admin_key or not hmac.compare_digest(x_admin_key.encode(), expected.encode()):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid admin key")
