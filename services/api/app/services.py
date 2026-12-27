"""Business logic shared by the routers: enrollment, verification, lab, stats, dashboard."""

from __future__ import annotations

import hashlib
import logging
import threading
import uuid
from collections import OrderedDict
from datetime import datetime, timedelta
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

import cv2
import numpy as np
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import Thresholds, get_settings, load_thresholds
from app.crypto.signing import build_certificate, sign_certificate, verify_certificate
from app.db import utcnow
from app.models import (
    Alert,
    Cooperative,
    EnrollmentCapture,
    Piece,
    PieceStatus,
    Verdict,
    Verification,
    Weaver,
)
from app.radar import ALERT_TAG_CLONED, check_clone
from app.storage import BUCKET_CAPTURES, BUCKET_FEATURES, Storage, StorageError
from app.vision import synth
from app.vision.features import Features, fingerprint_sha256, from_npz_bytes, to_npz_bytes
from app.vision.loader import ImageError, encode_jpeg
from app.vision.match import decide, match, match_best
from app.vision.pipeline import CaptureAnalysis, Timer, analyze_capture
from app.vision.regularity import compute_regularity
from app.vision.tag import parse_piece_id
from app.vision.viz import fft_visualization, match_visualization

log = logging.getLogger("bunkarprint.services")
IST = ZoneInfo("Asia/Kolkata")
MIN_CAPTURES = 3
MAX_CAPTURES = 6
MIN_KEYPOINTS = 200

# --------------------------------------------------------------------------- helpers


class _LRU:
    def __init__(self, size: int) -> None:
        self.size, self.data, self.lock = size, OrderedDict(), threading.Lock()

    def get(self, key):
        with self.lock:
            if key in self.data:
                self.data.move_to_end(key)
                return self.data[key]
        return None

    def put(self, key, value) -> None:
        with self.lock:
            self.data[key] = value
            self.data.move_to_end(key)
            while len(self.data) > self.size:
                self.data.popitem(last=False)


_features_cache = _LRU(128)


def load_features(storage: Storage, path: str) -> Features:
    key = (storage.name, path)
    hit = _features_cache.get(key)
    if hit is None:
        hit = from_npz_bytes(storage.get(BUCKET_FEATURES, path))
        _features_cache.put(key, hit)
    return hit


def decode_image(data: bytes) -> np.ndarray:
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)


def thresholds_dict(t: Thresholds) -> dict:
    return {"T_accept": t.t_accept, "T_reject": t.t_reject, "source": t.source}


def safe_signed_url(storage: Storage, bucket: str, path: str | None) -> str | None:
    if not path:
        return None
    try:
        return storage.signed_url(bucket, path)
    except StorageError:
        return None


def match_strength(inliers: int | None, t: Thresholds) -> int | None:
    """Inliers relative to the accept threshold, capped at 100 % (not a probability)."""
    if inliers is None:
        return None
    return int(min(100, round(100 * inliers / max(t.t_accept, 1))))


# --------------------------------------------------------------------------- serialisers


def alert_out(a: Alert, piece_title: str | None = None) -> dict:
    out = {"id": a.id, "piece_id": a.piece_id, "type": a.type, "details": a.details or {},
           "resolved": a.resolved, "created_at": a.created_at}
    if piece_title is not None:
        out["piece_title"] = piece_title
    return out


def public_weaver(w: Weaver) -> dict:
    return {
        "display_name": w.display_name if w.consent_public else None,
        "cluster": w.cluster,
        "locality": w.locality if w.consent_public else None,
        "craft": w.craft,
        "years_experience": w.years_experience if w.consent_public else None,
        "is_demo": w.is_demo,
        "sample_profile": w.is_demo,
    }


