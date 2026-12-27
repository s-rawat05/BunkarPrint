"""Tag detection on rendered tags under rotation and perspective, plus the printable PDF."""

import cv2
import numpy as np
import pytest

from app.tags_pdf import sheet_pdf, tag_pdf
from app.vision import synth
from app.vision.loader import load_image
from app.vision.tag import GEOMETRY, detect_tag, parse_piece_id
from tests.conftest import PIECE, URL, spec


def _true_window_corners(swatch, s: synth.CaptureSpec) -> np.ndarray:
    ppm = swatch.px_per_mm
    corners_mm = GEOMETRY.window_corners_mm() + np.array(synth.TAG_OFFSET_MM)
    scene_px = corners_mm * ppm
    h, w = swatch.cloth.shape[:2]
    H = synth.capture_homography((w, h), s)
    return cv2.perspectiveTransform(scene_px[None], H)[0]


@pytest.mark.parametrize("roll", [0, 37, 90, 180, -90])
@pytest.mark.parametrize("tilt", [(0, 0), (15, 0), (0, -15), (-12, 12)])
def test_detects_tag_under_rotation_and_perspective(swatch, roll, tilt):
    s = spec(tilt_x_deg=tilt[0], tilt_y_deg=tilt[1], roll_deg=roll, scale=0.85, noise_sigma=2)
    img = load_image(synth.capture(swatch, PIECE, URL, s, seed=roll + 7)).bgr
    r = detect_tag(img)
    assert r.ok, r.reason
    assert r.marker_ids == [0, 1, 2, 3]
    assert r.piece_id == PIECE and r.qr_text == URL
    err = np.linalg.norm(r.window_corners_img - _true_window_corners(swatch, s), axis=1).max()
    assert err < 3.0, f"window corner error {err:.2f}px"
    assert r.canonical.shape == (1024, 1024, 3)


def test_missing_marker_is_reported(swatch):
    s = spec(scale=0.85)
    img = load_image(synth.capture(swatch, PIECE, URL, s, seed=1)).bgr
    x0, y0, x1, y1 = (GEOMETRY.marker_box_mm(2) + np.tile(synth.TAG_OFFSET_MM, 2)) * swatch.px_per_mm
    H = synth.capture_homography(swatch.cloth.shape[1::-1], s)
    box = cv2.perspectiveTransform(np.array([[[x0, y0], [x1, y1]]], float), H)[0]
    (a, b), (c, d) = box.min(axis=0).astype(int) - 10, box.max(axis=0).astype(int) + 10
    img[b:d, a:c] = 255  # a thumb over the corner
    r = detect_tag(img)
    assert not r.ok
    assert r.reason_code == "marker_missing"
    assert "corner" in r.reason


def test_no_tag_in_frame():
    r = detect_tag(np.full((800, 600, 3), 128, np.uint8))
    assert not r.ok and r.reason_code == "no_tag"


def test_parse_piece_id():
    assert parse_piece_id("https://x.app/v/BP-7K3Q9X") == "BP-7K3Q9X"
    assert parse_piece_id("bp-7k3q9x") == "BP-7K3Q9X"
    assert parse_piece_id("BP-7K3Q9") is None
    assert parse_piece_id("BP-7K3QIX") is None  # I is not Crockford base32
    assert parse_piece_id(None) is None


def _rasterise(pdf: bytes, scale: float) -> np.ndarray:
    pdfium = pytest.importorskip("pypdfium2")
    page = pdfium.PdfDocument(pdf)[0]
    rgb = page.render(scale=scale).to_numpy()
    return cv2.cvtColor(np.ascontiguousarray(rgb[..., :3]), cv2.COLOR_RGB2BGR)


def test_label_pdf_is_detectable_when_rasterised():
    pdf = tag_pdf(PIECE, URL, layout="label")
    assert pdf[:5] == b"%PDF-"
    img = _rasterise(pdf, scale=25 / 0.3528 / 72 * 72 / 1)  # ~25 px per mm
    pad = cv2.copyMakeBorder(img, 60, 60, 60, 60, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    r = detect_tag(pad)
    assert r.ok, r.reason
    assert r.piece_id == PIECE


def test_a4_and_sheet_pdfs():
    a4 = tag_pdf(PIECE, URL)
    sheet = sheet_pdf([(f"BP-00000{i}", f"https://x/v/BP-00000{i}") for i in range(9)])
    pdfium = pytest.importorskip("pypdfium2")
    assert len(pdfium.PdfDocument(a4)) == 1
    assert len(pdfium.PdfDocument(sheet)) == 2  # 9 tags -> 8 + 1
    w, h = pdfium.PdfDocument(a4)[0].get_size()
    assert abs(w - 595.3) < 1 and abs(h - 841.9) < 1  # A4 in points
