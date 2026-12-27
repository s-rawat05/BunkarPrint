"""End-to-end API tests with TestClient, in-memory SQLite and a memory storage layer."""

from __future__ import annotations

import base64
import io
import os

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from fastapi.testclient import TestClient
from PIL import Image

from app.crypto.signing import b64url_decode, canonical_json, generate_private_key_b64
from app.vision import synth
from tests.conftest import PX_PER_MM, spec

APP_URL = "https://bunkarprint.example"
ADMIN = "test-admin-key-123"
PID = "BP-7K3Q9X"
PID2 = "BP-2M8RTA"


def _url(pid: str) -> str:
    return f"{APP_URL}/v/{pid}"


@pytest.fixture(scope="module")
def client():
    from app import config, storage
    from app.crypto import signing

    env = {"DATABASE_URL": "sqlite://", "STORAGE_BACKEND": "memory", "ADMIN_BOOTSTRAP_KEY": ADMIN,
           "PUBLIC_APP_URL": APP_URL, "SIGNING_PRIVATE_KEY": generate_private_key_b64()[0],
           "CORS_ORIGINS": "http://localhost:3000", "ENVIRONMENT": "test"}
    old = {k: os.environ.get(k) for k in env}
    os.environ.update(env)
    config.get_settings.cache_clear()
    signing.get_private_key.cache_clear()
    storage.set_storage(storage.MemoryStorage())
    from app.main import create_app
    from app.ratelimit import limiter

    limiter.reset()
    with TestClient(create_app()) as c:
        yield c
    for k, v in old.items():
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v
    config.get_settings.cache_clear()
    signing.get_private_key.cache_clear()
    storage.set_storage(None)


@pytest.fixture(scope="module")
def photos(swatch):
    """Synthetic captures (not real cloth) of the piece's tag on its cloth and on other cloth."""
    other = synth.make_swatch(2, px_per_mm=PX_PER_MM)
    third = synth.make_swatch(3, px_per_mm=PX_PER_MM)

    def cap(sw, pid, s, seed):
        return synth.capture(sw, pid, _url(pid), s, seed)

    return {
        "enroll": [cap(swatch, PID, spec(tilt_x_deg=3, roll_deg=4, noise_sigma=1.5), 1),
                   cap(swatch, PID, spec(tilt_y_deg=-4, roll_deg=-6, noise_sigma=2, lighting="tube"), 2),
                   cap(swatch, PID, spec(tilt_x_deg=-2, roll_deg=9, noise_sigma=1.5, lighting="flash"), 3)],
        "genuine": cap(swatch, PID, spec(tilt_x_deg=10, tilt_y_deg=-8, roll_deg=-20, noise_sigma=3, lighting="flash"), 4),
        "clone_a": cap(other, PID, spec(tilt_x_deg=5, roll_deg=12, noise_sigma=2), 5),
        "clone_b": cap(third, PID, spec(tilt_y_deg=6, roll_deg=-15, noise_sigma=2, lighting="tube"), 6),
        "blurry": cap(swatch, PID, spec(blur_sigma=5, noise_sigma=1), 7),
        "unknown": cap(other, "BP-ZZZZZZ", spec(roll_deg=5), 8),
        "piece2_good": cap(other, PID2, spec(roll_deg=3, noise_sigma=1.5), 9),
        "piece2_bad": cap(third, PID2, spec(roll_deg=-3, noise_sigma=1.5), 10),
    }


@pytest.fixture(scope="module")
def coop(client):
    r = client.post("/api/v1/admin/cooperatives", json={"name": "Test Cooperative", "district": "Varanasi"},
                    headers={"X-Admin-Key": ADMIN})
    assert r.status_code == 201, r.text
    key = r.json()["api_key"]
    h = {"X-Coop-Key": key}
    w = client.post("/api/v1/weavers", json={"display_name": "Test Weaver", "cluster": "Madanpura", "craft": "Banarasi silk",
                                             "consent_public": True}, headers=h)
    assert w.status_code == 201, w.text
    return {"headers": h, "weaver_id": w.json()["id"]}


