#!/usr/bin/env python3
"""Write synthetic test photos for one piece ID (used by the Playwright E2E tests and laptop demos).

Every file is a SYNTHETIC TEST TEXTURE (stamped on the image), not a photograph of real cloth:

  enroll_1..3.jpg   three enrolment captures of the piece's own cloth
  genuine.jpg       a later capture of the same cloth          -> AUTHENTIC
  copied_1/2.jpg    the same tag composited on two other cloths -> MISMATCH (twice -> Clone Radar)
  unknown.jpg       a tag with an unregistered ID               -> NO RECORD
  blurry.jpg        the genuine cloth, badly out of focus       -> retake

    python scripts/make_synthetic_photos.py --piece BP-7K3Q9X --app-url http://localhost:3000 --out /tmp/photos
"""

from __future__ import annotations

import argparse
import sys
from dataclasses import replace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.vision import synth
from app.vision.tag import parse_piece_id

PX, OUT = 28.0, (1800, 2400)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--piece", required=True)
    ap.add_argument("--unknown", default="BP-ZZZZZZ", help="an ID that is NOT registered")
    ap.add_argument("--app-url", default="http://localhost:3000")
    ap.add_argument("--out", required=True)
    ap.add_argument("--seed", type=int, default=77)
    a = ap.parse_args()
    pid = parse_piece_id(a.piece)
    if not pid:
        sys.exit("--piece must look like BP-XXXXXX")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    url = f"{a.app_url.rstrip('/')}/v/{pid}"
    base = synth.CaptureSpec(out_size=OUT, scale=1.0, noise_sigma=2.0)
    cloth = synth.make_swatch(a.seed, px_per_mm=PX)
    files = {
        "enroll_1.jpg": synth.capture(cloth, pid, url, replace(base, tilt_x_deg=3, roll_deg=4), 1),
        "enroll_2.jpg": synth.capture(cloth, pid, url, replace(base, tilt_y_deg=-4, roll_deg=-6, lighting="tube"), 2),
        "enroll_3.jpg": synth.capture(cloth, pid, url, replace(base, tilt_x_deg=-2, roll_deg=9, lighting="flash"), 3),
        "genuine.jpg": synth.capture(cloth, pid, url, replace(base, tilt_x_deg=9, tilt_y_deg=-6, roll_deg=-15, noise_sigma=3), 4),
        "copied_1.jpg": synth.capture(synth.make_swatch(a.seed + 1, px_per_mm=PX), pid, url, replace(base, roll_deg=8), 5),
        "copied_2.jpg": synth.capture(synth.make_swatch(a.seed + 2, px_per_mm=PX), pid, url, replace(base, roll_deg=-12), 6),
        "unknown.jpg": synth.capture(synth.make_swatch(a.seed + 3, px_per_mm=PX), a.unknown,
                                     f"{a.app_url.rstrip('/')}/v/{a.unknown}", replace(base, roll_deg=3), 7),
        "blurry.jpg": synth.capture(cloth, pid, url, replace(base, blur_sigma=5.0), 8),
    }
    for name, data in files.items():
        (out / name).write_bytes(data)
    print(f"wrote {len(files)} synthetic photos for {pid} to {out}")


if __name__ == "__main__":
    main()
