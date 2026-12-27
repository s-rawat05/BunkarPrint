"""Printable tags as vector PDF (reportlab), drawn from the same TagGeometry the detector uses.

* :func:`tag_pdf` — one tag on an A4 page with printing instructions (or a bare 45 x 70 mm label).
* :func:`sheet_pdf` — an A4 sheet of 8 tags (4 x 2).

Print at 100 % ("actual size"). The 20 mm scale bar on the A4 page lets you check the printer
did not rescale.
"""

from __future__ import annotations

import io
from collections.abc import Sequence

import cv2
import numpy as np
from reportlab.lib.colors import Color, black, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas

from app.vision.tag import ARUCO_DICT, GEOMETRY, TagGeometry, qr_matrix

GREEN = Color(0.42, 0.64, 0.29)
GOLD = Color(0.79, 0.64, 0.15)
GREY = Color(0.55, 0.55, 0.55)
LIGHT = Color(0.8, 0.8, 0.8)


def tag_url(app_url: str, piece_id: str) -> str:
    return f"{app_url.rstrip('/')}/v/{piece_id}"


def _aruco_bits(marker_id: int) -> np.ndarray:
    d = cv2.aruco.getPredefinedDictionary(ARUCO_DICT)
    img = cv2.aruco.generateImageMarker(d, marker_id, 6, borderBits=1)  # one pixel per cell
    return img < 128  # True = black


def _draw_tag(c: Canvas, ox: float, oy_top: float, piece_id: str, url: str, geom: TagGeometry) -> None:
    """Draw a tag whose top-left corner is at (ox, oy_top) in points (PDF y axis points up)."""

    def X(x_mm: float) -> float:
        return ox + x_mm * mm

    def Y(y_mm: float) -> float:
        return oy_top - y_mm * mm

    W, H = geom.width_mm, geom.height_mm
    # cut line
    c.setStrokeColor(LIGHT)
    c.setLineWidth(0.4)
    c.setDash(2, 2)
    c.roundRect(X(0), Y(H), W * mm, H * mm, 2 * mm, stroke=1, fill=0)
    c.setDash()

    # header
    c.setFillColor(black)
    c.setFont("Helvetica-Bold", 7.5)
    c.drawString(X(3), Y(4.4), "BunkarPrint")
    c.setFont("Courier-Bold", 7.5)
    c.drawRightString(X(W - 3), Y(4.4), piece_id)
    c.setFillColor(GOLD)
    c.rect(X(3), Y(5.3), 14 * mm, 0.35 * mm, stroke=0, fill=1)

    # QR code (modules as filled squares)
    mat = qr_matrix(url)
    n = mat.shape[0]
    cell = geom.qr_size_mm / n
    c.setFillColor(white)
    c.rect(X(geom.qr_x_mm), Y(geom.qr_y_mm + geom.qr_size_mm), geom.qr_size_mm * mm, geom.qr_size_mm * mm, stroke=0, fill=1)
    c.setFillColor(black)
    for r in range(n):
        for col in range(n):
            if mat[r, col]:
                x = geom.qr_x_mm + col * cell
                y = geom.qr_y_mm + (r + 1) * cell
                c.rect(X(x), Y(y), cell * mm + 0.05, cell * mm + 0.05, stroke=0, fill=1)

    c.setFont("Helvetica", 5.2)
    c.drawCentredString(X(W / 2), Y(29.3), "Scan, then photograph the cloth")

    # ArUco markers
    for mid in range(4):
        x0, y0, x1, _ = geom.marker_box_mm(mid)
        bits = _aruco_bits(mid)
        k = (x1 - x0) / bits.shape[0]
        for r in range(bits.shape[0]):
            for col in range(bits.shape[1]):
                if bits[r, col]:
                    c.rect(X(x0 + col * k), Y(y0 + (r + 1) * k), k * mm + 0.05, k * mm + 0.05, stroke=0, fill=1)

    # window: dashed outline + L-shaped cut marks
    wx, wy, s = geom.win_x_mm, geom.win_y_mm, geom.win_size_mm
    c.setStrokeColor(GREY)
    c.setLineWidth(0.3)
    c.setDash(1.2, 1.2)
    c.rect(X(wx), Y(wy + s), s * mm, s * mm, stroke=1, fill=0)
    c.setDash()
    c.setLineWidth(0.5)
    tick, off = 2.5, 0.4
    for cx, cy, sx, sy in ((wx, wy, 1, 1), (wx + s, wy, -1, 1), (wx + s, wy + s, -1, -1), (wx, wy + s, 1, -1)):
        px, py = cx - sx * off, cy - sy * off
        c.line(X(px), Y(py), X(px + sx * tick), Y(py))
        c.line(X(px), Y(py), X(px), Y(py + sy * tick))
    c.setFillColor(LIGHT)
    c.setFont("Helvetica-Oblique", 4.5)
    c.drawCentredString(X(wx + s / 2), Y(wy + s / 2 + 0.8), "cut out")

    c.setFillColor(black)
    c.setFont("Helvetica", 4.9)
    c.drawCentredString(X(W / 2), Y(68.1), "Photograph the cloth through this window")


