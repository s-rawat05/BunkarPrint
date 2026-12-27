"""Step 4 — normalise the rectified window so lighting changes matter less than texture.

grayscale -> CLAHE (clip 2.0, 8x8) -> high-pass (minus Gaussian blur, sigma 15)
-> robust normalisation to 0..255 -> crop a 6 % inner margin (drops the cut edge of the tag).
"""

from __future__ import annotations

import cv2
import numpy as np

from app.config import VISION, VisionParams


def margin_px(size: int, params: VisionParams = VISION) -> int:
    return int(round(size * params.inner_margin))


def crop_margin(img: np.ndarray, params: VisionParams = VISION) -> np.ndarray:
    h, w = img.shape[:2]
    m = margin_px(min(h, w), params)
    return img[m:h - m, m:w - m]


def preprocess(canonical_bgr: np.ndarray, params: VisionParams = VISION) -> np.ndarray:
    gray = cv2.cvtColor(canonical_bgr, cv2.COLOR_BGR2GRAY) if canonical_bgr.ndim == 3 else canonical_bgr
    clahe = cv2.createCLAHE(clipLimit=params.clahe_clip, tileGridSize=(params.clahe_tiles, params.clahe_tiles))
    eq = clahe.apply(gray).astype(np.float32)
    hp = eq - cv2.GaussianBlur(eq, (0, 0), params.highpass_sigma)
    lo, hi = np.percentile(hp, [0.5, 99.5])
    norm = np.clip((hp - lo) / max(hi - lo, 1e-6), 0, 1) * 255
    return crop_margin(norm.astype(np.uint8), params)
