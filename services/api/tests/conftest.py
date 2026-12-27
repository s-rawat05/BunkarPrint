"""Shared synthetic fixtures. Everything here is a *synthetic test texture*, not real cloth."""

from __future__ import annotations

from dataclasses import dataclass

import pytest

from app.vision import synth
from app.vision.pipeline import CaptureAnalysis, analyze_capture

PX_PER_MM = 28.0
OUT = (1800, 2400)
PIECE = "BP-7K3Q9X"
URL = f"https://bunkarprint.example/v/{PIECE}"


def spec(**kw) -> synth.CaptureSpec:
    kw.setdefault("out_size", OUT)
    return synth.CaptureSpec(**kw)


@dataclass
class SynthSet:
    swatch: synth.Swatch
    enroll: list[CaptureAnalysis]
    genuine: list[CaptureAnalysis]
    impostor: CaptureAnalysis  # different design
    same_design: CaptureAnalysis  # same weave parameters, different random seed
    raw_genuine: bytes


@pytest.fixture(scope="session")
def swatch() -> synth.Swatch:
    return synth.make_swatch(1, px_per_mm=PX_PER_MM)


@pytest.fixture(scope="session")
def synth_set(swatch) -> SynthSet:
    def cap(sw, s, seed):
        return synth.capture(sw, PIECE, URL, s, seed)

    enroll_specs = [spec(tilt_x_deg=3, roll_deg=4, noise_sigma=1.5),
                    spec(tilt_y_deg=-4, roll_deg=-6, noise_sigma=2, lighting="tube"),
                    spec(tilt_x_deg=-2, roll_deg=9, noise_sigma=1.5, lighting="flash")]
    enroll = [analyze_capture(cap(swatch, s, i)) for i, s in enumerate(enroll_specs)]
    g_specs = [spec(tilt_x_deg=12, tilt_y_deg=-8, roll_deg=-20, blur_sigma=0.8, noise_sigma=3, jpeg_quality=78, lighting="flash"),
               spec(tilt_x_deg=-10, tilt_y_deg=10, roll_deg=25, noise_sigma=3, jpeg_quality=80, lighting="tube", scale=1.08)]
    raw_genuine = cap(swatch, g_specs[0], 11)
    genuine = [analyze_capture(raw_genuine), analyze_capture(cap(swatch, g_specs[1], 12))]
    other = synth.make_swatch(2, px_per_mm=PX_PER_MM)
    twin = synth.same_design_impostor(swatch, 99)
    impostor = analyze_capture(cap(other, g_specs[1], 13))
    same_design = analyze_capture(cap(twin, g_specs[1], 14))
    return SynthSet(swatch, enroll, genuine, impostor, same_design, raw_genuine)
