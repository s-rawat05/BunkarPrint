"""Orchestrates steps 1–5 for one photo and records per-stage timings."""

from __future__ import annotations

import time
from contextlib import contextmanager
from dataclasses import dataclass, field

import numpy as np

from app.config import VISION, VisionParams
from app.vision.features import Features, extract
from app.vision.loader import load_image
from app.vision.preprocess import crop_margin, preprocess
from app.vision.quality import QualityReport, check_quality
from app.vision.tag import TagResult, detect_tag


class Timer:
    def __init__(self) -> None:
        self.ms: dict[str, float] = {}

    @contextmanager
    def stage(self, name: str):
        t0 = time.perf_counter()
        try:
            yield
        finally:
            self.ms[name] = round((time.perf_counter() - t0) * 1000, 1)


@dataclass
class CaptureAnalysis:
    ok: bool
    reason_code: str | None
    reasons: list[str]
    tag: TagResult
    quality: QualityReport | None = None
    canonical: np.ndarray | None = None  # rectified window, BGR
    canonical_cropped: np.ndarray | None = None  # same crop as `pre`, BGR (for visualisation)
    pre: np.ndarray | None = None  # preprocessed gray crop
    features: Features | None = None
    timings_ms: dict[str, float] = field(default_factory=dict)
    image_bgr: np.ndarray | None = None


def analyze_capture(data: bytes, params: VisionParams = VISION, timer: Timer | None = None,
                    require_quality: bool = True, read_qr: bool = True) -> CaptureAnalysis:
    """Load -> detect tag -> rectify -> quality gates -> preprocess -> features.

    Raises :class:`app.vision.loader.ImageError` for unreadable uploads.
    """
    timer = timer or Timer()
    with timer.stage("load"):
        loaded = load_image(data, params)
    with timer.stage("tag"):
        tag = detect_tag(loaded.bgr, params.canonical_size, read_qr=read_qr)
    if not tag.ok:
        return CaptureAnalysis(False, tag.reason_code, [tag.reason or "Tag not found"], tag,
                               timings_ms=timer.ms, image_bgr=loaded.bgr)
    with timer.stage("quality"):
        quality = check_quality(tag.canonical, tag.window_corners_img, params)
    if require_quality and not quality.passed:
        return CaptureAnalysis(False, "quality", quality.reasons, tag, quality, tag.canonical,
                               timings_ms=timer.ms, image_bgr=loaded.bgr)
    with timer.stage("preprocess"):
        pre = preprocess(tag.canonical, params)
    with timer.stage("features"):
        feats = extract(pre, params)
    return CaptureAnalysis(True, None, quality.reasons, tag, quality, tag.canonical,
                           crop_margin(tag.canonical, params), pre, feats, timer.ms, loaded.bgr)
