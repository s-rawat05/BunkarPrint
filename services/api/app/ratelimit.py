"""Privacy-preserving client identity for rate limiting.

We never store IP addresses. A client is ``sha256(salt | UTC date | ip)`` truncated — the salt is a
host secret and the date makes the hash rotate daily, so it cannot be joined across days.
"""

from __future__ import annotations

import hashlib
from datetime import UTC, datetime

from fastapi import Request
from slowapi import Limiter

from app.config import get_settings


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def client_hash(request: Request) -> str:
    day = datetime.now(UTC).strftime("%Y-%m-%d")
    raw = f"{get_settings().ip_hash_salt}|{day}|{client_ip(request)}".encode()
    return hashlib.sha256(raw).hexdigest()[:32]


limiter = Limiter(key_func=client_hash, storage_uri="memory://", headers_enabled=False)


def verify_limit() -> str:
    return get_settings().rate_limit_verify


def lab_limit() -> str:
    return get_settings().rate_limit_lab


def is_test_request(request: Request) -> bool:
    return request.headers.get("x-test-run", "").strip() == "1"
