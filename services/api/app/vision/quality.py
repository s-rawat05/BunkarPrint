"""Step 3 — quality gates. Each gate returns pass/fail plus a message a person can act on."""

from __future__ import annotations

from dataclasses import asdict, dataclass

import cv2
import numpy as np

from app.config import VISION, VisionParams


@dataclass
class Check:
    name: str
    passed: bool
    value: float
    threshold: str
    message: str


@dataclass
class QualityReport:
    passed: bool
    checks: list[Check]

    @property
    def reasons(self) -> list[str]:
        return [c.message for c in self.checks if not c.passed]

    def to_dict(self) -> dict:
        return {"passed": self.passed, "checks": [asdict(c) for c in self.checks]}


SHARPNESS_SIZE = 512


def sharpness(gray: np.ndarray, margin: float = VISION.inner_margin, params: VisionParams = VISION) -> float:
    """Variance of the Laplacian over the inner window, contrast-normalised.

    Calibrated variant of the textbook metric. The raw value depends on the cloth's colour and
    contrast (a sharp black silk scored ~6 while a sharp pale cotton scored ~230 in our synthetic
    sweep), so we first bring the window to a fixed 512 px scale (≈ the native resolution of a
    500–700 px window) and apply the same CLAHE as the preprocessing step. On synthetic captures
    this keeps every sharp photo above ~370 and drops below 60 at a Gaussian blur of σ≈3 px,
    which is where genuine matching collapses (see docs/METHOD.md).
    """
    h, w = gray.shape[:2]
    m = int(round(min(h, w) * margin))
    roi = gray[m:h - m, m:w - m] if m > 0 else gray
    roi = cv2.resize(roi, (SHARPNESS_SIZE, SHARPNESS_SIZE), interpolation=cv2.INTER_AREA)
    clahe = cv2.createCLAHE(clipLimit=params.clahe_clip, tileGridSize=(params.clahe_tiles, params.clahe_tiles))
    return float(cv2.Laplacian(clahe.apply(roi), cv2.CV_64F).var())


def side_lengths(corners: np.ndarray) -> np.ndarray:
    """Lengths of the quad's sides: top, right, bottom, left."""
    c = np.asarray(corners, dtype=np.float64)
    return np.linalg.norm(np.roll(c, -1, axis=0) - c, axis=1)


def perspective_ratios(corners: np.ndarray) -> dict[str, float]:
    top, right, bottom, left = side_lengths(corners)
    return {
        "top_bottom": float(top / max(bottom, 1e-6)),
        "left_right": float(left / max(right, 1e-6)),
        "width_height": float((top + bottom) / max(left + right, 1e-6)),
    }


def check_quality(canonical_bgr: np.ndarray, window_corners_img: np.ndarray,
                  params: VisionParams = VISION) -> QualityReport:
    gray = cv2.cvtColor(canonical_bgr, cv2.COLOR_BGR2GRAY) if canonical_bgr.ndim == 3 else canonical_bgr
    checks: list[Check] = []

    sides = side_lengths(window_corners_img)
    min_side = float(sides.min())
    checks.append(Check(
        "pixel_density", min_side >= params.min_window_px, round(min_side, 1), f">= {params.min_window_px:.0f} px",
        "Move closer — the window should fill more of the photo." if min_side < params.min_window_px else "Close enough",
    ))

    ratios = perspective_ratios(window_corners_img)
    worst = max(ratios.values(), key=lambda r: max(r, 1 / max(r, 1e-6)))
    persp_ok = all(params.perspective_min_ratio <= r <= params.perspective_max_ratio for r in ratios.values())
    checks.append(Check(
        "perspective", persp_ok, round(worst, 3), f"{params.perspective_min_ratio}–{params.perspective_max_ratio}",
        "Hold the phone flat over the tag." if not persp_ok else "Phone held flat",
    ))

    sharp = sharpness(gray, params.inner_margin, params)
    checks.append(Check(
        "sharpness", sharp >= params.min_sharpness, round(sharp, 1), f">= {params.min_sharpness:.0f}",
        "Photo is blurry — hold steady and tap to focus on the cloth." if sharp < params.min_sharpness else "Sharp",
    ))

    glare = float(np.mean(gray >= params.glare_level))
    checks.append(Check(
        "glare", glare <= params.max_glare_frac, round(glare, 4), f"<= {params.max_glare_frac:.0%}",
        "Too much glare — tilt the phone slightly or move the light." if glare > params.max_glare_frac else "No glare",
    ))

    dark = float(np.mean(gray <= params.dark_level))
    checks.append(Check(
        "darkness", dark <= params.max_dark_frac, round(dark, 4), f"<= {params.max_dark_frac:.0%}",
        "Too dark — turn on the flash or move to better light." if dark > params.max_dark_frac else "Bright enough",
    ))

    return QualityReport(all(c.passed for c in checks), checks)
