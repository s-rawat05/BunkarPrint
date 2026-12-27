#!/usr/bin/env python3
"""Smoke-test a running BunkarPrint deployment.

Checks health, public key, stats, and two real verifications against an existing piece using
synthetic photos (sent with ``X-Test-Run: 1`` so they are stored as test traffic, never counted in
public stats and never able to flag a real piece):

* the genuine synthetic cloth of a demo piece  -> AUTHENTIC
* the same tag composited on different cloth     -> MISMATCH

Because the demo pieces were enrolled from synthetic swatches by scripts/seed_demo.py, the smoke test
re-creates those exact swatches (same seeds) — so it only works against pieces seeded by that script.

    python scripts/smoke_test.py --api https://<space>.hf.space --app-url https://<app>.vercel.app \
        --piece BP-XXXXXX --seed-index 0
"""

from __future__ import annotations

import argparse
import base64
import sys
import time
from pathlib import Path

import httpx
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.vision import synth

PX_PER_MM, OUT = 30.0, (2000, 2700)  # must match scripts/seed_demo.py


def check(name: str, ok: bool, detail: str = "") -> bool:
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}{(' — ' + detail) if detail else ''}")
    return ok


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--api", required=True)
    ap.add_argument("--app-url", required=True, help="the API's PUBLIC_APP_URL (QR codes point there)")
    ap.add_argument("--piece", help="a demo piece ID seeded by seed_demo.py (omit to skip verify checks)")
    ap.add_argument("--seed-index", type=int, default=0, help="its position (0–3) in seed_demo.PIECES")
    args = ap.parse_args()

    api = httpx.Client(base_url=args.api.rstrip("/") + "/api/v1", timeout=120, headers={"X-Test-Run": "1"})
    results = []
    t0 = time.time()
    for attempt in range(12):  # free tiers sleep: give a cold start up to ~2 minutes
        try:
            h = api.get("/health")
            if h.status_code == 200:
                break
        except httpx.HTTPError:
            pass
        print(f"  waiting for API to wake up ({attempt + 1}/12)…")
        time.sleep(10)
    h = api.get("/health").json()
    results.append(check("health", h.get("status") == "ok" and h.get("database") is True, f"{h} ({time.time() - t0:.0f}s)"))
    k = api.get("/public-key").json()
    results.append(check("public key", k.get("alg") == "Ed25519" and len(base64.b64decode(k["public_key_b64"])) == 32, k.get("key_id", "")))
    s = api.get("/stats")
    results.append(check("stats", s.status_code == 200, str(s.json())[:120]))

    if args.piece:
        k_ = args.seed_index
        url = f"{args.app_url.rstrip('/')}/v/{args.piece}"
        sw = synth.make_swatch(100 + k_, px_per_mm=PX_PER_MM)
        rng = np.random.default_rng(4242)
        genuine = synth.capture(sw, args.piece, url, synth.random_capture_spec(rng, out_size=OUT, strength=0.7), 7)
        fake = synth.capture(synth.make_swatch(9000 + k_, px_per_mm=PX_PER_MM), args.piece, url,
                             synth.random_capture_spec(rng, out_size=OUT, strength=0.7), 8)
        v = api.post("/verify", files={"image": ("g.jpg", genuine, "image/jpeg")}, data={"piece_id": args.piece}).json()
        results.append(check("verify genuine -> authentic", v.get("verdict") == "authentic",
                             f"{v.get('verdict')} ({v.get('inliers')} inliers, {v.get('timings_ms', {}).get('total')} ms)"))
        v = api.post("/verify", files={"image": ("f.jpg", fake, "image/jpeg")}).json()
        results.append(check("verify copied tag -> mismatch", v.get("verdict") == "mismatch",
                             f"{v.get('verdict')} ({v.get('inliers')} inliers)"))
        results.append(check("test traffic did not flag the piece", not (v.get("clone_radar") or {}).get("flagged")))
    print(f"\n{sum(results)}/{len(results)} checks passed")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