def public_piece(db: Session, storage: Storage, piece: Piece) -> dict:
    weaver = piece.weaver
    coop = weaver.cooperative
    alert = db.scalar(select(Alert).where(Alert.piece_id == piece.id, Alert.type == ALERT_TAG_CLONED,
                                          Alert.resolved.is_(False)).order_by(Alert.created_at.desc()))
    n_verif = db.scalar(select(func.count(Verification.id)).where(Verification.piece_id == piece.id,
                                                                   Verification.is_test.is_(False))) or 0
    preview = piece.captures[0].canonical_path if piece.captures else None
    synthetic = bool(piece.captures) and all((c.quality or {}).get("synthetic") for c in piece.captures)
    return {
        "id": piece.id,
        "title": piece.title,
        "product_type": piece.product_type,
        "motif": piece.motif,
        "yarn": piece.yarn,
        "loom_type": piece.loom_type,
        "days_on_loom": piece.days_on_loom,
        "status": piece.status,
        "enrolled_at": piece.enrolled_at,
        "is_demo": piece.is_demo,
        "weaver": public_weaver(weaver),
        "cooperative": {"name": coop.name, "district": coop.district,
                        "gi_authorised_user_no": coop.gi_authorised_user_no, "is_demo": coop.is_demo},
        "certificate": piece.cert_json,
        "signature": piece.cert_sig,
        "flagged": piece.status == PieceStatus.flagged,
        "clone_alert": alert_out(alert) if alert else None,
        "verification_count": int(n_verif),
        "window_preview_url": safe_signed_url(storage, BUCKET_CAPTURES, preview),
        "synthetic_texture": synthetic,
    }


# --------------------------------------------------------------------------- enrollment


def get_coop_piece(db: Session, coop: Cooperative, piece_id: str) -> Piece:
    piece = db.get(Piece, piece_id.upper())
    if piece is None or piece.weaver.cooperative_id != coop.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Piece not found in your cooperative")
    return piece


def capture_out(storage: Storage, c: EnrollmentCapture) -> dict:
    return {"id": c.id, "n_keypoints": c.n_keypoints, "sharpness": round(c.sharpness, 1), "quality": c.quality,
            "synthetic": bool((c.quality or {}).get("synthetic")),
            "preview_url": safe_signed_url(storage, BUCKET_CAPTURES, c.canonical_path), "created_at": c.created_at}


def add_capture(db: Session, storage: Storage, piece: Piece, data: bytes, synthetic: bool = False) -> dict:
    if piece.status != PieceStatus.draft:
        raise HTTPException(status.HTTP_409_CONFLICT, "This piece is already finalised")
    if len(piece.captures) >= MAX_CAPTURES:
        raise HTTPException(status.HTTP_409_CONFLICT, f"At most {MAX_CAPTURES} captures; delete one to retake")
    timer = Timer()
    try:
        a = analyze_capture(data, timer=timer, require_quality=False)
    except ImageError as e:
        return {"accepted": False, "reasons": [e.message], "quality": None, "timings_ms": timer.ms}
    base = {"timings_ms": timer.ms, "quality": a.quality.to_dict() if a.quality else None,
            "markers": a.tag.marker_ids, "qr_piece_id": a.tag.piece_id}
    if not a.tag.ok:
        return {**base, "accepted": False, "reasons": [a.tag.reason]}
    if a.tag.piece_id and a.tag.piece_id != piece.id:
        return {**base, "accepted": False,
                "reasons": [f"This photo shows tag {a.tag.piece_id}, but you are registering {piece.id}."]}
    if not a.quality.passed:
        return {**base, "accepted": False, "reasons": a.quality.reasons}
    if len(a.features) < MIN_KEYPOINTS:
        return {**base, "accepted": False, "n_keypoints": len(a.features),
                "reasons": ["Too little texture detected — move closer and use the flash."]}

    cid = uuid.uuid4()
    prefix = f"pieces/{piece.id}/{cid}"
    feat_bytes = to_npz_bytes(a.features)
    with timer.stage("store"):
        storage.put(BUCKET_CAPTURES, f"{prefix}.jpg", encode_jpeg(a.image_bgr, 88), "image/jpeg")
        storage.put(BUCKET_CAPTURES, f"{prefix}_window.jpg", encode_jpeg(a.canonical_cropped, 92), "image/jpeg")
        storage.put(BUCKET_FEATURES, f"{prefix}.npz", feat_bytes, "application/octet-stream")
    sharp = next(c.value for c in a.quality.checks if c.name == "sharpness")
    cap = EnrollmentCapture(id=cid, piece_id=piece.id, image_path=f"{prefix}.jpg",
                            canonical_path=f"{prefix}_window.jpg", features_path=f"{prefix}.npz",
                            n_keypoints=len(a.features), sharpness=float(sharp),
                            quality={**a.quality.to_dict(), "synthetic": synthetic}, created_at=utcnow())
    consistency = []
    with timer.stage("consistency"):
        for other in piece.captures:
            r = match(a.features, load_features(storage, other.features_path))
            consistency.append({"capture_id": str(other.id), "inliers": r.inliers})
    db.add(cap)
    db.commit()
    db.refresh(piece)
    t = load_thresholds()
    return {**base, "accepted": True, "reasons": [], "capture": capture_out(storage, cap),
            "n_keypoints": len(a.features), "consistency": consistency,
            "consistent": all(c["inliers"] >= t.t_accept for c in consistency),
            "captures_count": len(piece.captures), "thresholds": thresholds_dict(t)}


