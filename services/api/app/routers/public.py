"""Public, unauthenticated endpoints."""

from __future__ import annotations

import mimetypes
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import __version__
from app.config import get_settings, load_thresholds
from app.crypto.signing import public_key_info
from app.db import get_db
from app.models import Piece, PieceStatus, Verification
from app.schemas import PiecePublic, Stats, VerifyResponse
from app.services import public_piece, stats, thresholds_dict, verification_response
from app.storage import LocalStorage, StorageError, get_storage

router = APIRouter(tags=["public"])


@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict:
    try:
        db.execute(text("select 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return {"status": "ok" if db_ok else "degraded", "version": __version__, "database": db_ok,
            "storage": get_storage().name, "environment": get_settings().environment,
            "thresholds": thresholds_dict(load_thresholds())}


@router.get("/public-key")
def public_key() -> dict:
    return public_key_info()


@router.get("/stats", response_model=Stats)
def get_stats(db: Session = Depends(get_db)) -> dict:
    return stats(db)


@router.get("/pieces/{piece_id}", response_model=PiecePublic)
def get_piece(piece_id: str, db: Session = Depends(get_db)) -> dict:
    piece = db.get(Piece, piece_id.upper())
    if piece is None or piece.status == PieceStatus.draft:
        raise HTTPException(404, "No registered piece has this ID")
    return public_piece(db, get_storage(), piece)


@router.get("/verifications/{verification_id}", response_model=VerifyResponse)
def get_verification(verification_id: uuid.UUID, db: Session = Depends(get_db)) -> dict:
    v = db.get(Verification, verification_id)
    if v is None:
        raise HTTPException(404, "Verification not found")
    return verification_response(db, get_storage(), v)


@router.get("/files/{bucket}/{path:path}", include_in_schema=False)
def local_file(bucket: str, path: str, exp: int = Query(...), sig: str = Query(...)) -> Response:
    """Serves the local development storage through expiring HMAC-signed URLs."""
    storage = get_storage()
    if not isinstance(storage, LocalStorage):
        raise HTTPException(404)
    if not storage.verify(bucket, path, exp, sig):
        raise HTTPException(403, "Link expired or invalid")
    try:
        data = storage.get(bucket, path)
    except StorageError as e:
        raise HTTPException(404) from e
    ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
    return Response(data, media_type=ctype, headers={"Cache-Control": "private, max-age=600"})