def _with_gps(jpeg: bytes) -> bytes:
    im = Image.open(io.BytesIO(jpeg))
    exif = Image.Exif()
    exif[0x010F] = "LeakyPhone"
    exif[0x8825] = {1: "N", 2: (25.0, 19.0, 0.0), 3: "E", 4: (83.0, 0.0, 0.0)}
    buf = io.BytesIO()
    im.save(buf, "JPEG", exif=exif, quality=92)
    return buf.getvalue()


def _new_piece(client, coop, monkeypatch, pid, title="Test saree"):
    monkeypatch.setattr("app.routers.pieces.new_piece_id", lambda: pid)
    r = client.post("/api/v1/pieces", json={"weaver_id": coop["weaver_id"], "title": title, "product_type": "saree",
                                            "days_on_loom": 14}, headers=coop["headers"])
    assert r.status_code == 201, r.text
    return r.json()


def _upload(client, coop, pid, data, name="c.jpg"):
    return client.post(f"/api/v1/pieces/{pid}/captures", files={"image": (name, data, "image/jpeg")},
                       headers=coop["headers"])


def _verify(client, data, piece_id=None, city=None, test=False):
    form = {k: v for k, v in (("piece_id", piece_id), ("city", city)) if v}
    headers = {"X-Test-Run": "1"} if test else {}
    r = client.post("/api/v1/verify", files={"image": ("p.jpg", data, "image/jpeg")}, data=form, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


# ----------------------------------------------------------------------------- tests


def test_health_and_public_key(client):
    h = client.get("/api/v1/health").json()
    assert h["status"] == "ok" and h["database"] is True and h["storage"] == "memory"
    k = client.get("/api/v1/public-key").json()
    assert k["alg"] == "Ed25519" and len(base64.b64decode(k["public_key_b64"])) == 32


def test_admin_requires_key(client):
    r = client.post("/api/v1/admin/cooperatives", json={"name": "X coop", "district": "Y"})
    assert r.status_code == 401
    r = client.post("/api/v1/admin/cooperatives", json={"name": "X coop", "district": "Y"}, headers={"X-Admin-Key": "nope"})
    assert r.status_code == 401


def test_coop_auth(client, coop):
    assert client.get("/api/v1/coop/me").status_code == 401
    assert client.get("/api/v1/coop/me", headers={"X-Coop-Key": "bpk_deadbeef_wrong"}).status_code == 401
    assert client.get("/api/v1/coop/me", headers=coop["headers"]).json()["name"] == "Test Cooperative"


def test_full_enroll_verify_and_clone_radar(client, coop, photos, monkeypatch):
    piece = _new_piece(client, coop, monkeypatch, PID)
    assert piece["status"] == "draft"
    assert client.get(f"/api/v1/pieces/{PID}").status_code == 404  # drafts are not public
    pdf = client.get(piece["tag_pdf_url"])
    assert pdf.status_code == 200 and pdf.headers["content-type"] == "application/pdf" and pdf.content[:5] == b"%PDF-"

    # blurry enrollment photo is refused with a retake reason and not stored
    bad = _upload(client, coop, PID, photos["blurry"]).json()
    assert bad["accepted"] is False and any("blurry" in r for r in bad["reasons"])

    # finalize needs three captures
    first = client.post(f"/api/v1/pieces/{PID}/captures?synthetic=true", headers=coop["headers"],
                        files={"image": ("c.jpg", _with_gps(photos["enroll"][0]), "image/jpeg")}).json()
    assert first["capture"]["synthetic"] is True
    assert first["accepted"], first
    assert first["n_keypoints"] > 500 and first["capture"]["preview_url"]
    r = client.post(f"/api/v1/pieces/{PID}/finalize", headers=coop["headers"])
    assert r.status_code == 409
    for data in photos["enroll"][1:]:
        res = client.post(f"/api/v1/pieces/{PID}/captures?synthetic=true", headers=coop["headers"],
                          files={"image": ("c.jpg", data, "image/jpeg")}).json()
        assert res["accepted"] and res["consistent"], res
    fin = client.post(f"/api/v1/pieces/{PID}/finalize", headers=coop["headers"])
    assert fin.status_code == 200, fin.text
    cert, sig = fin.json()["certificate"], fin.json()["signature"]
    assert cert["piece_id"] == PID and len(cert["fp_sha256"]) == 64 and cert["enrolled_at"].endswith("Z")

    # signature verifies with the published public key (what the browser does)
    pub = base64.b64decode(client.get("/api/v1/public-key").json()["public_key_b64"])
    Ed25519PublicKey.from_public_bytes(pub).verify(b64url_decode(sig), canonical_json(cert))

    # the stored enrollment photo carries no EXIF / GPS
    from app.storage import get_storage

    store = get_storage()
    stored = [v[0] for (b, p), v in store.objects.items() if b == "captures" and p.endswith(".jpg") and "_window" not in p]
    assert stored
    for blob in stored:
        assert b"Exif" not in blob and b"LeakyPhone" not in blob
        assert len(Image.open(io.BytesIO(blob)).getexif()) == 0

    # genuine cloth -> AUTHENTIC
    v = _verify(client, photos["genuine"], piece_id=PID, city="Varanasi")
    assert v["verdict"] == "authentic", v
    assert v["inliers"] >= v["thresholds"]["T_accept"]
    assert v["signature_valid_server"] is True and v["certificate"] == cert
    assert v["viz_url"] and v["fft_url"]
    assert v["regularity"]["experimental"] is True and v["regularity"]["label"] is None
    for stage in ("load", "tag", "features", "match", "signature"):
        assert stage in v["timings_ms"]
    assert v["piece"]["weaver"]["display_name"] == "Test Weaver"
    again = client.get(f"/api/v1/verifications/{v['verification_id']}").json()
    assert again["verdict"] == "authentic" and again["inliers"] == v["inliers"]

    # the same tag on different cloth -> MISMATCH; a repeated identical photo counts once
    m1 = _verify(client, photos["clone_a"], city="Surat")
    assert m1["verdict"] == "mismatch", m1
    assert m1["clone_radar"]["flagged"] is False
    m1b = _verify(client, photos["clone_a"], city="Surat")
    assert m1b["clone_radar"]["flagged"] is False and m1b["clone_radar"]["mismatch_count"] == 1
    m2 = _verify(client, photos["clone_b"], city="Delhi")
    assert m2["verdict"] == "mismatch"
    assert m2["clone_radar"]["flagged"] is True and m2["clone_radar"]["mismatch_count"] == 2

    pub_piece = client.get(f"/api/v1/pieces/{PID}").json()
    assert pub_piece["status"] == "flagged" and pub_piece["flagged"] is True
    assert pub_piece["synthetic_texture"] is True
    assert pub_piece["clone_alert"]["type"] == "tag_cloned"
    assert set(pub_piece["clone_alert"]["details"]["cities"]) == {"Surat", "Delhi"}

    dash = client.get("/api/v1/coop/dashboard", headers=coop["headers"]).json()
    assert dash["metrics"]["clone_alerts_open"] == 1
    assert dash["metrics"]["verifications_today"] >= 4
    assert len(dash["hourly"]) == 24 and len(dash["quarters"]) == 96
    assert sum(q["total"] for q in dash["quarters"]) == dash["metrics"]["verifications_today"]
    assert dash["recent_pieces"][0]["keypoints"] > 500
    assert dash["hero"]["piece_id"] == PID and dash["hero"]["keypoints"] > 500
    alert_id = dash["alerts"][0]["id"]
    detail = client.get(f"/api/v1/coop/pieces/{PID}", headers=coop["headers"]).json()
    assert len(detail["captures"]) == 3 and len(detail["verifications"]) >= 4

    r = client.post(f"/api/v1/alerts/{alert_id}/resolve", headers=coop["headers"])
    assert r.status_code == 200 and r.json()["resolved"] is True

    stats = client.get("/api/v1/stats").json()
    assert stats["pieces"] >= 1 and stats["clone_alerts"] >= 1 and stats["authentic"] >= 1


def test_unknown_tag_is_no_record(client, photos):
    v = _verify(client, photos["unknown"])
    assert v["verdict"] == "no_record"
    assert "forged" in v["reasons"][0]


def test_blurry_verify_is_bad_capture(client, photos):
    v = _verify(client, photos["blurry"], piece_id=PID)
    assert v["verdict"] == "bad_capture"
    assert any("blurry" in r for r in v["reasons"])


def test_wrong_file_type_is_bad_capture(client):
    r = client.post("/api/v1/verify", files={"image": ("x.jpg", b"<html>not an image</html>", "image/jpeg")})
    assert r.status_code == 200 and r.json()["verdict"] == "bad_capture"


def test_test_runs_are_flagged_and_excluded_from_stats(client, photos):
    before = client.get("/api/v1/stats").json()["verifications"]
    v = _verify(client, photos["unknown"], test=True)
    assert v["is_test"] is True
    assert client.get("/api/v1/stats").json()["verifications"] == before


def test_finalize_rejects_inconsistent_captures(client, coop, photos, monkeypatch):
    _new_piece(client, coop, monkeypatch, PID2, "Inconsistent piece")
    assert _upload(client, coop, PID2, photos["piece2_good"]).json()["accepted"]
    assert _upload(client, coop, PID2, photos["piece2_good"]).json()["accepted"]
    res = _upload(client, coop, PID2, photos["piece2_bad"]).json()
    assert res["accepted"] and res["consistent"] is False
    r = client.post(f"/api/v1/pieces/{PID2}/finalize", headers=coop["headers"])
    assert r.status_code == 409
    body = r.json()["detail"]
    assert body["retake_capture_id"] == res["capture"]["id"]
    # retake: delete the odd one out
    d = client.delete(f"/api/v1/pieces/{PID2}/captures/{body['retake_capture_id']}", headers=coop["headers"])
    assert d.status_code == 204


def test_revoked_piece_is_no_record(client, coop, photos):
    r = client.post(f"/api/v1/pieces/{PID}/status", json={"status": "revoked"}, headers=coop["headers"])
    assert r.status_code == 200 and r.json()["piece"]["status"] == "revoked"
    v = _verify(client, photos["genuine"], piece_id=PID)
    assert v["verdict"] == "no_record" and "revoked" in v["reasons"][0]
    client.post(f"/api/v1/pieces/{PID}/status", json={"status": "active"}, headers=coop["headers"])


def test_other_coop_cannot_touch_piece(client):
    r = client.post("/api/v1/admin/cooperatives", json={"name": "Other coop", "district": "Bhadohi"},
                    headers={"X-Admin-Key": ADMIN})
    h = {"X-Coop-Key": r.json()["api_key"]}
    assert client.get(f"/api/v1/coop/pieces/{PID}", headers=h).status_code == 404
    assert client.post(f"/api/v1/pieces/{PID}/status", json={"status": "revoked"}, headers=h).status_code == 404


def test_lab_compare_and_regularity(client, photos):
    r = client.post("/api/v1/lab/compare", files={"image_a": ("a.jpg", photos["enroll"][0], "image/jpeg"),
                                                  "image_b": ("b.jpg", photos["genuine"], "image/jpeg")})
    assert r.status_code == 200 and r.json()["verdict"] == "authentic" and r.json()["viz_url"]
    r = client.post("/api/v1/lab/regularity", files={"image": ("a.jpg", photos["enroll"][0], "image/jpeg")})
    body = r.json()
    assert body["ok"] and body["regularity"]["experimental"] and body["fft_url"]


def test_lab_synthetic_pair_is_labelled(client):
    r = client.post("/api/v1/lab/synthetic-pair?kind=same_design&seed=4")
    body = r.json()
    assert body["synthetic"] is True and body["label"] == "SYNTHETIC TEST TEXTURE"
    assert body["result"]["verdict"] == "mismatch"


def test_cors_allows_frontend_origin_only(client):
    ok = client.options("/api/v1/stats", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    bad = client.options("/api/v1/stats", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers


def test_verify_rate_limit(client):
    from app.ratelimit import limiter

    limiter.reset()
    codes = [client.post("/api/v1/verify", files={"image": ("x.jpg", b"nope", "image/jpeg")}).status_code
             for _ in range(21)]
    assert codes[:20] == [200] * 20 and codes[20] == 429
    limiter.reset()


def test_register_with_preprinted_tag_id(client, coop):
    body = {"id": "BP-PRE111", "weaver_id": coop["weaver_id"], "title": "Pre-printed", "product_type": "dupatta"}
    r = client.post("/api/v1/pieces", json=body, headers=coop["headers"])
    assert r.status_code == 201 and r.json()["id"] == "BP-PRE111"
    assert client.post("/api/v1/pieces", json=body, headers=coop["headers"]).status_code == 409
    bad = {**body, "id": "BP-ILLEGAL"}
    assert client.post("/api/v1/pieces", json=bad, headers=coop["headers"]).status_code == 422
