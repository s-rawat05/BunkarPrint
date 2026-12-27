"""Printable tag PDFs."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.models import Piece
from app.tags_pdf import tag_pdf, tag_url
from app.vision.tag import parse_piece_id

router = APIRouter(tags=["tags"])


@router.get("/tags/{piece_id}.pdf", response_class=Response,
            responses={200: {"content": {"application/pdf": {}}}})
def get_tag_pdf(piece_id: str, layout: Literal["a4", "label"] = Query("a4"), db: Session = Depends(get_db)) -> Response:
    """A4 page with one tag and printing instructions (``layout=label`` gives a bare 45 × 70 mm page)."""
    pid = parse_piece_id(piece_id)
    if pid is None or db.get(Piece, pid) is None:
        raise HTTPException(404, "Unknown piece")
    pdf = tag_pdf(pid, tag_url(get_settings().public_app_url, pid), layout=layout)
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="bunkarprint-tag-{pid}.pdf"'})
