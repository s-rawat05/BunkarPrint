"""Request bodies and the main response models (they also document the OpenAPI schema)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models import LoomType, PieceStatus, ProductType


class CooperativeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    district: str = Field(min_length=2, max_length=120)
    gi_authorised_user_no: str | None = Field(default=None, max_length=80)
    is_demo: bool = False


class WeaverCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)
    cluster: str | None = Field(default=None, max_length=120)
    locality: str | None = Field(default=None, max_length=120)
    craft: str | None = Field(default=None, max_length=120)
    years_experience: int | None = Field(default=None, ge=0, le=90)
    consent_public: bool = False


class PieceCreate(BaseModel):
    id: str | None = Field(default=None, pattern=r"^BP-[0-9A-HJKMNP-TV-Z]{6}$",
                           description="Optional: the ID printed on a pre-made tag sheet. Omit to get a new one.")
    weaver_id: uuid.UUID
    title: str = Field(min_length=1, max_length=200)
    product_type: ProductType
    motif: str | None = Field(default=None, max_length=120)
    yarn: str | None = Field(default=None, max_length=120)
    loom_type: LoomType = LoomType.handloom
    days_on_loom: int | None = Field(default=None, ge=0, le=3650)


class StatusUpdate(BaseModel):
    status: Literal["active", "flagged", "revoked"]


class WeaverOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    display_name: str
    cluster: str | None
    locality: str | None
    craft: str | None
    years_experience: int | None
    consent_public: bool
    is_demo: bool


class PublicWeaver(BaseModel):
    display_name: str | None = Field(description="Only shown when the weaver consented to be named")
    cluster: str | None
    locality: str | None
    craft: str | None
    years_experience: int | None
    is_demo: bool
    sample_profile: bool = Field(description="True for fictional demo weavers ('Sample profile')")


class PublicCooperative(BaseModel):
    name: str
    district: str
    gi_authorised_user_no: str | None
    is_demo: bool


class AlertOut(BaseModel):
    id: uuid.UUID
    piece_id: str
    type: str
    details: dict[str, Any]
    resolved: bool
    created_at: datetime


class PiecePublic(BaseModel):
    id: str
    title: str
    product_type: ProductType
    motif: str | None
    yarn: str | None
    loom_type: LoomType
    days_on_loom: int | None
    status: PieceStatus
    enrolled_at: datetime | None
    is_demo: bool
    weaver: PublicWeaver
    cooperative: PublicCooperative
    certificate: dict[str, Any] | None
    signature: str | None
    flagged: bool
    clone_alert: AlertOut | None
    verification_count: int
    window_preview_url: str | None = Field(description="Rectified cloth window from enrollment (signed URL)")
    synthetic_texture: bool = Field(False, description="True when the piece was enrolled with synthetic test textures")


class Thresholds(BaseModel):
    T_accept: int
    T_reject: int
    source: str


class VerifyResponse(BaseModel):
    verification_id: uuid.UUID
    verdict: Literal["authentic", "inconclusive", "mismatch", "no_record", "bad_capture"]
    reasons: list[str]
    inliers: int | None
    inlier_ratio: float | None
    thresholds: Thresholds
    piece_id: str | None
    piece_id_source: Literal["qr", "form"] | None
    piece: PiecePublic | None
    certificate: dict[str, Any] | None
    signature: str | None
    signature_valid_server: bool | None
    regularity: dict[str, Any] | None
    viz_url: str | None
    fft_url: str | None
    match: dict[str, Any] | None
    quality: dict[str, Any] | None
    keypoints: int | None
    clone_radar: dict[str, Any] | None
    timings_ms: dict[str, float]
    is_test: bool
    created_at: datetime


class Stats(BaseModel):
    pieces: int = Field(description="Active + flagged pieces (excludes drafts and test pieces)")
    pieces_sample: int = Field(description="How many of `pieces` are demo/sample records")
    cooperatives: int
    weavers: int
    verifications: int
    verifications_sample: int = Field(description="How many of `verifications` were on demo/sample pieces")
    authentic: int
    authentic_rate: float | None = Field(description="authentic ÷ (authentic + mismatch + inconclusive)")
    mismatches: int
    clone_alerts: int
    flagged_pieces: int
    updated_at: datetime
