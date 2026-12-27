"""Cooperative-only piece lifecycle: draft → captures → finalize (signed) → active / flagged / revoked."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from sqlalchemy.orm import Session

from app.config import load_thresholds
from app.db import get_db, utcnow
from app.ids import new_piece_id
from app.models import Cooperative, EnrollmentCapture, Piece, PieceStatus, Weaver
from app.ratelimit import is_test_request
from app.routers.uploads import read_upload
from app.schemas import PieceCreate, StatusUpdate
from app.security import require_coop
from app.services import add_capture, finalize_piece, get_coop_piece, piece_summary, public_piece
from app.storage import BUCKET_CAPTURES, BUCKET_FEATURES, get_storage

router = APIRouter(prefix="/pieces", tags=["cooperative"])


@router.post("", status_code=201)
def create_piece(body: PieceCreate, request: Request, coop: Cooperative = Depends(require_coop),
                 db: Session = Depends(get_db)) -> dict:
    """Create a draft piece. Print its tag (or pass the ID of a pre-printed tag), attach it, then upload
    three captures."""
    weaver = db.get(Weaver, body.weaver_id)
    if weaver is None or weaver.cooperative_id != coop.id:
        raise HTTPException(404, "Weaver not found in your cooperative")
    if body.id:
        pid = body.id
        if db.get(Piece, pid) is not None:
            raise HTTPException(409, f"{pid} is already registered")
    else:
        for _ in range(10):
            pid = new_piece_id()
            if db.get(Piece, pid) is None:
                break
        else:  # pragma: no cover - 30-bit space
            raise HTTPException(503, "Could not allocate a piece ID")
    piece = Piece(id=pid, weaver_id=weaver.id, title=body.title, product_type=body.product_type, motif=body.motif,
                  yarn=body.yarn, loom_type=body.loom_type, days_on_loom=body.days_on_loom,
                  status=PieceStatus.draft, is_demo=coop.is_demo, is_test=is_test_request(request),
                  created_at=utcnow())
    db.add(piece)
    db.commit()
    return {"id": pid, "status": piece.status, "tag_pdf_url": f"/api/v1/tags/{pid}.pdf",
            "tag_label_pdf_url": f"/api/v1/tags/{pid}.pdf?layout=label"}


@router.post("/{piece_id}/captures")
def upload_capture(piece_id: str, image: UploadFile = File(...),
                   synthetic: bool = Query(False, description="True when the photo is a generated synthetic test texture"),
                   coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> dict:
    """One enrollment photo. Returns the quality report, keypoint count, preview and consistency with
    earlier captures. Photos that fail a gate are **not** stored (``accepted: false`` + reasons)."""
    piece = get_coop_piece(db, coop, piece_id)
    return add_capture(db, get_storage(), piece, read_upload(image), synthetic=synthetic)


@router.delete("/{piece_id}/captures/{capture_id}", status_code=204)
def delete_capture(piece_id: str, capture_id: uuid.UUID, coop: Cooperative = Depends(require_coop),
                   db: Session = Depends(get_db)) -> None:
    piece = get_coop_piece(db, coop, piece_id)
    if piece.status != PieceStatus.draft:
        raise HTTPException(409, "Captures of a finalised piece cannot be changed")
    cap = db.get(EnrollmentCapture, capture_id)
    if cap is None or cap.piece_id != piece.id:
        raise HTTPException(404, "Capture not found")
    storage = get_storage()
    for bucket, path in ((BUCKET_CAPTURES, cap.image_path), (BUCKET_CAPTURES, cap.canonical_path),
                         (BUCKET_FEATURES, cap.features_path)):
        storage.delete(bucket, path)
    db.delete(cap)
    db.commit()


@router.post("/{piece_id}/finalize")
def finalize(piece_id: str, coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> dict:
    """Needs ≥ 3 captures that match each other pairwise (≥ T_accept). Signs the certificate (Ed25519)
    and activates the piece; otherwise 409 with the pairwise scores and which capture to retake."""
    piece = get_coop_piece(db, coop, piece_id)
    return finalize_piece(db, get_storage(), piece)


@router.post("/{piece_id}/status")
def set_status(piece_id: str, body: StatusUpdate, coop: Cooperative = Depends(require_coop),
               db: Session = Depends(get_db)) -> dict:
    """Toggle a finalised piece between active / flagged / revoked (the console's switch)."""
    piece = get_coop_piece(db, coop, piece_id)
    if piece.status == PieceStatus.draft:
        raise HTTPException(409, "Finalise the piece first")
    piece.status = PieceStatus(body.status)
    db.commit()
    return {"piece": public_piece(db, get_storage(), piece), "summary": piece_summary(db, piece, load_thresholds())}
