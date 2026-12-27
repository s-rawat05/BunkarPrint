# Architecture

## System

```mermaid
flowchart LR
  subgraph Client["Phone / laptop browser"]
    WEB["Next.js 16 PWA<br/>EN + HI, glass UI"]
    NOBLE["@noble/ed25519<br/>checks certificates locally"]
  end
  subgraph Vercel
    WEB
  end
  subgraph Space["Hugging Face Space (Docker, :7860)"]
    API["FastAPI /api/v1<br/>slowapi rate limits · JSON logs"]
    VISION["app/vision<br/>tag → rectify → quality → preprocess<br/>→ RootSIFT → match → regularity → viz"]
    SIGN["Ed25519 signer<br/>(SIGNING_PRIVATE_KEY)"]
    RADAR["Clone Radar"]
    API --> VISION & SIGN & RADAR
  end
  subgraph Supabase
    PG[("Postgres (Alembic)")]
    S1[("bucket: captures (private)")]
    S2[("bucket: features (private)")]
  end
  WEB -- "multipart photo / JSON" --> API
  WEB -. "public key baked at build" .-> NOBLE
  API --> PG
  API -- "upload / signed URLs" --> S1 & S2
```

![System diagram](diagrams/system.svg)

## Enrolment (cooperative)

```mermaid
sequenceDiagram
  autonumber
  actor Coop as Cooperative (console)
  participant API as FastAPI
  participant CV as Vision pipeline
  participant DB as Postgres
  participant ST as Storage
  Coop->>API: POST /pieces (weaver, details[, pre-printed ID])
  API->>DB: insert piece (draft)
  API-->>Coop: id + tag PDF URL
  Note over Coop: print tag at 100 %, cut window,<br/>attach flat on the cloth
  loop three photos
    Coop->>API: POST /pieces/{id}/captures (photo)
    API->>CV: strip EXIF → find tag → rectify → quality gates → RootSIFT
    CV-->>API: quality report, keypoints
    API->>ST: photo (no EXIF), window crop, features.npz
    API->>DB: enrollment_capture
    API-->>Coop: accepted? + checks + consistency with earlier photos
  end
  Coop->>API: POST /pieces/{id}/finalize
  API->>CV: pairwise match of the captures (all ≥ T_accept?)
  API->>API: fp_sha256 = SHA-256(feature files) · sign canonical JSON (Ed25519)
  API->>DB: piece active, cert_json, cert_sig
  API-->>Coop: certificate + signature (printable card)
```

![Enrolment sequence](diagrams/enroll.svg)

## Verification (anyone)

```mermaid
sequenceDiagram
  autonumber
  actor User as Shopper
  participant Web as Browser
  participant API as FastAPI
  participant CV as Vision pipeline
  participant DB as Postgres
  User->>Web: scan QR → /v/BP-XXXXXX
  Web->>API: GET /pieces/{id}
  API-->>Web: provenance + certificate + signature
  Web->>Web: verify Ed25519 signature in the browser
  User->>Web: photograph the window (/verify?piece=…)
  Web->>API: POST /verify (photo, piece_id, city?)
  API->>CV: tag + QR → rectify → quality → RootSIFT
  API->>DB: look up piece, load enrolled features
  API->>CV: match against each enrolment capture (max inliers)
  CV-->>API: inliers → authentic / inconclusive / mismatch
  API->>CV: regularity (experimental) + visualisations
  API->>DB: log verification (salted client hash, no IP)
  alt mismatch
    API->>DB: Clone Radar — ≥ 2 mismatches from distinct photos → alert + flag piece
  end
  API-->>Web: verdict, reasons, evidence URLs, timings
  Web-->>User: /result/{id}
```

![Verification sequence](diagrams/verify.svg)

## Data model

