#!/usr/bin/env python3
"""Make an A4 sheet of printable BunkarPrint tags (8 per page).

Examples
--------
    # tags for pieces you already registered
    python scripts/make_tag_sheet.py --ids BP-7K3Q9X BP-2M8RTA --app-url https://bunkarprint.vercel.app

    # 8 fresh, unregistered IDs to pre-print; register each later in the console ("I have a printed tag")
    python scripts/make_tag_sheet.py --new 8 --app-url https://bunkarprint.vercel.app

    # every piece of your cooperative, fetched from the API
    python scripts/make_tag_sheet.py --api https://<space>.hf.space --coop-key $BUNKARPRINT_COOP_KEY

Print at 100 % ("actual size"). Cut out the 20 mm window. Pin or stick the tag flat on the cloth.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.ids import new_piece_id
from app.tags_pdf import sheet_pdf, tag_url
from app.vision.tag import parse_piece_id


def fetch_piece_ids(api: str, coop_key: str) -> list[str]:
    req = urllib.request.Request(f"{api.rstrip('/')}/api/v1/coop/dashboard", headers={"X-Coop-Key": coop_key})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    return [p["id"] for p in data.get("recent_pieces", [])]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ids", nargs="*", default=[], help="piece IDs such as BP-7K3Q9X")
    ap.add_argument("--new", type=int, default=0, help="add N fresh unregistered IDs (for pre-printing)")
    ap.add_argument("--api", help="API base URL to fetch your cooperative's pieces")
    ap.add_argument("--coop-key", default=os.environ.get("BUNKARPRINT_COOP_KEY"), help="cooperative API key (or env BUNKARPRINT_COOP_KEY)")
    ap.add_argument("--app-url", default=os.environ.get("PUBLIC_APP_URL", "http://localhost:3000"), help="frontend URL encoded in the QR")
    ap.add_argument("-o", "--out", default="tags.pdf")
    args = ap.parse_args()

    ids = [parse_piece_id(i) for i in args.ids]
    if any(i is None for i in ids):
        sys.exit("Every --ids value must look like BP-XXXXXX (Crockford base32).")
    if args.api:
        if not args.coop_key:
            sys.exit("--api needs --coop-key (or BUNKARPRINT_COOP_KEY)")
        ids += fetch_piece_ids(args.api, args.coop_key)
    ids += [new_piece_id() for _ in range(args.new)]
    if not ids:
        sys.exit("No piece IDs. Pass --ids, --new N or --api/--coop-key.")
    Path(args.out).write_bytes(sheet_pdf([(pid, tag_url(args.app_url, pid)) for pid in ids]))
    print(f"Wrote {args.out}: {len(ids)} tag(s), {-(-len(ids) // 8)} page(s). Print at 100% (actual size).")


if __name__ == "__main__":
    main()
