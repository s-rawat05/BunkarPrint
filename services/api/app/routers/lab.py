"""The lab: let judges compare any two photos, inspect regularity, or generate synthetic pairs."""

from __future__ import annotations

import secrets
from typing import Literal

from fastapi import APIRouter, File, Query, Request, UploadFile

from app.ratelimit import lab_limit, limiter
from app.routers.uploads import read_upload
from app.services import lab_compare, lab_regularity, lab_synthetic_pair
from app.storage import get_storage

router = APIRouter(prefix="/lab", tags=["lab"])


@router.post("/compare")
@limiter.limit(lab_limit)
def compare(request: Request, image_a: UploadFile = File(...), image_b: UploadFile = File(...)) -> dict:
    """Compare two photos of tagged cloth (both through the tag window). Nothing is stored in the DB."""
    return lab_compare(get_storage(), read_upload(image_a), read_upload(image_b))


@router.post("/regularity")
@limiter.limit(lab_limit)
def regularity(request: Request, image: UploadFile = File(...)) -> dict:
    """EXPERIMENTAL weave-regularity metrics + FFT image for one photo."""
    return lab_regularity(get_storage(), read_upload(image))


@router.post("/synthetic-pair")
@limiter.limit(lab_limit)
def synthetic_pair(request: Request, kind: Literal["genuine", "impostor", "same_design"] = Query("genuine"),
                   seed: int | None = Query(default=None, ge=0, le=2**31 - 1)) -> dict:
    """Generate two *synthetic test textures* (not real cloth) and compare them."""
    return lab_synthetic_pair(get_storage(), kind, seed if seed is not None else secrets.randbelow(2**31 - 1))
