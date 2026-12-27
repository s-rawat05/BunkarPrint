"""ORM models. The Alembic migration in ``migrations/versions`` mirrors these tables."""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import JSON, Boolean, Enum, Float, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime, utcnow

JSONType = JSON().with_variant(JSONB(), "postgresql")


class ProductType(str, enum.Enum):
    saree = "saree"
    dupatta = "dupatta"
    fabric = "fabric"
    carpet = "carpet"
    chikankari = "chikankari"
    other = "other"


class LoomType(str, enum.Enum):
    handloom = "handloom"
    powerloom = "powerloom"
    unknown = "unknown"


class PieceStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    flagged = "flagged"
    revoked = "revoked"


class Verdict(str, enum.Enum):
    authentic = "authentic"
    inconclusive = "inconclusive"
    mismatch = "mismatch"
    no_record = "no_record"
    bad_capture = "bad_capture"


def _enum(e: type[enum.Enum], name: str) -> Enum:
    return Enum(e, name=name, values_callable=lambda x: [m.value for m in x])


class Cooperative(Base):
    __tablename__ = "cooperatives"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200))
    district: Mapped[str] = mapped_column(String(120))
    gi_authorised_user_no: Mapped[str | None] = mapped_column(String(80), nullable=True)
    api_key_prefix: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    api_key_hash: Mapped[str] = mapped_column(String(255))
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    weavers: Mapped[list[Weaver]] = relationship(back_populates="cooperative")


class Weaver(Base):
    __tablename__ = "weavers"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    cooperative_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cooperatives.id", ondelete="CASCADE"), index=True)
    display_name: Mapped[str] = mapped_column(String(120))
    cluster: Mapped[str | None] = mapped_column(String(120), nullable=True)
    locality: Mapped[str | None] = mapped_column(String(120), nullable=True)
    craft: Mapped[str | None] = mapped_column(String(120), nullable=True)
    years_experience: Mapped[int | None] = mapped_column(Integer, nullable=True)
    photo_path: Mapped[str | None] = mapped_column(String(300), nullable=True)
    consent_public: Mapped[bool] = mapped_column(Boolean, default=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    cooperative: Mapped[Cooperative] = relationship(back_populates="weavers")
    pieces: Mapped[list[Piece]] = relationship(back_populates="weaver")


class Piece(Base):
    __tablename__ = "pieces"
    id: Mapped[str] = mapped_column(String(16), primary_key=True)  # BP-XXXXXX, Crockford base32
    weaver_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("weavers.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    product_type: Mapped[ProductType] = mapped_column(_enum(ProductType, "product_type"))
    motif: Mapped[str | None] = mapped_column(String(120), nullable=True)
    yarn: Mapped[str | None] = mapped_column(String(120), nullable=True)
    loom_type: Mapped[LoomType] = mapped_column(_enum(LoomType, "loom_type"), default=LoomType.handloom)
    days_on_loom: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[PieceStatus] = mapped_column(_enum(PieceStatus, "piece_status"), default=PieceStatus.draft, index=True)
    cert_json: Mapped[dict | None] = mapped_column(JSONType, nullable=True)
    cert_sig: Mapped[str | None] = mapped_column(Text, nullable=True)
    fp_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    enrolled_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    is_test: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    weaver: Mapped[Weaver] = relationship(back_populates="pieces")
    captures: Mapped[list[EnrollmentCapture]] = relationship(
        back_populates="piece", order_by="EnrollmentCapture.created_at", cascade="all, delete-orphan")


class EnrollmentCapture(Base):
    __tablename__ = "enrollment_captures"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    piece_id: Mapped[str] = mapped_column(ForeignKey("pieces.id", ondelete="CASCADE"), index=True)
    image_path: Mapped[str] = mapped_column(String(300))  # EXIF-stripped JPEG
    canonical_path: Mapped[str] = mapped_column(String(300))  # rectified window (cropped) PNG
    features_path: Mapped[str] = mapped_column(String(300))
    n_keypoints: Mapped[int] = mapped_column(Integer)
    sharpness: Mapped[float] = mapped_column(Float)
    quality: Mapped[dict] = mapped_column(JSONType)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    piece: Mapped[Piece] = relationship(back_populates="captures")


class Verification(Base):
    __tablename__ = "verifications"
    __table_args__ = (Index("ix_verifications_piece_created", "piece_id", "created_at"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    piece_id: Mapped[str | None] = mapped_column(String(16), nullable=True)  # may be an unknown / forged ID
    verdict: Mapped[Verdict] = mapped_column(_enum(Verdict, "verdict"))
    inliers: Mapped[int | None] = mapped_column(Integer, nullable=True)
    inlier_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    regularity: Mapped[dict | None] = mapped_column(JSONType, nullable=True)
    viz_path: Mapped[str | None] = mapped_column(String(300), nullable=True)
    fft_path: Mapped[str | None] = mapped_column(String(300), nullable=True)
    reasons: Mapped[list | None] = mapped_column(JSONType, nullable=True)
    details: Mapped[dict | None] = mapped_column(JSONType, nullable=True)  # match summary, thresholds, timings
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    is_test: Mapped[bool] = mapped_column(Boolean, default=False)
    client_hash: Mapped[str] = mapped_column(String(64))
    image_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, index=True)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    piece_id: Mapped[str] = mapped_column(ForeignKey("pieces.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(40))
    details: Mapped[dict] = mapped_column(JSONType, default=dict)
    resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
