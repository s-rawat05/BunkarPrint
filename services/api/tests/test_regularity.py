from dataclasses import replace

import numpy as np

from app.vision import synth
from app.vision.pipeline import analyze_capture
from app.vision.regularity import autocorr_period, compute_regularity, regularity_index
from app.vision.viz import fft_visualization
from tests.conftest import PIECE, PX_PER_MM, URL, spec


def _reg(params, seed):
    sw = synth.make_swatch(seed, params, px_per_mm=PX_PER_MM)
    a = analyze_capture(synth.capture(sw, PIECE, URL, spec(tilt_x_deg=2, roll_deg=3, noise_sigma=1.5), seed))
    assert a.ok, a.reasons
    return compute_regularity(a.pre), a


def test_machine_regular_weave_scores_higher_than_wandering_weave():
    base = synth.HANDLOOM_PRESETS[0]
    hand, _ = _reg(replace(base, jitter=0.18), 21)
    power, a = _reg(synth.POWERLOOM_PRESET, 22)
    assert power["regularity_index"] > hand["regularity_index"]
    assert power["spectral_concentration"] > hand["spectral_concentration"]
    assert power["period_cv"] < hand["period_cv"]
    png = fft_visualization(a.pre)
    assert png[:8] == b"\x89PNG\r\n\x1a\n"


def test_unvalidated_output_has_no_label(synth_set):
    r = compute_regularity(synth_set.enroll[0].pre)
    assert r["experimental"] is True
    assert r["validated"] is False
    assert r["label"] is None
    assert 0 <= r["regularity_index"] <= 100


def test_autocorr_period_on_sine():
    x = np.arange(400)
    assert abs(autocorr_period(np.sin(2 * np.pi * x / 12.5)) - 12.5) < 0.3


def test_index_is_monotonic():
    assert regularity_index(0.8, 2.0, 0.001) > regularity_index(0.4, 2.0, 0.001)
    assert regularity_index(0.5, 2.0, 0.001) > regularity_index(0.5, 3.0, 0.001)
    assert regularity_index(0.5, 2.0, 0.001) > regularity_index(0.5, 2.0, 0.01)
