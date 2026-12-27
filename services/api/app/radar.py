"""Clone Radar.

A QR-only system accepts a copied tag forever. Here every verification is logged, and a copied
tag gives itself away: when one piece ID collects **two or more MISMATCH verdicts from different
submissions** (distinct photo hashes), we raise a ``tag_cloned`` alert and flag the piece. The
public page then warns: "Copies of this tag are circulating — verify the cloth, not the QR".

Test traffic (``X-Test-Run: 1``) never flags a real piece; it only counts toward test pieces.
"""

from __future__ import annotations

import logging

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import utcnow
from app.models import Alert, Piece, PieceStatus, Verdict, Verification

log = logging.getLogger("bunkarprint.radar")
ALERT_TAG_CLONED = "tag_cloned"
MIN_MISMATCHES = 2


def check_clone(db: Session, piece: Piece, verification: Verification) -> dict | None:
    if verification.verdict != Verdict.mismatch:
        return None
    if verification.is_test and not piece.is_test:
        return None
    rows = db.execute(
        select(Verification.id, Verification.city, Verification.created_at, Verification.image_sha256)
        .where(Verification.piece_id == piece.id, Verification.verdict == Verdict.mismatch,
               Verification.is_test == verification.is_test)
        .order_by(Verification.created_at)
    ).all()
    distinct_photos = {r.image_sha256 or str(r.id) for r in rows}
    count = len(distinct_photos)
    if count < MIN_MISMATCHES:
        return {"flagged": False, "mismatch_count": count, "alert_id": None}

    cities = sorted({r.city for r in rows if r.city})
    details = {
        "mismatch_count": count,
        "first_seen": rows[0].created_at.isoformat(),
        "last_seen": rows[-1].created_at.isoformat(),
        "cities": cities,
        "verification_ids": [str(r.id) for r in rows][-50:],
        "message": "Copies of this tag are circulating — verify the cloth, not the QR.",
    }
    alert = db.scalar(select(Alert).where(Alert.piece_id == piece.id, Alert.type == ALERT_TAG_CLONED,
                                          Alert.resolved.is_(False)))
    if alert is None:
        alert = Alert(piece_id=piece.id, type=ALERT_TAG_CLONED, details=details, created_at=utcnow())
        db.add(alert)
        log.warning("clone radar: tag copied", extra={"piece_id": piece.id, "mismatches": count})
    else:
        alert.details = details
    if piece.status == PieceStatus.active:
        piece.status = PieceStatus.flagged
    db.flush()
    return {"flagged": True, "mismatch_count": count, "alert_id": str(alert.id)}


def open_alert_count(db: Session, piece_ids: list[str] | None = None) -> int:
    q = select(func.count(Alert.id)).where(Alert.resolved.is_(False))
    if piece_ids is not None:
        q = q.where(Alert.piece_id.in_(piece_ids))
    return int(db.scalar(q) or 0)