def finalize_piece(db: Session, storage: Storage, piece: Piece) -> dict:
    if piece.status != PieceStatus.draft:
        raise HTTPException(status.HTTP_409_CONFLICT, "This piece is already finalised")
    caps = list(piece.captures)
    if len(caps) < MIN_CAPTURES:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            {"message": f"Need {MIN_CAPTURES} good captures, have {len(caps)}.", "have": len(caps)})
    t = load_thresholds()
    feats = [load_features(storage, c.features_path) for c in caps]
    pairwise, score = [], [0] * len(caps)
    for i in range(len(caps)):
        for j in range(i + 1, len(caps)):
            n = match(feats[i], feats[j]).inliers
            pairwise.append({"a": str(caps[i].id), "b": str(caps[j].id), "inliers": n})
            score[i] += n
            score[j] += n
    if any(p["inliers"] < t.t_accept for p in pairwise):
        worst = caps[int(np.argmin(score))]
        raise HTTPException(status.HTTP_409_CONFLICT, {
            "message": "These captures don't agree with each other. Retake the one marked — keep the tag "
                       "on the same spot of cloth and hold the phone flat.",
            "pairwise": pairwise, "retake_capture_id": str(worst.id), "T_accept": t.t_accept})

    blobs = [storage.get(BUCKET_FEATURES, c.features_path) for c in caps]
    fp = fingerprint_sha256(blobs)
    now = utcnow()
    weaver = piece.weaver
    cert = build_certificate(piece.id, str(weaver.id), str(weaver.cooperative_id), piece.product_type.value, now, fp)
    piece.cert_json = cert
    piece.cert_sig = sign_certificate(cert)
    piece.fp_sha256 = fp
    piece.enrolled_at = now
    piece.status = PieceStatus.active
    db.commit()
    return {"piece": public_piece(db, storage, piece), "certificate": cert, "signature": piece.cert_sig,
            "pairwise": pairwise}


# --------------------------------------------------------------------------- verification


def _qr_domain_warning(qr_text: str | None) -> str | None:
    if not qr_text or "://" not in qr_text:
        return None
    official = urlparse(get_settings().public_app_url).netloc.lower()
    host = urlparse(qr_text).netloc.lower()
    if official and host and host != official:
        return (f"Warning: this tag's QR code points to {host}, not BunkarPrint's official address "
                f"({official}). Do not trust pages it opens.")
    return None


