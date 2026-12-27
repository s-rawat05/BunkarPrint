"""Step 8 — weave-regularity score. EXPERIMENTAL — not validated on real cloth.

Intuition: a power loom places threads with machine regularity, so the weave's 2-D spectrum has
a few tall, narrow peaks and the local thread period barely changes across the patch. Hand-woven
cloth wanders: peaks spread out and the local period varies.

Raw metrics (all computed on the preprocessed crop):

* ``spectral_concentration`` — power within ±2 bins of the 8 strongest spectral peaks ÷ total
  power (DC and the lowest frequencies removed). Higher = more regular.
* ``peak_fwhm_bins`` — mean full width at half maximum of those peaks, in frequency bins.
  Lower = sharper = more regular.
* ``period_cv`` — the thread period is estimated in 16 horizontal and 16 vertical strips from the
  first autocorrelation peak; this is the coefficient of variation of those periods. Lower = more
  regular.

``regularity_index`` (0–100) is a fixed, documented, monotonic combination::

    c = clip((spectral_concentration - C_LO) / (C_HI - C_LO), 0, 1)
    s = clip((FWHM_MAX - peak_fwhm_bins) / (FWHM_MAX - FWHM_MIN), 0, 1)
    v = clip(1 - period_cv / CV_REF, 0, 1)
    index = 100 * (0.4 c + 0.3 s + 0.3 v)

The reference constants (C_LO/C_HI, FWHM_MIN/FWHM_MAX, CV_REF) were set so that synthetic
textures with thread jitter from 20 % down to 2 % of the period spread across the range; they are
NOT fitted to real cloth. A "Machine-like / Mixed / Hand-like" label is only produced when
``thresholds.json`` carries a calibration that ``eval/run_eval.py`` fitted on real, labelled
handloom and powerloom photos.
"""

from __future__ import annotations

import json

import numpy as np
from skimage.feature import peak_local_max

from app.config import THRESHOLDS_PATH

C_LO, C_HI = 0.20, 0.85
FWHM_MIN, FWHM_MAX = 2.0, 3.5
CV_REF = 0.015
N_PEAKS = 8
N_STRIPS = 16
MIN_RADIUS_BINS = 6  # ignore periods longer than ~1/6 of the crop (lighting residue)


def power_spectrum(pre: np.ndarray) -> np.ndarray:
    g = pre.astype(np.float64)
    g = g - g.mean()
    h, w = g.shape
    win = np.outer(np.hanning(h), np.hanning(w))
    P = np.abs(np.fft.fftshift(np.fft.fft2(g * win))) ** 2
    cy, cx = h // 2, w // 2
    yy, xx = np.ogrid[:h, :w]
    P[(yy - cy) ** 2 + (xx - cx) ** 2 < MIN_RADIUS_BINS ** 2] = 0.0
    return P


def log_magnitude(P: np.ndarray) -> np.ndarray:
    return np.log1p(np.sqrt(P))


def find_peaks(P: np.ndarray, n: int = N_PEAKS) -> np.ndarray:
    return peak_local_max(log_magnitude(P), min_distance=3, num_peaks=n, exclude_border=2)


def _fwhm_1d(profile: np.ndarray, center: int, background: float) -> float:
    peak = profile[center]
    half = background + (peak - background) / 2
    if peak <= background:
        return float("nan")
    left = center
    while left > 0 and profile[left - 1] >= half:
        left -= 1
    right = center
    while right < len(profile) - 1 and profile[right + 1] >= half:
        right += 1
    # linear interpolation at both edges for sub-bin width
    lw = 0.0
    if left > 0:
        lw = (profile[left] - half) / max(profile[left] - profile[left - 1], 1e-12)
    rw = 0.0
    if right < len(profile) - 1:
        rw = (profile[right] - half) / max(profile[right] - profile[right + 1], 1e-12)
    return float(right - left + lw + rw)


