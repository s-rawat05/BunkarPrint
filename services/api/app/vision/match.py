"""Step 6 — match two fingerprints and decide.

kNN (k=2) brute-force L2 on RootSIFT -> Lowe ratio 0.8 -> displacement gate (images are already
rectified, so true matches barely move: reject > 60 px) -> MAGSAC++ homography (4 px). The score
is the number of geometric inliers. A query is compared with every enrollment capture and the best
score wins.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np

from app.config import VISION, Thresholds, VisionParams, load_thresholds
from app.vision.features import Features

_bf = cv2.BFMatcher(cv2.NORM_L2)

VERDICT_AUTHENTIC = "authentic"
VERDICT_MISMATCH = "mismatch"
VERDICT_INCONCLUSIVE = "inconclusive"


@dataclass
class MatchResult:
    inliers: int
    inlier_ratio: float
    n_ratio_pass: int
    n_after_displacement: int
    n_kp_a: int
    n_kp_b: int
    pts_a: np.ndarray = field(repr=False, default_factory=lambda: np.zeros((0, 2), np.float32))
    pts_b: np.ndarray = field(repr=False, default_factory=lambda: np.zeros((0, 2), np.float32))
    outliers: int = 0
    best_index: int = 0

    def summary(self) -> dict:
        return {
            "inliers": self.inliers,
            "inlier_ratio": round(self.inlier_ratio, 4),
            "ratio_test_matches": self.n_ratio_pass,
            "after_displacement_gate": self.n_after_displacement,
            "outliers": self.outliers,
            "keypoints_query": self.n_kp_a,
            "keypoints_reference": self.n_kp_b,
        }


def match(a: Features, b: Features, params: VisionParams = VISION) -> MatchResult:
    na, nb = len(a), len(b)
    empty = MatchResult(0, 0.0, 0, 0, na, nb)
    if na < 2 or nb < 2:
        return empty
    knn = _bf.knnMatch(a.desc32(), b.desc32(), k=2)
    good = [m for m, n in (p for p in knn if len(p) == 2) if m.distance < params.lowe_ratio * n.distance]
    if not good:
        return empty
    pa = a.points[[m.queryIdx for m in good]]
    pb = b.points[[m.trainIdx for m in good]]
    disp = np.linalg.norm(pa - pb, axis=1)
    keep = disp <= params.max_displacement_px
    pa, pb = pa[keep], pb[keep]
    res = MatchResult(0, 0.0, len(good), int(keep.sum()), na, nb)
    if len(pa) < 4:
        res.outliers = len(pa)
        return res
    _, mask = cv2.findHomography(pa, pb, cv2.USAC_MAGSAC, params.ransac_reproj_px)
    if mask is None:
        res.outliers = len(pa)
        return res
    inl = mask.ravel().astype(bool)
    n_in = int(inl.sum())
    if n_in < 4:  # a homography needs 4 points; fewer is noise
        n_in, inl = 0, np.zeros_like(inl)
    res.inliers = n_in
    res.inlier_ratio = n_in / max(1, min(na, nb))
    res.pts_a, res.pts_b = pa[inl], pb[inl]
    res.outliers = int(len(pa) - n_in)
    return res


def match_best(query: Features, references: list[Features], params: VisionParams = VISION) -> MatchResult:
    """Compare against every enrollment capture; keep the strongest result."""
    best: MatchResult | None = None
    for idx, ref in enumerate(references):
        r = match(query, ref, params)
        r.best_index = idx
        if best is None or r.inliers > best.inliers:
            best = r
    return best if best is not None else MatchResult(0, 0.0, 0, 0, len(query), 0)


def decide(inliers: int, thresholds: Thresholds | None = None) -> str:
    t = thresholds or load_thresholds()
    if inliers >= t.t_accept:
        return VERDICT_AUTHENTIC
    if inliers < t.t_reject:
        return VERDICT_MISMATCH
    return VERDICT_INCONCLUSIVE
