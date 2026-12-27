# BunkarPrint

> **Every handwoven piece already has a fingerprint.**

[![CI](https://github.com/s-rawat05/BunkarPrint/actions/workflows/ci.yml/badge.svg)](https://github.com/s-rawat05/BunkarPrint/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-green)
Built for **Hack Uttar Pradesh 2026 · ODOP & Cultural Heritage Tech**

BunkarPrint verifies handloom cloth by its own thread-level texture, photographed with an ordinary phone
through a window in a printed tag. A copied QR tag stuck on a fake still scans, but the cloth underneath
doesn't match, and every copy that is tried gets logged.

| | |
|---|---|
| **Live app** | <https://bunkarprint.vercel.app> (web app live; verification goes live once the API is deployed — see [docs/DEPLOY.md](docs/DEPLOY.md)) |
| **API docs (OpenAPI)** | _`<api-url>/docs` once the API is deployed_ |
| **Demo video script** | [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) |
| **Abstract** | [docs/ABSTRACT.md](docs/ABSTRACT.md) · [PDF](docs/ABSTRACT.pdf) |

![BunkarPrint demo: landing page, cooperative console, then a genuine photo verifying as AUTHENTIC and a copied tag as MISMATCH](docs/demo.gif)

---

## The problem

Fake "Banarasi" handloom — machine-made copies — is sold as genuine, and buyers can't tell.

- A Varanasi master weaver quoted by **The Wire** estimates that "barely 25% of the industry has handloom weavers now", and another weaver says a power loom makes "3-4 saris in just one day" where one sari takes "10 days … by hand". The same weaver adds: "Most people cannot tell the products apart." ([The Wire, 21 Nov 2023](https://thewire.in/politics/rights/varanasi-muslim-silk-weavers-mechanisation-communalism))
- Varanasi weavers told **National Herald** that a genuine handloom Banarasi silk sari "would cost four to five times more" than the fakes. ([National Herald, 18 Oct 2021](https://www.nationalheraldindia.com/amp/story/india/attack-on-traditional-skill-varanasi-weavers-stare-at-a-dead-end))
- A **TERI** opinion piece: "Most powerloom owners have been producing cheap imitation products in large numbers … with computerised designs." ([TERI, 21 Dec 2012](https://www.teriin.org/opinion/restore-glory-banarasi-sari))

These are the speakers' own estimates, not official statistics. Exact quotes are in [docs/SOURCES.md](docs/SOURCES.md).

## The insight

Most anti-counterfeit pitches put a QR code, or a blockchain record behind one, on the product. But a QR
code is only a printed label: **copy it onto a fake and it still scans as genuine.** Handwoven cloth
carries tiny random irregularities in its threads and fibres that nobody can reproduce on purpose. *The
imperfection is the signature.*

## How it works

1. **Enrol.** A weavers' cooperative pins (in real use: stitches) a printed tag on the cloth. The tag has a
   QR code and a 20 × 20 mm cut-out window framed by four ArUco markers. Three phone photos through the
   window become a texture fingerprint (SIFT/RootSIFT), and the API issues an **Ed25519-signed certificate**.
2. **Verify.** Anyone scans the QR and photographs the same window. The photo is rectified, quality-checked
   and matched against the enrolled fingerprint:
   - **AUTHENTIC**: the cloth matches.
   - **MISMATCH**: the tag is genuine, the cloth isn't. A copied tag has been moved onto other cloth, which a
     QR-only system can never detect.
   - **INCONCLUSIVE**: not enough detail; retake.
   - **NO RECORD**: unknown or forged tag.
3. **Clone Radar.** Every MISMATCH is logged. When a tag fails on different cloth twice, the piece is
   flagged, the cooperative gets an alert, and the public page warns: *"Copies of this tag are
   circulating — verify the cloth, not the QR."*

The browser re-checks the certificate signature itself. **The certificate proves who registered the
piece; only the cloth match proves this is that piece.** An experimental weave-regularity score
(FFT + autocorrelation) shows how machine-regular a weave looks; it is labelled *Experimental — not
validated* until real labelled data validates it.

Full method, parameters, prior art and threat model: [docs/METHOD.md](docs/METHOD.md).

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone browser (PWA, EN/HI)"]
    V["/verify · /v/[id] · /result/[id]"]
    C["/console (cooperative)"]
    L["/lab · /about"]
  end
  subgraph Vercel["Vercel — Next.js 16"]
    V & C & L
  end
  subgraph HF["Hugging Face Space — FastAPI (Docker)"]
    API["REST /api/v1"] --> CV["Vision pipeline<br/>ArUco + QR → rectify → quality gates<br/>CLAHE/high-pass → RootSIFT → MAGSAC"]
    API --> SIG["Ed25519 signer"]
    API --> RADAR["Clone Radar"]
  end
  subgraph SB["Supabase"]
    PG[("Postgres<br/>pieces · captures · verifications · alerts")]
    ST[("Private buckets<br/>captures · features")]
  end
  Phone -- "HTTPS (photos, JSON)" --> API
  API --> PG
  API -- "signed URLs only" --> ST
```

More diagrams (enrol and verify sequences): [docs/architecture.md](docs/architecture.md).

## Results

Every number below is generated by [`eval/run_eval.py`](eval/run_eval.py) and copied in by
`scripts/update_readme_metrics.py`. **Nothing is typed by hand.**

<!-- METRICS:START -->
### Real photographs

**Not yet measured — see [eval/COLLECT_GUIDE.md](eval/COLLECT_GUIDE.md).** No accuracy claim is made until the team's photographed swatches are evaluated.


### Synthetic benchmark (procedurally generated textures — *not* evidence of real-world accuracy)

| Metric | Value |
|---|---|
| Swatches / test photos | 30 / 90 (rejected by quality gates: 0) |
| Comparisons (genuine / impostor / same-bolt) | 90 / 2574 / 36 |
| Thresholds (T_accept / T_reject) | 40 / 15 |
| False accepts (FAR) | 0/2610 (0.0%) |
| 95% upper bound on FAR | 0.11% |
| False rejects (FRR) at T_accept | 0/90 (0.0%) |
| Inconclusive (genuine) | 0/90 (0.0%) |
| Equal error rate | 0.00% |
| FRR at FAR = 0 | 0.00% |
| Same-bolt impostors accepted | 0/36 (0.0%) |
| QR-only baseline: copied tags accepted | 100% |

<sub>Generated 2026-12-27T18:36:56Z at commit `c68bf3a` by `eval/run_eval.py`. Thresholds: current thresholds.json (source: default); synthetic runs never change production thresholds. The rule would suggest T_accept=25, T_reject=15.</sub>
<!-- METRICS:END -->

To measure on real cloth, follow [eval/COLLECT_GUIDE.md](eval/COLLECT_GUIDE.md) and run `make eval`.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), Motion, lucide-react, next-intl (English + Hindi), PWA manifest + service worker, @noble/ed25519 |
| Backend | Python 3.11, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2 + Alembic, psycopg 3, slowapi, argon2-cffi |
| Vision | OpenCV (contrib, headless): ArUco, WeChat QR, SIFT, MAGSAC++; NumPy, scikit-image, Pillow + pillow-heif |
| Trust | `cryptography` Ed25519 certificates over canonical JSON; argon2-hashed cooperative keys |
| Data | Supabase Postgres + private Storage buckets (signed URLs only) |
| Hosting | Vercel (web), Hugging Face Spaces Docker (API), Render as fallback |
| Quality | pytest (76 tests), Vitest (42), Playwright end-to-end (8), GitHub Actions |

## Run it locally

**With Docker (everything):**

```bash
docker compose up --build
```

Then open <http://localhost:3000> (API docs at <http://localhost:8000/docs>), and seed the demo cooperative:

```bash
python scripts/seed_demo.py --api http://localhost:8000 --admin-key dev-admin-key
```

**Without Docker** (Python 3.11 with [uv](https://docs.astral.sh/uv/), Node 22, a Postgres or just SQLite):

```bash
make setup
make api      # http://localhost:8000
make web      # http://localhost:3000
make test     # pytest + typecheck + lint + vitest
```

Print tags with `python scripts/make_tag_sheet.py --new 8 -o tags.pdf` (8 per A4, print at 100 %).
Try the pipeline from the command line: `python -m app.vision.cli compare a.jpg b.jpg --viz out.png`
(run inside `services/api`).

## Repository layout

```
apps/web/        Next.js frontend: verify flow, cooperative console, lab, method & results
services/api/    FastAPI backend and the computer-vision pipeline (app/vision/*)
eval/            Evaluation harness (real + synthetic), collection guide, results JSON, plots
scripts/         Tag sheets, demo seeding, smoke test, synthetic photos, README metrics, assets
docs/            Abstract, architecture, method, demo script, jury Q&A, deploy guide, wireframes
data/            Real swatch photos stay local (gitignored); small synthetic samples only
```

## Limitations (honest)

- **No real-cloth accuracy claim yet.** The only results so far come from synthetic textures. Real
  numbers need the team's photographed swatches ([eval/COLLECT_GUIDE.md](eval/COLLECT_GUIDE.md)).
- The demo tag is paper and pinned on; in real use it must be stitched on so moving it leaves damage.
- Lighting and phone differences, and stretching of silk, can push a genuine piece to *inconclusive*.
- A tag moved to another spot on the *same* cloth reads as a mismatch (safe, but a false alarm).
- Photo-of-a-photo and high-quality prints are not detected; trust in a certificate rests on the
  cooperative that signed it.
- Free-tier servers sleep: warm the API up before a demo.
- The weave-regularity score is experimental and unvalidated.

Threats and mitigations in detail: [docs/METHOD.md#threat-model](docs/METHOD.md#threat-model).

## Roadmap

1. Collect the 25-swatch real dataset and publish measured FAR/FRR with confidence bounds.
2. Stitched, tamper-evident woven labels with the window, produced with a cooperative.
3. Live camera guidance (marker detection in the browser) to cut retakes.
4. Pilot with one GI-authorised Banarasi cooperative; then chikankari (Lucknow) and Bhadohi carpets.
5. Validate or drop the regularity score with labelled handloom/powerloom samples.

## Team

| Name | Role |
|---|---|
| _Team member 1_ | _role_ |
| _Team member 2_ | _role_ |
| _Team member 3_ | _role_ |
| _Team member 4_ | _role_ |

## AI assistance

Large parts of the code and documentation were written with the help of an AI coding assistant (Claude),
directed and reviewed by the team; commits carry a `Co-Authored-By` trailer. Check the hackathon's rules
on AI use and declare it as they require. The team is responsible for understanding and defending every
part — start with [docs/JURY_QA.md](docs/JURY_QA.md).

## Credits & Licenses

**Frameworks and libraries:** Next.js (MIT) · React (MIT) · Tailwind CSS (MIT) · shadcn/ui (MIT) · Base UI
(MIT) · Motion (MIT) · lucide-react (ISC) · next-intl (MIT) · @noble/ed25519 (MIT) · tw-animate-css (MIT) ·
FastAPI (MIT) · Uvicorn (BSD-3) · Pydantic (MIT) · SQLAlchemy (MIT) · Alembic (MIT) · psycopg (LGPL-3.0) ·
OpenCV / opencv-contrib-python-headless (Apache-2.0) · NumPy (BSD-3) · SciPy (BSD-3) · scikit-image (BSD-3) ·
Pillow (MIT-CMU) · pillow-heif (BSD-3) · cryptography (Apache-2.0 / BSD) · ReportLab (BSD) · qrcode (BSD) ·
slowapi (MIT) · argon2-cffi (MIT) · supabase-py (MIT) · httpx (BSD-3) · Matplotlib (PSF-based) ·
Playwright (Apache-2.0) · Vitest (MIT) · Testing Library (MIT) · pypdfium2 (Apache-2.0 / BSD-3) ·
Mermaid CLI (MIT).

**Fonts:** Satoshi by Indian Type Foundry (ITF Free Font License, downloaded from
[Fontshare](https://www.fontshare.com/fonts/satoshi) at build time, not redistributed in this repo) ·
Plus Jakarta Sans (OFL-1.1) · Noto Sans Devanagari (OFL-1.1), both via Fontsource (MIT).

**Images:** the background and the hero cut-out are generated by
[`scripts/make_assets.py`](scripts/make_assets.py) (illustrations, not photographs). Re-run it after adding
`assets/bg.jpg` / `assets/hero.jpg` to use the team's own photos. No third-party photos are included. The
UI took style cues from a third-party dashboard concept, kept locally only ([docs/inspo](docs/inspo/README.md)).

**Data:** no third-party datasets. Synthetic test textures are generated by
[`services/api/app/vision/synth.py`](services/api/app/vision/synth.py) and always labelled as such. Demo
weavers are fictional "Sample profile" records in "Demo Cooperative (sample data)".

**Prior art** that this work builds on is cited in [docs/METHOD.md](docs/METHOD.md#prior-art).

## License

MIT — see [LICENSE](LICENSE).
