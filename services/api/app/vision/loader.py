"""Step 1 — load an uploaded photo safely.

* Sniff the real type from the bytes (never trust the extension or the client's MIME header).
* Decode JPEG / PNG / HEIC, apply the EXIF orientation, then throw every bit of metadata away
  (EXIF, GPS, XMP, ICC) by rebuilding the image from raw pixels.
* Downscale so the long side is at most ``max_long_side``.
"""

from __future__ import annotations

import io
import warnings
from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.config import VISION, VisionParams

try:  # HEIC support (iPhone photos)
    import pillow_heif

    pillow_heif.register_heif_opener()
    _HEIF_OK = True
except Exception:  # pragma: no cover - optional at runtime
    _HEIF_OK = False

_HEIF_BRANDS = {b"heic", b"heix", b"hevc", b"hevx", b"heim", b"heis", b"mif1", b"msf1"}


class ImageError(ValueError):
    """Raised for uploads we refuse. ``code`` is machine-readable, ``message`` is for people."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class LoadedImage:
    bgr: np.ndarray  # H x W x 3, uint8, metadata-free
    mime: str
    original_size: tuple[int, int]  # (w, h) after orientation, before downscale
    scale: float  # downscale factor applied (<= 1)


def sniff_mime(data: bytes) -> str | None:
    """Identify the image type from magic bytes."""
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if len(data) >= 12 and data[4:8] == b"ftyp" and data[8:12] in _HEIF_BRANDS:
        return "image/heic"
    return None


def load_image(data: bytes, params: VisionParams = VISION) -> LoadedImage:
    if not data:
        raise ImageError("empty", "The upload was empty — please take the photo again.")
    if len(data) > params.max_upload_bytes:
        mb = params.max_upload_bytes // (1024 * 1024)
        raise ImageError("too_large", f"The photo is larger than {mb} MB. Please upload a smaller image.")
    mime = sniff_mime(data)
    if mime is None:
        raise ImageError("bad_type", "Unsupported file. Please upload a JPEG, PNG or HEIC photo.")
    if mime == "image/heic" and not _HEIF_OK:  # pragma: no cover
        raise ImageError("bad_type", "HEIC photos are not supported on this server. Please upload a JPEG.")

    Image.MAX_IMAGE_PIXELS = params.max_pixels
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as im:
                im = ImageOps.exif_transpose(im)
                rgb = im.convert("RGB")
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ImageError("too_large", "The photo has too many pixels.") from exc
    except Exception as exc:
        raise ImageError("decode_failed", "We couldn't read that image. Please try another photo.") from exc

    # Rebuild from raw pixels: nothing from the original container survives (EXIF, GPS, XMP, ICC).
    arr = np.asarray(rgb, dtype=np.uint8).copy()
    h, w = arr.shape[:2]
    scale = min(1.0, params.max_long_side / max(h, w))
    if scale < 1.0:
        arr = cv2.resize(arr, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
    bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    return LoadedImage(bgr=bgr, mime=mime, original_size=(w, h), scale=scale)


def encode_jpeg(bgr: np.ndarray, quality: int = 90) -> bytes:
    """Encode pixels to a metadata-free JPEG (OpenCV writes no EXIF)."""
    ok, buf = cv2.imencode(".jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:  # pragma: no cover
        raise RuntimeError("JPEG encoding failed")
    return buf.tobytes()


def encode_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img, [cv2.IMWRITE_PNG_COMPRESSION, 6])
    if not ok:  # pragma: no cover
        raise RuntimeError("PNG encoding failed")
    return buf.tobytes()