def run_verification(db: Session, storage: Storage, data: bytes, form_piece_id: str | None, city: str | None,
                     is_test: bool, chash: str) -> Verification:
    timer = Timer()
    t = load_thresholds()
    vid = uuid.uuid4()
    image_sha = hashlib.sha256(data).hexdigest()
    reasons: list[str] = []
    details: dict = {"thresholds": thresholds_dict(t)}
    piece: Piece | None = None
    verdict: Verdict
    inliers = ratio = None
    regularity = viz_path = fft_path = None
    a: CaptureAnalysis | None = None
    pid_form = parse_piece_id(form_piece_id) if form_piece_id else None
    piece_id = pid_form

    try:
        a = analyze_capture(data, timer=timer, require_quality=False)
    except ImageError as e:
        verdict, reasons = Verdict.bad_capture, [e.message]
    else:
        pid_qr = a.tag.piece_id
        details["markers"] = a.tag.marker_ids
        if a.quality:
            details["quality"] = a.quality.to_dict()
        if a.features is not None:
            details["keypoints"] = len(a.features)
        warn = _qr_domain_warning(a.tag.qr_text)
        if pid_qr and pid_form and pid_qr != pid_form:
            verdict = Verdict.bad_capture
            reasons = [f"The tag in this photo is {pid_qr}, but you opened the page for {pid_form}. "
                       "Photograph the same tag you scanned."]
            piece_id = pid_qr
        else:
            piece_id = pid_qr or pid_form
            details["piece_id_source"] = "qr" if pid_qr else ("form" if pid_form else None)
            if piece_id is None:
                if a.tag.qr_text:
                    verdict, reasons = Verdict.no_record, ["This QR code is not a BunkarPrint tag."]
                elif not a.tag.ok:
                    verdict, reasons = Verdict.bad_capture, [a.tag.reason]
                else:
                    verdict, reasons = Verdict.bad_capture, [
                        "Couldn't read the QR code — keep the whole tag in the frame and in focus."]
            else:
                with timer.stage("lookup"):
                    piece = db.get(Piece, piece_id)
                if piece is None or piece.status == PieceStatus.draft:
                    piece = None
                    verdict, reasons = Verdict.no_record, [
                        f"No registered piece has the ID {piece_id}. The tag may be forged."]
                elif piece.status == PieceStatus.revoked:
                    verdict, reasons = Verdict.no_record, ["The cooperative has revoked this piece's certificate."]
                elif not a.tag.ok:
                    verdict, reasons = Verdict.bad_capture, [a.tag.reason]
                elif not a.quality.passed:
                    verdict, reasons = Verdict.bad_capture, a.quality.reasons
                else:
                    with timer.stage("signature"):
                        details["signature_valid_server"] = bool(
                            piece.cert_json and piece.cert_sig and verify_certificate(piece.cert_json, piece.cert_sig))
                    with timer.stage("match"):
                        refs = [load_features(storage, c.features_path) for c in piece.captures]
                        m = match_best(a.features, refs)
                    inliers, ratio = m.inliers, round(m.inlier_ratio, 4)
                    details["match"] = {**m.summary(), "references": len(refs),
                                        "best_reference": m.best_index, "strength_pct": match_strength(m.inliers, t)}
                    verdict = Verdict(decide(m.inliers, t))
                    if verdict == Verdict.mismatch:
                        reasons = ["The cloth does not match the registered fingerprint. The tag may have been "
                                   "copied onto different cloth."]
                    elif verdict == Verdict.inconclusive:
                        reasons = ["Not enough matching detail. Retake: fill the frame with the tag, use the "
                                   "flash, and hold the phone flat and still."]
                    with timer.stage("regularity"):
                        regularity = compute_regularity(a.pre)
                    with timer.stage("viz"):
                        ref = decode_image(storage.get(BUCKET_CAPTURES, piece.captures[m.best_index].canonical_path))
                        viz = match_visualization(a.canonical_cropped, ref, m.pts_a, m.pts_b, m.outliers, piece.id)
                        fft = fft_visualization(a.pre)
                    with timer.stage("store"):
                        viz_path, fft_path = f"verifications/{vid}/match.png", f"verifications/{vid}/fft.png"
                        storage.put(BUCKET_CAPTURES, viz_path, viz, "image/png")
                        storage.put(BUCKET_CAPTURES, fft_path, fft, "image/png")
        if warn:
            reasons.append(warn)
            details["qr_domain_warning"] = True

    details["timings_ms"] = timer.ms
    v = Verification(id=vid, piece_id=piece_id, verdict=verdict, inliers=inliers, inlier_ratio=ratio,
                     regularity=regularity, viz_path=viz_path, fft_path=fft_path, reasons=reasons, details=details,
                     city=(city or "").strip()[:80] or None, is_test=is_test, client_hash=chash,
                     image_sha256=image_sha, created_at=utcnow())
    db.add(v)
    db.flush()
    if piece is not None:
        radar = check_clone(db, piece, v)
        if radar:
            v.details = {**details, "clone_radar": radar}
    db.commit()
    log.info("verification", extra={"verdict": verdict.value, "piece_id": piece_id, "inliers": inliers,
                                    "is_test": is_test, "timings_ms": timer.ms})
    return v


