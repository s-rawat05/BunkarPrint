import cv2
import numpy as np

from app.vision import synth
from app.vision.pipeline import analyze_capture
from app.vision.quality import check_quality, perspective_ratios
from tests.conftest import PIECE, URL, spec

SQUARE = np.array([[0, 0], [700, 0], [700, 700], [0, 700]], float)


def _failed(report):
    return {c.name for c in report.checks if not c.passed}


def test_good_capture_passes(synth_set):
    q = synth_set.enroll[0].quality
    assert q.passed, q.to_dict()


def test_blurred_capture_fails_sharpness(swatch):
    a = analyze_capture(synth.capture(swatch, PIECE, URL, spec(blur_sigma=5.0, noise_sigma=1), 1))
    assert not a.ok
    assert "sharpness" in _failed(a.quality)
    assert any("blurry" in r for r in a.reasons)


def test_glare_fails(synth_set):
    can = synth_set.enroll[0].canonical.copy()
    cv2.circle(can, (512, 512), 200, (255, 255, 255), -1)
    assert "glare" in _failed(check_quality(can, SQUARE))


def test_dark_fails(synth_set):
    can = (synth_set.enroll[0].canonical * 0.01).astype(np.uint8)
    assert "darkness" in _failed(check_quality(can, SQUARE))


def test_far_away_capture_fails_pixel_density(swatch):
    a = analyze_capture(synth.capture(swatch, PIECE, URL, spec(scale=0.6), 2))
    assert a.tag.ok
    assert "pixel_density" in _failed(a.quality)
    assert any("Move closer" in r for r in a.reasons)


def test_skewed_quad_fails_perspective(synth_set):
    skewed = np.array([[0, 0], [700, 150], [700, 550], [0, 700]], float)  # strong keystone
    rep = check_quality(synth_set.enroll[0].canonical, skewed)
    assert "perspective" in _failed(rep)
    assert any("flat" in r for r in rep.reasons)


def test_steep_tilt_capture_fails_perspective(swatch):
    a = analyze_capture(synth.capture(swatch, PIECE, URL, spec(tilt_x_deg=58, scale=1.05), 3))
    if a.tag.ok:  # ArUco may legitimately fail first at this angle; either way it must not pass
        assert "perspective" in _failed(a.quality)
    else:
        assert a.reason_code in {"marker_missing", "no_tag"}


def test_perspective_ratios_square():
    r = perspective_ratios(SQUARE)
    assert all(abs(v - 1) < 1e-9 for v in r.values())
