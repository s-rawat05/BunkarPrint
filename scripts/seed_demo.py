#!/usr/bin/env python3
"""Seed "Demo Cooperative (sample data)" through the public API.

Creates one demo cooperative, three fictional weavers (shown as "Sample profile"), and four
pieces enrolled with **synthetic test textures** (or with the team's real swatch photos when
``data/swatches/<id>/phoneA_{1,2,3}.jpg`` exist and their printed tag can be read). It then runs a
couple of genuine verifications per piece through the real pipeline so the console has activity —
all of it attached to demo pieces and counted as sample data in /stats.

Needs only the API URL and the admin bootstrap key, so it works against production:

    python scripts/seed_demo.py --api https://<space>.hf.space --admin-key $ADMIN_BOOTSTRAP_KEY \
        --app-url https://<your-app>.vercel.app

The cooperative key is printed to this terminal only. Do not commit it.
Demo photos for laptop demos are written to .localdata/demo_photos/ (gitignored).
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import httpx
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.vision import synth
from app.vision.loader import load_image
from app.vision.tag import detect_tag

COOP = {"name": "Demo Cooperative (sample data)", "district": "Varanasi", "is_demo": True}
WEAVERS = [
    {"display_name": "Asha (sample)", "cluster": "Madanpura", "locality": "Varanasi", "craft": "Banarasi silk — kadhua",
     "years_experience": 22, "consent_public": True},
    {"display_name": "Imran (sample)", "cluster": "Lohta", "locality": "Varanasi", "craft": "Banarasi silk — jangla",
     "years_experience": 15, "consent_public": True},
    {"display_name": "Meera (sample)", "cluster": "Sarai Mohana", "locality": "Varanasi", "craft": "Tanchoi weaving",
     "years_experience": 9, "consent_public": False},
]
PIECES = [
    {"w": 0, "title": "Kadhua butidar saree (sample)", "product_type": "saree", "motif": "Butidar", "yarn": "Mulberry silk, zari",
     "days_on_loom": 14},
    {"w": 1, "title": "Jangla dupatta (sample)", "product_type": "dupatta", "motif": "Jangla", "yarn": "Katan silk",
     "days_on_loom": 9},
    {"w": 2, "title": "Tanchoi fabric length (sample)", "product_type": "fabric", "motif": "Tanchoi", "yarn": "Silk",
     "days_on_loom": 21},
    {"w": 0, "title": "Shikargah saree (sample)", "product_type": "saree", "motif": "Shikargah", "yarn": "Mulberry silk, zari",
     "days_on_loom": 30},
]
PX_PER_MM, OUT = 30.0, (2000, 2700)


def real_swatches(folder: Path) -> list[tuple[str, list[bytes]]]:
    """Swatch folders whose phoneA photos show a readable tag: [(piece_id, [jpeg, jpeg, jpeg])]."""
    found = []
    for d in sorted(p for p in folder.glob("*") if p.is_dir()):
        shots = [d / f"phoneA_{i}.jpg" for i in (1, 2, 3)]
        if not all(s.is_file() for s in shots):
            continue
        tag = detect_tag(load_image(shots[0].read_bytes()).bgr)
        if tag.piece_id:
            found.append((tag.piece_id, [s.read_bytes() for s in shots]))
    return found


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--api", default=os.environ.get("API_URL", "http://localhost:8000"))
    ap.add_argument("--admin-key", default=os.environ.get("ADMIN_BOOTSTRAP_KEY"))
    ap.add_argument("--app-url", default=os.environ.get("PUBLIC_APP_URL", "http://localhost:3000"),
                    help="frontend URL; must match the API's PUBLIC_APP_URL so QR codes point to it")
    ap.add_argument("--swatches", default=str(ROOT / "data" / "swatches"))
    ap.add_argument("--verifications", type=int, default=2, help="genuine verifications per piece")
    ap.add_argument("--photos-out", default=str(ROOT / ".localdata" / "demo_photos"))
    args = ap.parse_args()
    if not args.admin_key:
        sys.exit("--admin-key (or ADMIN_BOOTSTRAP_KEY) is required")

    api = httpx.Client(base_url=args.api.rstrip("/") + "/api/v1", timeout=180)
    r = api.post("/admin/cooperatives", json=COOP, headers={"X-Admin-Key": args.admin_key})
    r.raise_for_status()
    key = r.json()["api_key"]
    h = {"X-Coop-Key": key}
    weavers = []
    for w in WEAVERS:
        r = api.post("/weavers", json=w, headers=h)
        r.raise_for_status()
        weavers.append(r.json()["id"])

    real = real_swatches(Path(args.swatches))
    out = Path(args.photos_out)
    created = []
    for k, spec_ in enumerate(PIECES):
        body = {key_: v for key_, v in spec_.items() if key_ != "w"} | {"weaver_id": weavers[spec_["w"]]}
        source = "synthetic"
        if k < len(real):
            body["id"], shots = real[k]
            source = "real swatch photos"
        r = api.post("/pieces", json=body, headers=h)
        r.raise_for_status()
        pid = r.json()["id"]
        url = f"{args.app_url.rstrip('/')}/v/{pid}"
        if source == "synthetic":
            sw = synth.make_swatch(100 + k, px_per_mm=PX_PER_MM)
            shots = [synth.capture(sw, pid, url, synth.gentle_spec(out_size=OUT, roll_deg=r_, lighting=li), 10 * k + i)
                     for i, (r_, li) in enumerate(((4, "daylight"), (-7, "tube"), (10, "flash")))]
        for i, img in enumerate(shots):
            res = api.post(f"/pieces/{pid}/captures", files={"image": (f"c{i}.jpg", img, "image/jpeg")}, headers=h,
                           params={"synthetic": "true"} if source == "synthetic" else None).json()
            if not res.get("accepted"):
                sys.exit(f"{pid}: capture {i} refused: {res.get('reasons')}")
        r = api.post(f"/pieces/{pid}/finalize", headers=h)
        if r.status_code != 200:
            sys.exit(f"{pid}: finalize failed: {r.text}")
        created.append(pid)
        print(f"  {pid}  {body['title']}  ({source})")

        if source == "synthetic":
            d = out / pid
            d.mkdir(parents=True, exist_ok=True)
            rng = np.random.default_rng(1000 + k)
            for j in range(args.verifications):
                photo = synth.capture(sw, pid, url, synth.random_capture_spec(rng, out_size=OUT, strength=0.7), 500 + j)
                v = api.post("/verify", files={"image": ("v.jpg", photo, "image/jpeg")}, data={"piece_id": pid}).json()
                print(f"      verify (synthetic genuine) -> {v['verdict']} ({v.get('inliers')} inliers)")
            (d / "genuine_synthetic.jpg").write_bytes(
                synth.capture(sw, pid, url, synth.random_capture_spec(rng, out_size=OUT, strength=0.7), 900))
            fake = synth.make_swatch(200 + k, px_per_mm=PX_PER_MM)
            for j in (1, 2):
                (d / f"copied_tag_on_other_cloth_{j}_synthetic.jpg").write_bytes(
                    synth.capture(fake if j == 1 else synth.make_swatch(300 + k, px_per_mm=PX_PER_MM), pid, url,
                                  synth.random_capture_spec(rng, out_size=OUT, strength=0.7), 950 + j))

    print("\nDemo Cooperative (sample data) is ready.")
    print(f"Pieces: {', '.join(created)}")
    print(f"Demo photos (synthetic, for laptop demos): {out}")
    print("\nCooperative key — shown once, keep it out of git and chats:")
    print(f"  {key}")


if __name__ == "__main__":
    main()