def verification_response(db: Session, storage: Storage, v: Verification) -> dict:
    d = v.details or {}
    piece = db.get(Piece, v.piece_id) if v.piece_id else None
    if piece is not None and piece.status == PieceStatus.draft:
        piece = None
    pub = public_piece(db, storage, piece) if piece else None
    timings = d.get("timings_ms", {})
    return {
        "verification_id": v.id,
        "verdict": v.verdict.value,
        "reasons": v.reasons or [],
        "inliers": v.inliers,
        "inlier_ratio": v.inlier_ratio,
        "thresholds": d.get("thresholds") or thresholds_dict(load_thresholds()),
        "piece_id": v.piece_id,
        "piece_id_source": d.get("piece_id_source"),
        "piece": pub,
        "certificate": pub["certificate"] if pub else None,
        "signature": pub["signature"] if pub else None,
        "signature_valid_server": d.get("signature_valid_server"),
        "regularity": v.regularity,
        "viz_url": safe_signed_url(storage, BUCKET_CAPTURES, v.viz_path),
        "fft_url": safe_signed_url(storage, BUCKET_CAPTURES, v.fft_path),
        "match": d.get("match"),
        "quality": d.get("quality"),
        "keypoints": d.get("keypoints"),
        "clone_radar": d.get("clone_radar"),
        "timings_ms": {**timings, "total": round(sum(timings.values()), 1)},
        "is_test": v.is_test,
        "created_at": v.created_at,
    }


# --------------------------------------------------------------------------- lab


def _lab_put(storage: Storage, lab_id: str, name: str, data: bytes, ctype: str) -> str:
    path = f"lab/{lab_id}/{name}"
    storage.put(BUCKET_CAPTURES, path, data, ctype)
    return storage.signed_url(BUCKET_CAPTURES, path)


