"""Runtime configuration.

Environment-driven settings live in :class:`Settings`. Every vision threshold lives in
:class:`VisionParams` so nothing is hard-coded inside the pipeline functions. The match
thresholds (``T_accept`` / ``T_reject``) are read from ``thresholds.json``, which
``eval/run_eval.py`` rewrites after a real evaluation run.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

APP_DIR = Path(__file__).resolve().parent
THRESHOLDS_PATH = APP_DIR / "thresholds.json"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = "development"
    database_url: str = "sqlite:///./.localdata/bunkarprint.db"

    storage_backend: str = "local"  # "local" | "supabase"
    local_storage_dir: str = ".localdata/storage"
    supabase_url: str = ""
    supabase_service_role_key: str = ""

    signing_private_key: str = ""
    admin_bootstrap_key: str = ""
    cors_origins: str = "http://localhost:3000"
    ip_hash_salt: str = "dev-only-salt-change-me"

    public_app_url: str = "http://localhost:3000"
    public_api_url: str = "http://localhost:8000"

    signed_url_ttl_s: int = 3600
    rate_limit_verify: str = "20/minute"
    rate_limit_lab: str = "10/minute"
    log_level: str = "INFO"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


@dataclass(frozen=True)
class VisionParams:
    # 1. Load
    max_upload_bytes: int = 12 * 1024 * 1024
    max_long_side: int = 3000
    max_pixels: int = 60_000_000  # decompression-bomb guard

    # 2. Tag / rectification
    canonical_size: int = 1024

    # 3. Quality gates
    min_sharpness: float = 60.0
    glare_level: int = 250
    max_glare_frac: float = 0.02
    dark_level: int = 5
    max_dark_frac: float = 0.05
    min_window_px: float = 500.0
    perspective_min_ratio: float = 0.6
    perspective_max_ratio: float = 1.6

    # 4. Preprocess
    clahe_clip: float = 2.0
    clahe_tiles: int = 8
    highpass_sigma: float = 15.0
    inner_margin: float = 0.06

    # 5. Features
    sift_nfeatures: int = 4000
    sift_contrast_threshold: float = 0.02

    # 6. Match
    lowe_ratio: float = 0.8
    ransac_reproj_px: float = 4.0
    max_displacement_px: float = 60.0


VISION = VisionParams()


@dataclass(frozen=True)
class Thresholds:
    t_accept: int = 40
    t_reject: int = 15
    source: str = "default"
    notes: dict = field(default_factory=dict)


def load_thresholds(path: Path = THRESHOLDS_PATH) -> Thresholds:
    """Read match thresholds; fall back to safe defaults if the file is missing or invalid."""
    try:
        data = json.loads(path.read_text())
        t_accept = int(data["T_accept"])
        t_reject = int(data["T_reject"])
        if t_reject > t_accept or t_reject < 0:
            raise ValueError("invalid thresholds")
        return Thresholds(t_accept, t_reject, str(data.get("source", "unknown")), data.get("notes", {}))
    except (OSError, ValueError, KeyError, TypeError):
        return Thresholds()
