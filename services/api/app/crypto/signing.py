"""Ed25519 certificates.

The certificate proves **who registered** a piece (the cooperative's signing service). The cloth
match proves **this is that piece**. Both are needed; neither alone is enough.

Certificate = canonical JSON — keys sorted, no whitespace, UTF-8::

    {"cooperative_id":"…","enrolled_at":"2026-12-27T10:00:00Z","fp_sha256":"…",
     "piece_id":"BP-7K3Q9X","product_type":"saree","v":1,"weaver_id":"…"}

The signature is base64url (no padding) over those exact bytes. The frontend rebuilds the same
bytes from the JSON and checks the signature in the browser with @noble/ed25519.
"""

from __future__ import annotations

import base64
import hashlib
import json
import logging
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from app.config import get_settings

log = logging.getLogger("bunkarprint.signing")
CERT_VERSION = 1
CERT_FIELDS = ("v", "piece_id", "weaver_id", "cooperative_id", "product_type", "enrolled_at", "fp_sha256")


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def b64url_decode(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def canonical_json(obj: dict) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def iso_utc(dt: datetime) -> str:
    return dt.astimezone(UTC).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")


def build_certificate(piece_id: str, weaver_id: str, cooperative_id: str, product_type: str,
                      enrolled_at: datetime, fp_sha256: str) -> dict:
    return {
        "v": CERT_VERSION,
        "piece_id": piece_id,
        "weaver_id": str(weaver_id),
        "cooperative_id": str(cooperative_id),
        "product_type": product_type,
        "enrolled_at": iso_utc(enrolled_at),
        "fp_sha256": fp_sha256,
    }


def generate_private_key_b64() -> tuple[str, str]:
    """Return (private_b64, public_b64) — standard base64 of the 32-byte raw keys."""
    k = Ed25519PrivateKey.generate()
    priv = k.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw, serialization.NoEncryption())
    pub = k.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return base64.b64encode(priv).decode(), base64.b64encode(pub).decode()


def load_private_key(b64: str) -> Ed25519PrivateKey:
    raw = base64.b64decode(b64.strip())
    if len(raw) != 32:
        raise ValueError("SIGNING_PRIVATE_KEY must be base64 of a 32-byte Ed25519 private key")
    return Ed25519PrivateKey.from_private_bytes(raw)


def _dev_key_file() -> Path:
    """Development key lives next to local storage (writable in the container too)."""
    return Path(get_settings().local_storage_dir).resolve().parent / "dev_signing_key"


@lru_cache
def get_private_key() -> Ed25519PrivateKey:
    s = get_settings()
    if s.signing_private_key and not s.signing_private_key.startswith("replace-me"):
        return load_private_key(s.signing_private_key)
    if s.environment == "production":
        raise RuntimeError("SIGNING_PRIVATE_KEY is required in production")
    # Development only: a persistent local key so certificates survive restarts.
    key_file = _dev_key_file()
    legacy = Path(".localdata/dev_signing_key")  # location used by earlier versions
    for candidate in (key_file, legacy):
        if candidate.is_file():
            if candidate != key_file:
                log.warning("using the existing development key at %s", candidate)
            return load_private_key(candidate.read_text())
    priv, _ = generate_private_key_b64()
    key_file.parent.mkdir(parents=True, exist_ok=True)
    key_file.write_text(priv)
    log.warning("SIGNING_PRIVATE_KEY not set: generated a development key at %s", key_file)
    return load_private_key(priv)


def public_key_raw(key: Ed25519PrivateKey | None = None) -> bytes:
    k = key or get_private_key()
    return k.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)


def public_key_info() -> dict:
    raw = public_key_raw()
    pem = get_private_key().public_key().public_bytes(serialization.Encoding.PEM,
                                                      serialization.PublicFormat.SubjectPublicKeyInfo).decode()
    return {
        "alg": "Ed25519",
        "public_key_b64": base64.b64encode(raw).decode(),
        "public_key_pem": pem,
        "key_id": hashlib.sha256(raw).hexdigest()[:16],
        "canonicalisation": "JSON, keys sorted, separators (',', ':'), UTF-8",
        "signature_encoding": "base64url, no padding",
    }


def sign_certificate(cert: dict, key: Ed25519PrivateKey | None = None) -> str:
    return b64url((key or get_private_key()).sign(canonical_json(cert)))


def verify_certificate(cert: dict, signature: str, public_raw: bytes | None = None) -> bool:
    try:
        pub = Ed25519PublicKey.from_public_bytes(public_raw or public_key_raw())
        pub.verify(b64url_decode(signature), canonical_json(cert))
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False