def lab_compare(storage: Storage, data_a: bytes, data_b: bytes) -> dict:
    timer = Timer()
    t = load_thresholds()
    out: dict = {"thresholds": thresholds_dict(t)}
    analyses = []
    for name, data in (("a", data_a), ("b", data_b)):
        try:
            x = analyze_capture(data, require_quality=False)
        except ImageError as e:
            return {**out, "verdict": "bad_capture", "reasons": [f"Image {name.upper()}: {e.message}"]}
        analyses.append(x)
        out[f"quality_{name}"] = x.quality.to_dict() if x.quality else None
        out[f"piece_id_{name}"] = x.tag.piece_id
        if not x.tag.ok:
            return {**out, "verdict": "bad_capture", "reasons": [f"Image {name.upper()}: {x.tag.reason}"]}
    a, b = analyses
    warnings = [f"Image {n.upper()}: {r}" for n, x in zip("ab", analyses, strict=True) for r in x.quality.reasons]
    with timer.stage("match"):
        m = match(a.features, b.features)
    lab_id = uuid.uuid4().hex
    with timer.stage("viz"):
        viz_url = _lab_put(storage, lab_id, "match.png",
                           match_visualization(a.canonical_cropped, b.canonical_cropped, m.pts_a, m.pts_b, m.outliers,
                                               labels=("photo A", "photo B")), "image/png")
    return {**out, "verdict": decide(m.inliers, t), "reasons": warnings, "inliers": m.inliers,
            "inlier_ratio": round(m.inlier_ratio, 4), "match": m.summary(), "strength_pct": match_strength(m.inliers, t),
            "viz_url": viz_url, "timings_ms": {"a": a.timings_ms, "b": b.timings_ms, **timer.ms}}


def lab_regularity(storage: Storage, data: bytes) -> dict:
    try:
        a = analyze_capture(data, require_quality=False)
    except ImageError as e:
        return {"ok": False, "reasons": [e.message]}
    if not a.tag.ok:
        return {"ok": False, "reasons": [a.tag.reason]}
    reg = compute_regularity(a.pre)
    url = _lab_put(storage, uuid.uuid4().hex, "fft.png", fft_visualization(a.pre), "image/png")
    return {"ok": True, "regularity": reg, "fft_url": url, "quality": a.quality.to_dict(), "timings_ms": a.timings_ms}


LAB_PX_PER_MM = 28.0
LAB_OUT = (1800, 2400)


def lab_synthetic_pair(storage: Storage, kind: str, seed: int) -> dict:
    """Generate two synthetic captures (NOT real cloth) and compare them."""
    rng = np.random.default_rng(seed)
    pid = "BP-SYNTH0"
    url = f"{get_settings().public_app_url.rstrip('/')}/v/{pid}"
    sw = synth.make_swatch(seed, px_per_mm=LAB_PX_PER_MM)
    if kind == "genuine":
        other = sw
    elif kind == "same_design":
        other = synth.same_design_impostor(sw, seed + 10_007)
    else:
        other = synth.make_swatch(seed + 1, px_per_mm=LAB_PX_PER_MM)

    def spec() -> synth.CaptureSpec:
        s = synth.random_capture_spec(rng, out_size=LAB_OUT, strength=0.8)
        return synth.CaptureSpec(**{**s.__dict__, "scale": max(s.scale, 1.0)})

    img_a = synth.capture(sw, pid, url, spec(), seed)
    img_b = synth.capture(other, pid, url, spec(), seed + 1)
    result = lab_compare(storage, img_a, img_b)
    lab_id = uuid.uuid4().hex
    return {
        "kind": kind, "synthetic": True, "label": synth.SYNTHETIC_LABEL, "seed": seed,
        "image_a_url": _lab_put(storage, lab_id, "synthetic_a.jpg", img_a, "image/jpeg"),
        "image_b_url": _lab_put(storage, lab_id, "synthetic_b.jpg", img_b, "image/jpeg"),
        "expected": "authentic" if kind == "genuine" else "mismatch",
        "result": result,
    }


# --------------------------------------------------------------------------- stats & dashboard


