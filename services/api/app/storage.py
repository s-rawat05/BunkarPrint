"""Object storage behind one small interface.

* ``supabase`` — production: two **private** Supabase Storage buckets (``captures``, ``features``);
  files are only ever served through short-lived signed URLs.
* ``local`` — development: files on disk, served by ``/api/v1/files/...`` with an HMAC-signed,
  expiring query string (same contract as the Supabase signed URLs).
* ``memory`` — tests.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import threading
import time
from functools import lru_cache
from pathlib import Path
from typing import Protocol
from urllib.parse import quote

from app.config import Settings, get_settings

log = logging.getLogger("bunkarprint.storage")

BUCKET_CAPTURES = "captures"
BUCKET_FEATURES = "features"
BUCKETS = (BUCKET_CAPTURES, BUCKET_FEATURES)


class StorageError(RuntimeError):
    pass


class Storage(Protocol):
    name: str

    def put(self, bucket: str, path: str, data: bytes, content_type: str) -> None: ...

    def get(self, bucket: str, path: str) -> bytes: ...

    def delete(self, bucket: str, path: str) -> None: ...

    def signed_url(self, bucket: str, path: str, ttl_s: int | None = None) -> str: ...


def _safe_path(path: str) -> str:
    parts = [p for p in path.split("/") if p not in ("", ".", "..")]
    if not parts:
        raise StorageError("empty path")
    return "/".join(parts)


class MemoryStorage:
    name = "memory"

    def __init__(self, base_url: str = "http://testserver") -> None:
        self.objects: dict[tuple[str, str], tuple[bytes, str]] = {}
        self.base_url = base_url
        self._lock = threading.Lock()

    def put(self, bucket, path, data, content_type):
        with self._lock:
            self.objects[(bucket, _safe_path(path))] = (data, content_type)

    def get(self, bucket, path):
        try:
            return self.objects[(bucket, _safe_path(path))][0]
        except KeyError as e:
            raise StorageError(f"not found: {bucket}/{path}") from e

    def delete(self, bucket, path):
        self.objects.pop((bucket, _safe_path(path)), None)

    def signed_url(self, bucket, path, ttl_s=None):
        return f"{self.base_url}/memory/{bucket}/{quote(_safe_path(path))}"


class LocalStorage:
    name = "local"

    def __init__(self, root: str | Path, public_api_url: str, secret: str, default_ttl: int = 3600) -> None:
        self.root = Path(root)
        self.public_api_url = public_api_url.rstrip("/")
        self.secret = secret.encode()
        self.default_ttl = default_ttl
        for b in BUCKETS:
            (self.root / b).mkdir(parents=True, exist_ok=True)

    def _file(self, bucket: str, path: str) -> Path:
        if bucket not in BUCKETS:
            raise StorageError(f"unknown bucket {bucket}")
        return self.root / bucket / _safe_path(path)

    def put(self, bucket, path, data, content_type):
        f = self._file(bucket, path)
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(data)

    def get(self, bucket, path):
        f = self._file(bucket, path)
        if not f.is_file():
            raise StorageError(f"not found: {bucket}/{path}")
        return f.read_bytes()

    def delete(self, bucket, path):
        self._file(bucket, path).unlink(missing_ok=True)

    def sign(self, bucket: str, path: str, exp: int) -> str:
        msg = f"{bucket}/{_safe_path(path)}:{exp}".encode()
        return hmac.new(self.secret, msg, hashlib.sha256).hexdigest()[:32]

    def verify(self, bucket: str, path: str, exp: int, sig: str) -> bool:
        return exp >= int(time.time()) and hmac.compare_digest(self.sign(bucket, path, exp), sig)

    def signed_url(self, bucket, path, ttl_s=None):
        exp = int(time.time()) + (ttl_s or self.default_ttl)
        p = _safe_path(path)
        return f"{self.public_api_url}/api/v1/files/{bucket}/{quote(p)}?exp={exp}&sig={self.sign(bucket, p, exp)}"


class SupabaseStorage:
    name = "supabase"

    def __init__(self, url: str, service_role_key: str, default_ttl: int = 3600) -> None:
        from supabase import create_client

        if not url or not service_role_key:
            raise StorageError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for supabase storage")
        self.client = create_client(url, service_role_key)
        self.default_ttl = default_ttl
        self._ensure_buckets()

    def _ensure_buckets(self) -> None:
        try:
            existing = {b.id for b in self.client.storage.list_buckets()}
        except Exception as e:  # pragma: no cover - network
            log.warning("could not list buckets: %s", e)
            return
        for b in BUCKETS:
            if b not in existing:
                try:
                    self.client.storage.create_bucket(b, options={"public": False})
                    log.info("created private bucket %s", b)
                except Exception as e:  # pragma: no cover - network
                    log.warning("could not create bucket %s: %s", b, e)

    def put(self, bucket, path, data, content_type):
        self.client.storage.from_(bucket).upload(_safe_path(path), data, {"content-type": content_type, "upsert": "true"})

    def get(self, bucket, path):
        try:
            return self.client.storage.from_(bucket).download(_safe_path(path))
        except Exception as e:  # pragma: no cover - network
            raise StorageError(str(e)) from e

    def delete(self, bucket, path):
        self.client.storage.from_(bucket).remove([_safe_path(path)])

    def signed_url(self, bucket, path, ttl_s=None):
        res = self.client.storage.from_(bucket).create_signed_url(_safe_path(path), ttl_s or self.default_ttl)
        url = res.get("signedURL") or res.get("signedUrl")
        if not url:  # pragma: no cover - network
            raise StorageError("could not sign URL")
        return url


_override: Storage | None = None


def set_storage(storage: Storage | None) -> None:
    """Swap the storage backend (tests)."""
    global _override
    _override = storage
    _build.cache_clear()


@lru_cache
def _build() -> Storage:
    s: Settings = get_settings()
    if s.storage_backend == "supabase":
        return SupabaseStorage(s.supabase_url, s.supabase_service_role_key, s.signed_url_ttl_s)
    if s.storage_backend == "memory":
        return MemoryStorage(s.public_api_url)
    return LocalStorage(s.local_storage_dir, s.public_api_url, s.ip_hash_salt + ":files", s.signed_url_ttl_s)


def get_storage() -> Storage:
    return _override if _override is not None else _build()
