"""Cooperative console endpoints (header ``X-Coop-Key``) and the admin bootstrap."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db, utcnow
from app.models import Alert, Cooperative, Piece, Weaver
from app.schemas import CooperativeCreate, WeaverCreate, WeaverOut
from app.security import new_api_key, require_admin, require_coop
from app.services import alert_out, coop_piece_detail, dashboard, get_coop_piece, piece_summary
from app.storage import get_storage

router = APIRouter(tags=["cooperative"])


def coop_out(c: Cooperative) -> dict:
    return {"id": c.id, "name": c.name, "district": c.district, "gi_authorised_user_no": c.gi_authorised_user_no,
            "is_demo": c.is_demo, "created_at": c.created_at}


@router.get("/coop/me")
def me(coop: Cooperative = Depends(require_coop)) -> dict:
    return coop_out(coop)


@router.get("/weavers", response_model=list[WeaverOut])
def list_weavers(coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> list[Weaver]:
    return list(db.scalars(select(Weaver).where(Weaver.cooperative_id == coop.id).order_by(Weaver.created_at)))


@router.post("/weavers", response_model=WeaverOut, status_code=201)
def create_weaver(body: WeaverCreate, coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> Weaver:
    w = Weaver(cooperative_id=coop.id, is_demo=coop.is_demo, created_at=utcnow(), **body.model_dump())
    db.add(w)
    db.commit()
    return w


@router.get("/coop/dashboard")
def get_dashboard(coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> dict:
    """Metrics, recent pieces, today's hourly verification series (IST) and alerts."""
    return dashboard(db, get_storage(), coop)


@router.get("/coop/pieces")
def list_pieces(coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> list[dict]:
    from app.config import load_thresholds

    t = load_thresholds()
    pieces = db.scalars(select(Piece).join(Weaver).where(Weaver.cooperative_id == coop.id)
                        .order_by(Piece.created_at.desc()))
    return [piece_summary(db, p, t) for p in pieces]


@router.get("/coop/pieces/{piece_id}")
def piece_detail(piece_id: str, coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> dict:
    return coop_piece_detail(db, get_storage(), get_coop_piece(db, coop, piece_id))


@router.post("/alerts/{alert_id}/resolve")
def resolve_alert(alert_id: uuid.UUID, coop: Cooperative = Depends(require_coop), db: Session = Depends(get_db)) -> dict:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(404, "Alert not found")
    get_coop_piece(db, coop, alert.piece_id)  # ownership check
    alert.resolved = True
    db.commit()
    return alert_out(alert)


@router.post("/admin/cooperatives", status_code=201, dependencies=[Depends(require_admin)], tags=["admin"])
def create_cooperative(body: CooperativeCreate, db: Session = Depends(get_db)) -> dict:
    """Create a cooperative and return its API key **once**. Header: ``X-Admin-Key``."""
    raw, prefix, hashed = new_api_key()
    coop = Cooperative(name=body.name, district=body.district, gi_authorised_user_no=body.gi_authorised_user_no,
                       is_demo=body.is_demo, api_key_prefix=prefix, api_key_hash=hashed, created_at=utcnow())
    db.add(coop)
    db.commit()
    return {"cooperative": coop_out(coop), "api_key": raw,
            "note": "Store this key now — it is shown only once and kept only as an argon2 hash."}
