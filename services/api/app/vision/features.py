"""Step 5 — micro-texture features: SIFT keypoints with RootSIFT descriptors.

Stored per capture as a compressed ``.npz``: keypoints (x, y, size, angle) as float32 and
descriptors as float16 (half the storage, no measurable effect on L2 matching).
"""

from __future__ import annotations

import hashlib
import io
from dataclasses import dataclass

import cv2
import numpy as np

from app.config import VISION, VisionParams

_sift_cache: dict[tuple[int, float], cv2.SIFT] = {}


@dataclass
class Features:
    kp: np.ndarray  # N x 4 float32: x, y, size, angle
    desc: np.ndarray  # N x 128 float16 RootSIFT

    def __len__(self) -> int:
        return int(self.kp.shape[0])

    @property
    def points(self) -> np.ndarray:
        return self.kp[:, :2].astype(np.float32)

    def desc32(self) -> np.ndarray:
        return self.desc.astype(np.float32)


def _sift(params: VisionParams) -> cv2.SIFT:
    key = (params.sift_nfeatures, params.sift_contrast_threshold)
    if key not in _sift_cache:
        _sift_cache[key] = cv2.SIFT_create(nfeatures=params.sift_nfeatures, contrastThreshold=params.sift_contrast_threshold)
    return _sift_cache[key]


def root_sift(desc: np.ndarray, eps: float = 1e-7) -> np.ndarray:
    """Arandjelović & Zisserman 2012: L1-normalise then square-root (Hellinger kernel)."""
    d = desc.astype(np.float32)
    d /= d.sum(axis=1, keepdims=True) + eps
    return np.sqrt(d)


def extract(pre_gray: np.ndarray, params: VisionParams = VISION) -> Features:
    kps, desc = _sift(params).detectAndCompute(pre_gray, None)
    if desc is None or not kps:
        return Features(np.zeros((0, 4), np.float32), np.zeros((0, 128), np.float16))
    kp = np.array([[k.pt[0], k.pt[1], k.size, k.angle] for k in kps], dtype=np.float32)
    return Features(kp, root_sift(desc).astype(np.float16))


def to_npz_bytes(f: Features) -> bytes:
    buf = io.BytesIO()
    np.savez_compressed(buf, kp=f.kp.astype(np.float32), desc=f.desc.astype(np.float16))
    return buf.getvalue()


def from_npz_bytes(data: bytes) -> Features:
    with np.load(io.BytesIO(data)) as z:
        return Features(z["kp"].astype(np.float32), z["desc"].astype(np.float16))


def fingerprint_sha256(feature_files: list[bytes]) -> str:
    """SHA-256 over the concatenated feature files, in capture order."""
    h = hashlib.sha256()
    for blob in feature_files:
        h.update(blob)
    return h.hexdigest()
