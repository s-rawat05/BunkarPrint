"""Step 2 — find the printed tag, read its QR code and rectify the cloth window.

Tag layout (portrait label, millimetres, origin top-left)::

    +---------------------------------------------+  45 x 70 mm
    |  BunkarPrint                     BP-7K3Q9X  |
    |               +-----------+                 |
    |               |  QR code  |  20 x 20 mm     |
    |               +-----------+                 |
    |        Scan, then photograph the cloth      |
    |    [0]                           [1]        |  ArUco DICT_4X4_50, 6 mm
    |        +-------------------------+          |
    |        |  cut-out cloth window   |          |  20 x 20 mm
    |        +-------------------------+          |
    |    [3]                           [2]        |
    |   Photograph the cloth through this window  |
    +---------------------------------------------+

Each marker sits diagonally outside one window corner with a 1 mm gap. All 16 marker
corners are mapped to a canonical frame in which the window spans ``[0, S] x [0, S]``
(S = 1024 px), so the homography is fitted on 16 well-spread points, not 4.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

import cv2
import numpy as np

from app.config import VISION

PIECE_ID_RE = re.compile(r"BP-[0-9A-HJKMNP-TV-Z]{6}")
ARUCO_DICT = cv2.aruco.DICT_4X4_50


@dataclass(frozen=True)
class TagGeometry:
    width_mm: float = 45.0
    height_mm: float = 70.0
    qr_x_mm: float = 12.5
    qr_y_mm: float = 6.0
    qr_size_mm: float = 20.0
    win_x_mm: float = 12.5
    win_y_mm: float = 38.0
    win_size_mm: float = 20.0
    marker_mm: float = 6.0
    marker_gap_mm: float = 1.0

    def marker_box_mm(self, marker_id: int) -> tuple[float, float, float, float]:
        """(x0, y0, x1, y1) of marker ``marker_id`` — 0 TL, 1 TR, 2 BR, 3 BL around the window."""
        m, g = self.marker_mm, self.marker_gap_mm
        wx0, wy0 = self.win_x_mm, self.win_y_mm
        wx1, wy1 = wx0 + self.win_size_mm, wy0 + self.win_size_mm
        x0 = wx0 - g - m if marker_id in (0, 3) else wx1 + g
        y0 = wy0 - g - m if marker_id in (0, 1) else wy1 + g
        return (x0, y0, x0 + m, y0 + m)

    def marker_corners_mm(self, marker_id: int) -> np.ndarray:
        """Marker corners in ArUco order (TL, TR, BR, BL of the marker itself)."""
        x0, y0, x1, y1 = self.marker_box_mm(marker_id)
        return np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], dtype=np.float64)

    def window_corners_mm(self) -> np.ndarray:
        x0, y0, s = self.win_x_mm, self.win_y_mm, self.win_size_mm
        return np.array([[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]], dtype=np.float64)

    def mm_to_canonical(self, pts_mm: np.ndarray, size: int) -> np.ndarray:
        scale = size / self.win_size_mm
        out = (np.asarray(pts_mm, dtype=np.float64) - [self.win_x_mm, self.win_y_mm]) * scale
        return out


GEOMETRY = TagGeometry()


@dataclass
class TagResult:
    ok: bool
    reason: str | None = None
    reason_code: str | None = None
    qr_text: str | None = None
    piece_id: str | None = None
    marker_ids: list[int] = field(default_factory=list)
    homography: np.ndarray | None = None  # image -> canonical
    window_corners_img: np.ndarray | None = None  # 4x2 in original image pixels
    canonical: np.ndarray | None = None  # S x S x 3 BGR


def parse_piece_id(text: str | None) -> str | None:
    if not text:
        return None
    m = PIECE_ID_RE.search(text.upper())
    return m.group(0) if m else None


# --------------------------------------------------------------------------- rendering

def qr_matrix(text: str) -> np.ndarray:
    """Boolean QR module matrix (True = dark) with a 4-module quiet zone."""
    import qrcode

    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=1, border=4)
    qr.add_data(text)
    qr.make(fit=True)
    return np.array(qr.get_matrix(), dtype=bool)


def aruco_marker(marker_id: int, size_px: int) -> np.ndarray:
    d = cv2.aruco.getPredefinedDictionary(ARUCO_DICT)
    return cv2.aruco.generateImageMarker(d, marker_id, size_px, borderBits=1)


def render_tag(piece_id: str, url: str, px_per_mm: float = 32.0, geom: TagGeometry = GEOMETRY) -> np.ndarray:
    """Raster tag as BGRA; the window is fully transparent (alpha 0).

    Used by the synthetic generator and the tests. The printable PDF is drawn as vectors by
    ``app.tags_pdf`` from the same :class:`TagGeometry`.
    """
    W, H = round(geom.width_mm * px_per_mm), round(geom.height_mm * px_per_mm)
    img = np.full((H, W, 4), 255, np.uint8)

    def box(x0, y0, x1, y1):
        return (round(x0 * px_per_mm), round(y0 * px_per_mm), round(x1 * px_per_mm), round(y1 * px_per_mm))

    # outer cut line
    cv2.rectangle(img, (1, 1), (W - 2, H - 2), (200, 200, 200, 255), max(1, round(0.2 * px_per_mm)))

    # QR
    qx0, qy0, qx1, qy1 = box(geom.qr_x_mm, geom.qr_y_mm, geom.qr_x_mm + geom.qr_size_mm, geom.qr_y_mm + geom.qr_size_mm)
    mat = qr_matrix(url)
    qr_img = np.where(mat, 0, 255).astype(np.uint8)
    qr_img = cv2.resize(qr_img, (qx1 - qx0, qy1 - qy0), interpolation=cv2.INTER_NEAREST)
    img[qy0:qy1, qx0:qx1, :3] = qr_img[..., None]

    # ArUco markers
    for mid in range(4):
        x0, y0, x1, y1 = box(*geom.marker_box_mm(mid))
        mk = aruco_marker(mid, x1 - x0)
        img[y0:y1, x0:x1, :3] = cv2.resize(mk, (x1 - x0, y1 - y0), interpolation=cv2.INTER_NEAREST)[..., None]

    # cut-here corner ticks just outside the window
    wx0, wy0, wx1, wy1 = box(geom.win_x_mm, geom.win_y_mm, geom.win_x_mm + geom.win_size_mm, geom.win_y_mm + geom.win_size_mm)
    tick, t = round(2.5 * px_per_mm), max(1, round(0.15 * px_per_mm))
    off = round(0.4 * px_per_mm)
    grey = (150, 150, 150, 255)
    for cx, cy, sx, sy in ((wx0, wy0, 1, 1), (wx1, wy0, -1, 1), (wx1, wy1, -1, -1), (wx0, wy1, 1, -1)):
        ox, oy = cx - sx * off, cy - sy * off
        cv2.line(img, (ox, oy), (ox + sx * tick, oy), grey, t)
        cv2.line(img, (ox, oy), (ox, oy + sy * tick), grey, t)

    # text
    font, ink = cv2.FONT_HERSHEY_SIMPLEX, (30, 30, 30, 255)
    fs = px_per_mm * 0.085
    cv2.putText(img, "BunkarPrint", (round(3 * px_per_mm), round(4.3 * px_per_mm)), font, fs, ink, max(1, round(px_per_mm / 14)), cv2.LINE_AA)
    cv2.putText(img, piece_id, (round(27 * px_per_mm), round(4.3 * px_per_mm)), font, fs, ink, max(1, round(px_per_mm / 14)), cv2.LINE_AA)
    small = px_per_mm * 0.06
    cv2.putText(img, "Scan, then photograph the cloth", (round(6.2 * px_per_mm), round(29.2 * px_per_mm)), font, small, ink, 1, cv2.LINE_AA)
    cv2.putText(img, "Photograph the cloth through this window", (round(3.2 * px_per_mm), round(68.2 * px_per_mm)), font, small * 0.92, ink, 1, cv2.LINE_AA)

    # the window itself is a hole
    img[wy0:wy1, wx0:wx1] = 0
    return img


# --------------------------------------------------------------------------- detection

_aruco_detector = None
_wechat = None


def _get_aruco_detector():
    global _aruco_detector
    if _aruco_detector is None:
        params = cv2.aruco.DetectorParameters()
        params.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
        _aruco_detector = cv2.aruco.ArucoDetector(cv2.aruco.getPredefinedDictionary(ARUCO_DICT), params)
    return _aruco_detector


def decode_qr(bgr: np.ndarray) -> str | None:
    """Decode the tag's QR code: WeChat detector first, OpenCV's classic detector as fallback."""
    global _wechat
    h, w = bgr.shape[:2]
    scale = min(1.0, 1600 / max(h, w))
    small = cv2.resize(bgr, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA) if scale < 1 else bgr
    try:
        if _wechat is None:
            _wechat = cv2.wechat_qrcode_WeChatQRCode()
        texts, _ = _wechat.detectAndDecode(small)
        for t in texts:
            if t:
                return t
    except cv2.error:  # pragma: no cover - fall through to the classic detector
        pass
    det = cv2.QRCodeDetector()
    for img in (small, bgr):
        text, _, _ = det.detectAndDecode(img)
        if text:
            return text
    return None


def detect_markers(gray: np.ndarray) -> dict[int, np.ndarray]:
    corners, ids, _ = _get_aruco_detector().detectMarkers(gray)
    found: dict[int, np.ndarray] = {}
    if ids is None:
        return found
    for c, i in zip(corners, ids.ravel(), strict=False):
        i = int(i)
        if i not in (0, 1, 2, 3):
            continue
        c = c.reshape(4, 2).astype(np.float64)
        area = cv2.contourArea(c.astype(np.float32))
        if i not in found or area > cv2.contourArea(found[i].astype(np.float32)):
            found[i] = c
    return found


def rectify(bgr: np.ndarray, H: np.ndarray, size: int) -> np.ndarray:
    """Warp the window to ``size x size``; pre-blur when we are shrinking a lot (anti-aliasing)."""
    inv = np.linalg.inv(H)
    corners = cv2.perspectiveTransform(np.array([[[0, 0], [size, 0], [size, size], [0, size]]], np.float64), inv)[0]
    x0, y0 = np.floor(corners.min(axis=0)).astype(int) - 8
    x1, y1 = np.ceil(corners.max(axis=0)).astype(int) + 8
    h, w = bgr.shape[:2]
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
    roi = bgr[y0:y1, x0:x1]
    side = float(np.mean(np.linalg.norm(np.roll(corners, -1, axis=0) - corners, axis=1)))
    shrink = side / size
    if shrink > 1.3:
        roi = cv2.GaussianBlur(roi, (0, 0), 0.45 * shrink)
    T = np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1]], dtype=np.float64)
    return cv2.warpPerspective(roi, H @ T, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def detect_tag(bgr: np.ndarray, size: int = VISION.canonical_size, geom: TagGeometry = GEOMETRY,
               read_qr: bool = True) -> TagResult:
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    found = detect_markers(gray)
    qr_text = decode_qr(bgr) if read_qr else None
    result = TagResult(ok=False, qr_text=qr_text, piece_id=parse_piece_id(qr_text), marker_ids=sorted(found))

    if len(found) < 4:
        if not found and not qr_text:
            result.reason_code = "no_tag"
            result.reason = "No BunkarPrint tag found — fit the whole tag in the frame."
        else:
            result.reason_code = "marker_missing"
            result.reason = "Tag corner not visible — fit the whole tag in the frame."
        return result

    img_pts = np.concatenate([found[i] for i in range(4)])
    can_pts = np.concatenate([geom.mm_to_canonical(geom.marker_corners_mm(i), size) for i in range(4)])
    H, _ = cv2.findHomography(img_pts, can_pts, 0)
    if H is None or not np.isfinite(H).all():
        result.reason_code = "homography_failed"
        result.reason = "Couldn't line up the tag — hold the phone flat over it and try again."
        return result

    win_can = geom.mm_to_canonical(geom.window_corners_mm(), size)
    win_img = cv2.perspectiveTransform(win_can[None].astype(np.float64), np.linalg.inv(H))[0]
    result.ok = True
    result.homography = H
    result.window_corners_img = win_img
    result.canonical = rectify(bgr, H, size)
    return result