def stats(db: Session) -> dict:
    live = (PieceStatus.active, PieceStatus.flagged)
    real_piece = Piece.is_test.is_(False)
    pieces = db.scalar(select(func.count()).select_from(Piece).where(Piece.status.in_(live), real_piece)) or 0
    sample = db.scalar(select(func.count()).select_from(Piece).where(Piece.status.in_(live), real_piece,
                                                                    Piece.is_demo.is_(True))) or 0
    counts = dict(db.execute(select(Verification.verdict, func.count()).where(Verification.is_test.is_(False))
                             .group_by(Verification.verdict)).all())
    sample_verifs = db.scalar(select(func.count(Verification.id)).join(Piece, Piece.id == Verification.piece_id)
                              .where(Verification.is_test.is_(False), Piece.is_demo.is_(True))) or 0
    auth = counts.get(Verdict.authentic, 0)
    mism = counts.get(Verdict.mismatch, 0)
    inc = counts.get(Verdict.inconclusive, 0)
    denom = auth + mism + inc
    clone = db.scalar(select(func.count(Alert.id)).join(Piece, Piece.id == Alert.piece_id)
                      .where(Alert.type == ALERT_TAG_CLONED, real_piece)) or 0
    flagged = db.scalar(select(func.count()).select_from(Piece).where(Piece.status == PieceStatus.flagged, real_piece)) or 0
    return {
        "pieces": pieces, "pieces_sample": sample,
        "cooperatives": db.scalar(select(func.count(Cooperative.id))) or 0,
        "weavers": db.scalar(select(func.count(Weaver.id))) or 0,
        "verifications": sum(counts.values()), "verifications_sample": sample_verifs, "authentic": auth,
        "authentic_rate": round(auth / denom, 4) if denom else None,
        "mismatches": mism, "clone_alerts": clone, "flagged_pieces": flagged, "updated_at": utcnow(),
    }


def _coop_piece_ids(db: Session, coop: Cooperative) -> list[str]:
    return list(db.scalars(select(Piece.id).join(Weaver).where(Weaver.cooperative_id == coop.id)))


def piece_summary(db: Session, p: Piece, t: Thresholds) -> dict:
    n = db.scalar(select(func.count(Verification.id)).where(Verification.piece_id == p.id,
                                                             Verification.is_test.is_(False))) or 0
    last = db.scalar(select(Verification).where(Verification.piece_id == p.id, Verification.inliers.is_not(None))
                     .order_by(Verification.created_at.desc()).limit(1))
    return {
        "id": p.id, "title": p.title, "status": p.status, "product_type": p.product_type, "is_demo": p.is_demo,
        "weaver_name": p.weaver.display_name, "weaver_cluster": p.weaver.cluster, "sample_profile": p.weaver.is_demo,
        "verifications": int(n), "captures": len(p.captures), "days_on_loom": p.days_on_loom,
        "keypoints": int(round(sum(c.n_keypoints for c in p.captures) / len(p.captures))) if p.captures else None,
        "last_verdict": last.verdict.value if last else None,
        "last_inliers": last.inliers if last else None,
        "last_strength_pct": match_strength(last.inliers, t) if last else None,
        "last_verified_at": last.created_at if last else None,
        "enrolled_at": p.enrolled_at, "created_at": p.created_at,
    }