| Table | Key columns |
|---|---|
| `cooperatives` | id, name, district, gi_authorised_user_no, api_key_prefix, api_key_hash (argon2), is_demo |
| `weavers` | id, cooperative_id, display_name, cluster, locality, craft, years_experience, consent_public, is_demo |
| `pieces` | id `BP-XXXXXX` (Crockford base32), weaver_id, title, product_type, motif, yarn, loom_type, days_on_loom, status (draft/active/flagged/revoked), cert_json, cert_sig, fp_sha256, enrolled_at, is_demo, is_test |
| `enrollment_captures` | id, piece_id, image_path, canonical_path, features_path, n_keypoints, sharpness, quality (incl. `synthetic`) |
| `verifications` | id, piece_id, verdict, inliers, inlier_ratio, regularity, viz_path, fft_path, reasons, details, city, is_test, client_hash, image_sha256 |
| `alerts` | id, piece_id, type (`tag_cloned`), details (count, cities, timeline), resolved |

Index `ix_verifications_piece_created (piece_id, created_at)`. Additions to the brief's schema:
`api_key_prefix` (lets us find the cooperative without storing keys), `canonical_path` (evidence images),
`is_test` on pieces, and `reasons`/`details`/`image_sha256`/`fft_path` on verifications (so a result page
can be re-rendered, and Clone Radar can count *distinct* photos).

## Hosting choice

The figures below come from the providers' documentation, checked on 27 Dec 2026. Re-check them before
relying on them, because free tiers change.

| Option | Free tier (documented) | Verdict for the API |
|---|---|---|
| **Hugging Face Spaces, Docker, CPU Basic** | 2 vCPU, 16 GB RAM, 50 GB non-persistent disk. Sleeps after **48 h** without traffic and wakes on the next visit ([docs](https://huggingface.co/docs/hub/main/spaces-gpus)). | **Chosen.** OpenCV + SIFT on 3,000 px photos needs real CPU: about 0.9 s server time per verification in our container test. Some forum posts report quota limits on new free accounts ([example](https://discuss.huggingface.co/t/free-cpu-basic-quota-is-0-on-new-account/180764)); if you hit that, use Render. |
| Render, Docker, Free | 512 MB RAM, 0.1 CPU. Spins down after **15 min** idle and takes about a minute to wake. 750 instance-hours a month; local files lost on spin-down ([docs](https://render.com/docs/free)). | **Fallback.** It works, but 0.1 CPU makes a verification take many seconds. |
| Supabase, Free | 500 MB database, 1 GB file storage, paused after **1 week** of inactivity ([pricing](https://supabase.com/pricing)). | **Chosen** for Postgres and private storage. Measured locally: about 1.9 MB per enrolment capture (photo 0.9 + window 0.2 + features 0.8 MB, so about 5.7 MB per piece) and about 1.2 MB of evidence images per verification. 1 GB therefore holds only about 170 demo pieces; see JURY_QA Q13 for how to shrink this. |
| Vercel, Hobby | Static/PPR Next.js, auto-deploy from GitHub. | **Chosen** for the web app. |

**Cold starts.** A sleeping Space takes about a minute to start. Open the API's `/api/v1/health` about
five minutes before judging (also noted in [DEMO_SCRIPT.md](DEMO_SCRIPT.md)). The web app shows "the
server may be waking up" instead of failing silently. A Supabase project paused after a week of
inactivity must be resumed from its dashboard.

## Security and privacy

- **Secrets:** only in host settings (Space secrets, Vercel env). `.env*` is gitignored and `.env.example`
  holds placeholders. The Supabase service-role key exists only on the backend.
- **Storage:** both buckets are private; the browser only ever gets short-lived signed URLs.
- **Photos:** every upload is decoded, auto-oriented and rebuilt from raw pixels, so EXIF, GPS, XMP and
  ICC data are dropped before anything is stored (`app/vision/loader.py`, tested). For verifications we
  keep only the evidence images (window crop with match lines, FFT), not the verifier's full photo.
- **No personal data from verifiers.** City is optional and typed by the user. Rate limiting uses
  `sha256(salt | UTC date | IP)`, so the hash rotates daily and no IP is stored.
- **Cooperative keys** are shown once and stored only as argon2 hashes (`bpk_<prefix>_<secret>`).
- **CORS** is limited to the frontend origin(s). Limits: `/verify` 20 per minute and `/lab/*` 10 per
  minute per client hash.
- **Test traffic:** requests with `X-Test-Run: 1` are stored as `is_test`. They are excluded from public
  stats and can never flag a real piece.
