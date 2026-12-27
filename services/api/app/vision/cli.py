"""Command-line access to the vision pipeline.

    python -m app.vision.cli compare a.jpg b.jpg [--viz out.png]
    python -m app.vision.cli analyze photo.jpg [--save-canonical out.png]
    python -m app.vision.cli regularity photo.jpg [--fft out.png]
    python -m app.vision.cli synth-pair {genuine,impostor,same_design} OUT_DIR [--seed N]
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

from app.config import load_thresholds
from app.vision import synth
from app.vision.loader import ImageError
from app.vision.match import decide, match
from app.vision.pipeline import analyze_capture
from app.vision.regularity import compute_regularity
from app.vision.viz import fft_visualization, match_visualization


def _analyze(path: str, require_quality: bool):
    try:
        return analyze_capture(Path(path).read_bytes(), require_quality=require_quality)
    except ImageError as e:
        sys.exit(f"{path}: {e.message}")


def cmd_analyze(args) -> dict:
    a = _analyze(args.image, require_quality=False)
    out = {"ok": a.ok, "reasons": a.reasons, "piece_id": a.tag.piece_id, "qr": a.tag.qr_text,
           "markers": a.tag.marker_ids, "timings_ms": a.timings_ms}
    if a.quality:
        out["quality"] = a.quality.to_dict()
    if a.features is not None:
        out["keypoints"] = len(a.features)
    if args.save_canonical and a.canonical is not None:
        cv2.imwrite(args.save_canonical, a.canonical)
    return out


def cmd_compare(args) -> dict:
    a = _analyze(args.a, require_quality=not args.ignore_quality)
    b = _analyze(args.b, require_quality=not args.ignore_quality)
    for name, x in (("a", a), ("b", b)):
        if not x.ok:
            return {"verdict": "bad_capture", "image": name, "reasons": x.reasons}
    r = match(a.features, b.features)
    t = load_thresholds()
    if args.viz:
        Path(args.viz).write_bytes(match_visualization(a.canonical_cropped, b.canonical_cropped, r.pts_a, r.pts_b, r.outliers))
    return {"verdict": decide(r.inliers, t), **r.summary(),
            "thresholds": {"T_accept": t.t_accept, "T_reject": t.t_reject, "source": t.source},
            "timings_ms": {"a": a.timings_ms, "b": b.timings_ms}}


def cmd_regularity(args) -> dict:
    a = _analyze(args.image, require_quality=False)
    if a.pre is None:
        return {"ok": False, "reasons": a.reasons}
    if args.fft:
        Path(args.fft).write_bytes(fft_visualization(a.pre))
    return compute_regularity(a.pre)


def cmd_synth_pair(args) -> dict:
    out = Path(args.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(args.seed)
    pid, url = "BP-SYNTH0", "https://bunkarprint.example/v/BP-SYNTH0"
    sw = synth.make_swatch(args.seed)
    other = {"genuine": sw, "impostor": synth.make_swatch(args.seed + 1),
             "same_design": synth.same_design_impostor(sw, args.seed + 10_000)}[args.kind]
    a = synth.capture(sw, pid, url, synth.random_capture_spec(rng), args.seed)
    b = synth.capture(other, pid, url, synth.random_capture_spec(rng), args.seed + 1)
    pa, pb = out / f"synthetic_{args.kind}_a.jpg", out / f"synthetic_{args.kind}_b.jpg"
    pa.write_bytes(a)
    pb.write_bytes(b)
    return {"kind": args.kind, "a": str(pa), "b": str(pb), "label": synth.SYNTHETIC_LABEL}


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="python -m app.vision.cli", description="BunkarPrint vision CLI")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("compare", help="compare two photos of tagged cloth")
    s.add_argument("a")
    s.add_argument("b")
    s.add_argument("--viz", help="write the inlier visualisation PNG here")
    s.add_argument("--ignore-quality", action="store_true")
    s.set_defaults(fn=cmd_compare)
    s = sub.add_parser("analyze", help="detect the tag and run the quality gates on one photo")
    s.add_argument("image")
    s.add_argument("--save-canonical")
    s.set_defaults(fn=cmd_analyze)
    s = sub.add_parser("regularity", help="EXPERIMENTAL weave-regularity metrics")
    s.add_argument("image")
    s.add_argument("--fft", help="write the FFT visualisation PNG here")
    s.set_defaults(fn=cmd_regularity)
    s = sub.add_parser("synth-pair", help="write a synthetic test pair (not real cloth)")
    s.add_argument("kind", choices=["genuine", "impostor", "same_design"])
    s.add_argument("out_dir")
    s.add_argument("--seed", type=int, default=1)
    s.set_defaults(fn=cmd_synth_pair)
    args = p.parse_args(argv)
    print(json.dumps(args.fn(args), indent=2, default=str))


if __name__ == "__main__":
    main()
