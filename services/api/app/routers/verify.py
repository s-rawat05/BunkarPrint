"""POST /verify — the public verification flow."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy.orm import Session

from app.db import get_db
from app.ratelimit import client_hash, is_test_request, limiter, verify_limit
from app.routers.uploads import read_upload
from app.schemas import VerifyResponse
from app.services import run_verification, verification_response
from app.storage import get_storage

router = APIRouter(tags=["verify"])


@router.post("/verify", response_model=VerifyResponse)
@limiter.limit(verify_limit)
def verify(
    request: Request,
    image: UploadFile = File(..., description="Photo of the tag with the cloth visible through its window"),
    piece_id: str | None = Form(default=None, description="Piece ID from the page the user opened (optional)"),
    city: str | None = Form(default=None, max_length=80, description="Optional, typed by the user"),
    db: Session = Depends(get_db),
) -> dict:
    """Detect tag → read QR → look up piece → check signature → match cloth → regularity → log → Clone Radar.

    Verdicts: ``authentic``, ``mismatch`` (genuine tag, different cloth — possible copied tag),
    ``inconclusive`` (retake), ``no_record`` (unknown/forged tag) and ``bad_capture``.
    Requests with header ``X-Test-Run: 1`` are stored with ``is_test=true``.
    """
    data = read_upload(image)
    storage = get_storage()
    v = run_verification(db, storage, data, piece_id, city, is_test_request(request), client_hash(request))
    return verification_response(db, storage, v)