def dashboard(db: Session, storage: Storage, coop: Cooperative) -> dict:
    t = load_thresholds()
    ids = _coop_piece_ids(db, coop)
    now_ist = datetime.now(IST)
    day_start = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
    since_30d = now_ist - timedelta(days=30)
    hourly = [{"hour": h, "total": 0, "authentic": 0, "mismatch": 0, "other": 0} for h in range(24)]
    quarters = [{"slot": q, "total": 0, "authentic": 0, "mismatch": 0, "other": 0} for q in range(96)]
    todays = db.execute(select(Verification.verdict, Verification.created_at)
                        .where(Verification.piece_id.in_(ids), Verification.is_test.is_(False),
                               Verification.created_at >= day_start)).all() if ids else []
    for verdict, created in todays:
        local = created.astimezone(IST)
        key = verdict.value if verdict.value in ("authentic", "mismatch") else "other"
        for slot in (hourly[local.hour], quarters[local.hour * 4 + local.minute // 15]):
            slot["total"] += 1
            slot[key] += 1
    month = dict(db.execute(select(Verification.verdict, func.count())
                            .where(Verification.piece_id.in_(ids), Verification.is_test.is_(False),
                                   Verification.created_at >= since_30d).group_by(Verification.verdict)).all()) if ids else {}
    a, mm, inc = (month.get(Verdict.authentic, 0), month.get(Verdict.mismatch, 0), month.get(Verdict.inconclusive, 0))
    pieces = list(db.scalars(select(Piece).where(Piece.id.in_(ids)).order_by(Piece.created_at.desc()))) if ids else []
    live = [p for p in pieces if p.status in (PieceStatus.active, PieceStatus.flagged)]
    alerts = list(db.scalars(select(Alert).where(Alert.piece_id.in_(ids)).order_by(Alert.created_at.desc()).limit(20))) if ids else []
    titles = {p.id: p.title for p in pieces}
    open_alerts = [al for al in alerts if not al.resolved]
    week_ago = utcnow() - timedelta(days=7)

    hero = None
    hero_piece = next((p for p in pieces if p.status != PieceStatus.draft and p.captures), None)
    if hero_piece:
        caps = hero_piece.captures
        hero = {
            "piece_id": hero_piece.id, "title": hero_piece.title, "status": hero_piece.status,
            "keypoints": int(round(sum(c.n_keypoints for c in caps) / len(caps))),
            "days_on_loom": hero_piece.days_on_loom, "weaver_name": hero_piece.weaver.display_name,
            "weaver_cluster": hero_piece.weaver.cluster, "sample_profile": hero_piece.weaver.is_demo,
            "is_demo": hero_piece.is_demo, "product_type": hero_piece.product_type,
            "window_preview_url": safe_signed_url(storage, BUCKET_CAPTURES, caps[0].canonical_path),
        }
    return {
        "cooperative": {"id": coop.id, "name": coop.name, "district": coop.district,
                        "gi_authorised_user_no": coop.gi_authorised_user_no, "is_demo": coop.is_demo},
        "metrics": {
            "pieces_registered": len(live),
            "pieces_draft": sum(1 for p in pieces if p.status == PieceStatus.draft),
            "verifications_today": sum(s["total"] for s in hourly),
            "authentic_rate_30d": round(a / (a + mm + inc), 4) if (a + mm + inc) else None,
            "verifications_30d": int(sum(month.values())) if month else 0,
            "clone_alerts_open": len(open_alerts),
            "clone_alerts_week": sum(1 for al in alerts if al.created_at >= week_ago),
        },
        "thresholds": thresholds_dict(t),
        "hourly": hourly,
        "quarters": quarters,
        "now_hour": now_ist.hour,
        "now_minute": now_ist.minute,
        "timezone": "Asia/Kolkata",
        "recent_pieces": [piece_summary(db, p, t) for p in pieces[:12]],
        "alerts": [alert_out(al, titles.get(al.piece_id)) for al in alerts],
        "hero": hero,
    }


def coop_piece_detail(db: Session, storage: Storage, piece: Piece) -> dict:
    t = load_thresholds()
    verifs = list(db.scalars(select(Verification).where(Verification.piece_id == piece.id)
                             .order_by(Verification.created_at.desc()).limit(100)))
    alerts = list(db.scalars(select(Alert).where(Alert.piece_id == piece.id).order_by(Alert.created_at.desc())))
    return {
        "piece": public_piece(db, storage, piece),
        "summary": piece_summary(db, piece, t),
        "weaver": {"id": piece.weaver.id, "display_name": piece.weaver.display_name, "is_demo": piece.weaver.is_demo},
        "captures": [capture_out(storage, c) for c in piece.captures],
        "tag_pdf_path": f"/api/v1/tags/{piece.id}.pdf",
        "verifications": [{"id": v.id, "verdict": v.verdict.value, "inliers": v.inliers, "city": v.city,
                           "is_test": v.is_test, "created_at": v.created_at,
                           "strength_pct": match_strength(v.inliers, t)} for v in verifs],
        "alerts": [alert_out(a) for a in alerts],
        "thresholds": thresholds_dict(t),
    }