def peak_metrics(P: np.ndarray, peaks: np.ndarray) -> tuple[float, float]:
    total = P.sum()
    if total <= 0 or len(peaks) == 0:
        return 0.0, float("nan")
    mask = np.zeros_like(P, dtype=bool)
    mag = np.sqrt(P)
    widths = []
    h, w = P.shape
    for y, x in peaks:
        mask[max(0, y - 2):y + 3, max(0, x - 2):x + 3] = True
        y0, y1, x0, x1 = max(0, y - 10), min(h, y + 11), max(0, x - 10), min(w, x + 11)
        bg = float(np.median(mag[y0:y1, x0:x1]))
        wx = _fwhm_1d(mag[y, x0:x1], x - x0, bg)
        wy = _fwhm_1d(mag[y0:y1, x], y - y0, bg)
        widths.extend([v for v in (wx, wy) if np.isfinite(v)])
    conc = float(P[mask].sum() / total)
    return conc, float(np.mean(widths)) if widths else float("nan")


def autocorr_period(profile: np.ndarray, min_lag: int = 3) -> float | None:
    p = profile.astype(np.float64) - profile.mean()
    n = len(p)
    if p.std() < 1e-9:
        return None
    f = np.fft.rfft(p, 2 * n)
    ac = np.fft.irfft(f * np.conj(f))[:n]
    ac /= ac[0]
    for lag in range(min_lag, n // 4):
        if ac[lag] > ac[lag - 1] and ac[lag] >= ac[lag + 1] and ac[lag] > 0.1:
            a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
            denom = a - 2 * b + c
            off = 0.5 * (a - c) / denom if abs(denom) > 1e-12 else 0.0
            return float(lag + off)
    return None


def strip_periods(pre: np.ndarray, n: int = N_STRIPS) -> tuple[list[float], list[float]]:
    h, w = pre.shape
    horiz = [autocorr_period(pre[k * h // n:(k + 1) * h // n].mean(axis=0)) for k in range(n)]
    vert = [autocorr_period(pre[:, k * w // n:(k + 1) * w // n].mean(axis=1)) for k in range(n)]
    return [p for p in horiz if p], [p for p in vert if p]


def _cv(values: list[float]) -> float | None:
    if len(values) < 4:
        return None
    arr = np.asarray(values)
    return float(arr.std() / max(arr.mean(), 1e-9))


def regularity_index(conc: float, fwhm: float, cv: float | None) -> float:
    c = np.clip((conc - C_LO) / (C_HI - C_LO), 0, 1)
    s = np.clip((FWHM_MAX - fwhm) / (FWHM_MAX - FWHM_MIN), 0, 1) if np.isfinite(fwhm) else 0.0
    v = np.clip(1 - cv / CV_REF, 0, 1) if cv is not None else 0.0
    return float(round(100 * (0.4 * c + 0.3 * s + 0.3 * v), 1))


def load_calibration() -> dict | None:
    """A classifier calibration fitted on REAL labelled photos, if eval has produced one."""
    try:
        cal = json.loads(THRESHOLDS_PATH.read_text()).get("regularity_calibration")
    except (OSError, ValueError):
        return None
    if isinstance(cal, dict) and cal.get("source") == "real" and cal.get("validated") is True:
        return cal
    return None


def label_for(index: float, cal: dict) -> str:
    lo, hi = float(cal["hand_below"]), float(cal["machine_above"])
    if index >= hi:
        return "machine_like"
    if index < lo:
        return "hand_like"
    return "mixed"


def compute_regularity(pre: np.ndarray) -> dict:
    P = power_spectrum(pre)
    peaks = find_peaks(P)
    conc, fwhm = peak_metrics(P, peaks)
    hp, vp = strip_periods(pre)
    cv_h, cv_v = _cv(hp), _cv(vp)
    cvs = [c for c in (cv_h, cv_v) if c is not None]
    cv = float(np.mean(cvs)) if cvs else None
    index = regularity_index(conc, fwhm, cv)
    cal = load_calibration()
    return {
        "experimental": True,
        "validated": cal is not None,
        "label": label_for(index, cal) if cal else None,
        "regularity_index": index,
        "spectral_concentration": round(conc, 4),
        "peak_fwhm_bins": round(fwhm, 3) if np.isfinite(fwhm) else None,
        "period_cv": round(cv, 4) if cv is not None else None,
        "period_cv_horizontal": round(cv_h, 4) if cv_h is not None else None,
        "period_cv_vertical": round(cv_v, 4) if cv_v is not None else None,
        "thread_period_px": {
            "warp": round(float(np.median(hp)), 2) if hp else None,
            "weft": round(float(np.median(vp)), 2) if vp else None,
        },
        "peaks": [[int(y), int(x)] for y, x in peaks],
    }
