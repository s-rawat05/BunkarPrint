"""Step 7 — visualisations for the "See why" panel."""

from __future__ import annotations

import cv2
import numpy as np

from app.vision.loader import encode_png
from app.vision.regularity import find_peaks, log_magnitude, power_spectrum

GREEN = (74, 163, 107)  # #6BA34A in BGR
LIME = (81, 236, 180)  # #B4EC51
RED = (77, 72, 229)  # #E5484D
INK = (24, 20, 17)
PANEL = 480
GAP = 16
HEADER = 44
MAX_LINES = 150


def _panel(img: np.ndarray) -> tuple[np.ndarray, float]:
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    s = PANEL / img.shape[1]
    return cv2.resize(img, (PANEL, round(img.shape[0] * s)), interpolation=cv2.INTER_AREA), s


def match_visualization(query: np.ndarray, reference: np.ndarray, pts_q: np.ndarray, pts_r: np.ndarray,
                        n_outliers: int, title: str = "", seed: int = 0,
                        labels: tuple[str, str] = ("your photo", "registered")) -> bytes:
    """Side-by-side crops (query left, enrolled reference right) with green inlier lines."""
    a, sa = _panel(query)
    b, sb = _panel(reference)
    h = max(a.shape[0], b.shape[0])
    canvas = np.full((h + HEADER, PANEL * 2 + GAP, 3), 255, np.uint8)
    canvas[HEADER:HEADER + a.shape[0], :PANEL] = a
    canvas[HEADER:HEADER + b.shape[0], PANEL + GAP:] = b
    n = len(pts_q)
    idx = np.arange(n)
    if n > MAX_LINES:
        idx = np.random.default_rng(seed).choice(n, MAX_LINES, replace=False)
    overlay = canvas.copy()
    for i in idx:
        p = (int(pts_q[i, 0] * sa), int(pts_q[i, 1] * sa) + HEADER)
        q = (int(pts_r[i, 0] * sb) + PANEL + GAP, int(pts_r[i, 1] * sb) + HEADER)
        cv2.line(overlay, p, q, GREEN, 1, cv2.LINE_AA)
        cv2.circle(overlay, p, 3, LIME, -1, cv2.LINE_AA)
        cv2.circle(overlay, q, 3, LIME, -1, cv2.LINE_AA)
    canvas = cv2.addWeighted(overlay, 0.85, canvas, 0.15, 0)
    font = cv2.FONT_HERSHEY_SIMPLEX
    # keep labels clear of the rounded corners the UI puts on this image
    cv2.putText(canvas, f"{n} inliers", (24, 31), font, 0.75, GREEN, 2, cv2.LINE_AA)
    cv2.putText(canvas, f"{n_outliers} outliers", (196, 31), font, 0.6, RED, 1, cv2.LINE_AA)
    if title:
        cv2.putText(canvas, title, (PANEL + GAP, 30), font, 0.55, INK, 1, cv2.LINE_AA)
    cv2.putText(canvas, labels[0], (22, h + HEADER - 14), font, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.putText(canvas, labels[1], (PANEL + GAP + 22, h + HEADER - 14), font, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    return encode_png(canvas)


def _green_lut() -> np.ndarray:
    stops = np.array([[18, 23, 14], [74, 163, 107], [81, 236, 180], [235, 255, 245]], np.float32)  # BGR
    xs = np.linspace(0, 255, len(stops))
    lut = np.stack([np.interp(np.arange(256), xs, stops[:, c]) for c in range(3)], axis=1)
    return lut.astype(np.uint8)


_LUT = _green_lut()


def fft_visualization(pre: np.ndarray, size: int = 480) -> bytes:
    """Log-magnitude spectrum (central half of the frequencies), strongest peaks circled."""
    P = power_spectrum(pre)
    mag = log_magnitude(P)
    h, w = mag.shape
    cy, cx, r = h // 2, w // 2, min(h, w) // 4
    crop = mag[cy - r:cy + r, cx - r:cx + r]
    lo, hi = np.percentile(crop, [50, 99.9])
    norm = (np.clip((crop - lo) / max(hi - lo, 1e-9), 0, 1) * 255).astype(np.uint8)
    img = _LUT[norm]
    img = cv2.resize(img, (size, size), interpolation=cv2.INTER_NEAREST)
    s = size / (2 * r)
    for y, x in find_peaks(P):
        py, px = (y - (cy - r)) * s, (x - (cx - r)) * s
        if 0 <= px < size and 0 <= py < size:
            cv2.circle(img, (int(px), int(py)), 9, (255, 255, 255), 1, cv2.LINE_AA)
    return encode_png(img)
