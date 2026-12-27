#!/usr/bin/env python3
"""Generate an Ed25519 key pair for certificate signing.

Prints two lines to the terminal only:
  SIGNING_PRIVATE_KEY=...            -> backend host secret (never commit it)
  NEXT_PUBLIC_SIGNING_PUBLIC_KEY=... -> frontend build-time env var (public)
"""

import base64

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

key = Ed25519PrivateKey.generate()
priv = key.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw, serialization.NoEncryption())
pub = key.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
print(f"SIGNING_PRIVATE_KEY={base64.b64encode(priv).decode()}")
print(f"NEXT_PUBLIC_SIGNING_PUBLIC_KEY={base64.b64encode(pub).decode()}")
