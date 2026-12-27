"""initial schema: cooperatives, weavers, pieces, enrollment captures, verifications, alerts

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-27
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None

JSONB = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
TS = sa.DateTime(timezone=True)

product_type = sa.Enum("saree", "dupatta", "fabric", "carpet", "chikankari", "other", name="product_type")
loom_type = sa.Enum("handloom", "powerloom", "unknown", name="loom_type")
piece_status = sa.Enum("draft", "active", "flagged", "revoked", name="piece_status")
verdict = sa.Enum("authentic", "inconclusive", "mismatch", "no_record", "bad_capture", name="verdict")


def upgrade() -> None:
    op.create_table(
        "cooperatives",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("district", sa.String(120), nullable=False),
        sa.Column("gi_authorised_user_no", sa.String(80), nullable=True),
        sa.Column("api_key_prefix", sa.String(16), nullable=False),
        sa.Column("api_key_hash", sa.String(255), nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_cooperatives_api_key_prefix", "cooperatives", ["api_key_prefix"], unique=True)

    op.create_table(
        "weavers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("cooperative_id", sa.Uuid(), sa.ForeignKey("cooperatives.id", ondelete="CASCADE"), nullable=False),
        sa.Column("display_name", sa.String(120), nullable=False),
        sa.Column("cluster", sa.String(120), nullable=True),
        sa.Column("locality", sa.String(120), nullable=True),
        sa.Column("craft", sa.String(120), nullable=True),
        sa.Column("years_experience", sa.Integer(), nullable=True),
        sa.Column("photo_path", sa.String(300), nullable=True),
        sa.Column("consent_public", sa.Boolean(), nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_weavers_cooperative_id", "weavers", ["cooperative_id"])

    op.create_table(
        "pieces",
        sa.Column("id", sa.String(16), primary_key=True),
        sa.Column("weaver_id", sa.Uuid(), sa.ForeignKey("weavers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("product_type", product_type, nullable=False),
        sa.Column("motif", sa.String(120), nullable=True),
        sa.Column("yarn", sa.String(120), nullable=True),
        sa.Column("loom_type", loom_type, nullable=False),
        sa.Column("days_on_loom", sa.Integer(), nullable=True),
        sa.Column("status", piece_status, nullable=False),
        sa.Column("cert_json", JSONB, nullable=True),
        sa.Column("cert_sig", sa.Text(), nullable=True),
        sa.Column("fp_sha256", sa.String(64), nullable=True),
        sa.Column("enrolled_at", TS, nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("is_test", sa.Boolean(), nullable=False),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_pieces_weaver_id", "pieces", ["weaver_id"])
    op.create_index("ix_pieces_status", "pieces", ["status"])

    op.create_table(
        "enrollment_captures",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("piece_id", sa.String(16), sa.ForeignKey("pieces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("image_path", sa.String(300), nullable=False),
        sa.Column("canonical_path", sa.String(300), nullable=False),
        sa.Column("features_path", sa.String(300), nullable=False),
        sa.Column("n_keypoints", sa.Integer(), nullable=False),
        sa.Column("sharpness", sa.Float(), nullable=False),
        sa.Column("quality", JSONB, nullable=False),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_enrollment_captures_piece_id", "enrollment_captures", ["piece_id"])

    op.create_table(
        "verifications",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("piece_id", sa.String(16), nullable=True),
        sa.Column("verdict", verdict, nullable=False),
        sa.Column("inliers", sa.Integer(), nullable=True),
        sa.Column("inlier_ratio", sa.Float(), nullable=True),
        sa.Column("regularity", JSONB, nullable=True),
        sa.Column("viz_path", sa.String(300), nullable=True),
        sa.Column("fft_path", sa.String(300), nullable=True),
        sa.Column("reasons", JSONB, nullable=True),
        sa.Column("details", JSONB, nullable=True),
        sa.Column("city", sa.String(80), nullable=True),
        sa.Column("is_test", sa.Boolean(), nullable=False),
        sa.Column("client_hash", sa.String(64), nullable=False),
        sa.Column("image_sha256", sa.String(64), nullable=True),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_verifications_piece_created", "verifications", ["piece_id", "created_at"])
    op.create_index("ix_verifications_created_at", "verifications", ["created_at"])

    op.create_table(
        "alerts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("piece_id", sa.String(16), sa.ForeignKey("pieces.id", ondelete="CASCADE"), nullable=False),
        sa.Column("type", sa.String(40), nullable=False),
        sa.Column("details", JSONB, nullable=False),
        sa.Column("resolved", sa.Boolean(), nullable=False),
        sa.Column("created_at", TS, nullable=False),
    )
    op.create_index("ix_alerts_piece_id", "alerts", ["piece_id"])


def downgrade() -> None:
    for t in ("alerts", "verifications", "enrollment_captures", "pieces", "weavers", "cooperatives"):
        op.drop_table(t)
    bind = op.get_bind()
    for e in (verdict, piece_status, loom_type, product_type):
        e.drop(bind, checkfirst=True)
