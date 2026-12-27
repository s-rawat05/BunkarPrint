from datetime import UTC, datetime

from app.crypto.signing import (
    b64url_decode,
    build_certificate,
    canonical_json,
    generate_private_key_b64,
    load_private_key,
    public_key_raw,
    sign_certificate,
    verify_certificate,
)


def _cert():
    return build_certificate("BP-7K3Q9X", "6f1c2c1e-0000-4000-8000-000000000001", "6f1c2c1e-0000-4000-8000-000000000002",
                             "saree", datetime(2026, 12, 27, 10, 0, 5, 123456, tzinfo=UTC), "ab" * 32)


def test_canonical_json_is_sorted_and_compact():
    c = _cert()
    s = canonical_json(c).decode()
    assert s.startswith('{"cooperative_id":')
    assert " " not in s
    assert '"enrolled_at":"2026-12-27T10:00:05Z"' in s
    assert canonical_json(dict(reversed(list(c.items())))) == canonical_json(c)


def test_sign_verify_roundtrip():
    priv, _ = generate_private_key_b64()
    key = load_private_key(priv)
    sig = sign_certificate(_cert(), key)
    assert len(b64url_decode(sig)) == 64
    assert "=" not in sig
    assert verify_certificate(_cert(), sig, public_key_raw(key))


def test_tampering_is_detected():
    priv, _ = generate_private_key_b64()
    key = load_private_key(priv)
    sig = sign_certificate(_cert(), key)
    for field, value in [("piece_id", "BP-0000AA"), ("fp_sha256", "cd" * 32), ("product_type", "dupatta"), ("v", 2)]:
        bad = {**_cert(), field: value}
        assert not verify_certificate(bad, sig, public_key_raw(key)), field
    assert not verify_certificate(_cert(), sig[:-2] + "AA", public_key_raw(key))
    assert not verify_certificate(_cert(), "not-base64!!", public_key_raw(key))


def test_other_key_rejects():
    k1 = load_private_key(generate_private_key_b64()[0])
    k2 = load_private_key(generate_private_key_b64()[0])
    assert not verify_certificate(_cert(), sign_certificate(_cert(), k1), public_key_raw(k2))