def _instructions(c: Canvas, page_w: float, page_h: float, title: str) -> None:
    c.setFillColor(black)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(15 * mm, page_h - 18 * mm, title)
    c.setFont("Helvetica", 8.5)
    lines = [
        "Print at 100% / 'Actual size' - do not 'fit to page'. Check the bar below measures exactly 20 mm.",
        "Cut along the dashed outline, then cut out the square window. Pin or stick the tag flat on the cloth.",
        "In real use the tag is stitched on. The tag can be copied - that is fine: a copy moved to other cloth will not match.",
    ]
    for i, t in enumerate(lines):
        c.drawString(15 * mm, page_h - (25 + 4.6 * i) * mm, t)
    y = page_h - 42 * mm
    c.setFillColor(GREEN)
    c.rect(15 * mm, y, 20 * mm, 1.6 * mm, stroke=0, fill=1)
    c.setFillColor(black)
    c.setFont("Helvetica", 7)
    c.drawString(37 * mm, y + 0.2 * mm, "= 20 mm (same as the window)")


def tag_pdf(piece_id: str, url: str, layout: str = "a4", geom: TagGeometry = GEOMETRY) -> bytes:
    buf = io.BytesIO()
    if layout == "label":
        size = (geom.width_mm * mm, geom.height_mm * mm)
        c = Canvas(buf, pagesize=size)
        c.setTitle(f"BunkarPrint tag {piece_id}")
        _draw_tag(c, 0, size[1], piece_id, url, geom)
    else:
        c = Canvas(buf, pagesize=A4)
        c.setTitle(f"BunkarPrint tag {piece_id}")
        pw, ph = A4
        _instructions(c, pw, ph, f"BunkarPrint tag - {piece_id}")
        _draw_tag(c, (pw - geom.width_mm * mm) / 2, ph - 55 * mm, piece_id, url, geom)
    c.showPage()
    c.save()
    return buf.getvalue()


def sheet_pdf(items: Sequence[tuple[str, str]], geom: TagGeometry = GEOMETRY) -> bytes:
    """A4 sheets with up to 8 tags each (4 columns x 2 rows). ``items`` = [(piece_id, url), ...]."""
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=A4)
    c.setTitle("BunkarPrint tag sheet")
    pw, ph = A4
    cols, rows, gap = 4, 2, 5.0
    grid_w = cols * geom.width_mm + (cols - 1) * gap
    left = (pw / mm - grid_w) / 2
    top = 52.0
    per_page = cols * rows
    for start in range(0, max(len(items), 1), per_page):
        _instructions(c, pw, ph, "BunkarPrint tag sheet (8 per A4)")
        for k, (pid, url) in enumerate(items[start:start + per_page]):
            r, col = divmod(k, cols)
            ox = (left + col * (geom.width_mm + gap)) * mm
            oy = ph - (top + r * (geom.height_mm + gap)) * mm
            _draw_tag(c, ox, oy, pid, url, geom)
        c.showPage()
    c.save()
    return buf.getvalue()
