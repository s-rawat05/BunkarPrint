# Method

BunkarPrint identifies one specific piece of cloth from the random micro-structure of its threads (slubs,
fibre ends, tiny positional wander of each thread), as seen through a fixed window in a tag attached to
the cloth. All parameters live in `services/api/app/config.py` (`VisionParams`) and
`services/api/app/thresholds.json`. Every function is unit-tested in `services/api/tests/`.

## 1. The tag

A printable 45 × 70 mm label (`app/tags_pdf.py`, same geometry as the detector in `app/vision/tag.py`):

| Element | Size / position |
|---|---|
| QR code (`https://<app>/v/<piece_id>`, error correction M) | 20 × 20 mm, centred near the top |
| Cloth window (cut out) | 20 × 20 mm at (12.5, 38) mm |
| ArUco markers `DICT_4X4_50`, ids 0–3 | 6 mm, diagonally outside the window corners, 1 mm gap |
| Piece ID text, instructions, cut marks, 20 mm scale bar (A4 page) | — |

All 16 marker corners map to a canonical frame where the window spans `[0, 1024]²`, so the homography
is fitted on 16 well-spread points. On rendered tags under ±15° tilt and any rotation, the recovered
window corners land within **3 px** of ground truth (`tests/test_tag.py`).

The tag can be copied. That is expected: a copy only moves a valid ID onto cloth that won't match.

## 2. Pipeline

| Step | What happens | Parameters |
|---|---|---|
| Load | Sniff type from magic bytes (JPEG/PNG/HEIC); reject > 12 MB or > 60 MP; apply EXIF orientation; **rebuild from raw pixels (drops EXIF/GPS/XMP/ICC)**; long side ≤ 3,000 px | `loader.py` |
| Tag | ArUco ids 0–3 (sub-pixel corners); QR via WeChat detector, classic detector as fallback; homography (16 points); warp the window to 1,024², with anti-alias blur when shrinking > 1.3× | `tag.py` |
| Quality gates | pixel density: window side ≥ 500 px in the photo · perspective: top/bottom, left/right and width/height ratios in 0.6–1.6 · sharpness ≥ 60 · glare ≤ 2 % pixels ≥ 250 · darkness ≤ 5 % pixels ≤ 5 | `quality.py` |
| Preprocess | gray → CLAHE (clip 2.0, 8×8) → high-pass (minus Gaussian σ = 15) → robust 0.5–99.5 % normalisation → crop 6 % margin (drops the cut edge) | `preprocess.py` |
| Features | SIFT, 4,000 features, contrastThreshold 0.02 → RootSIFT (L1 + sqrt); stored as compressed `.npz` (keypoints float32, descriptors float16); `fp_sha256` = SHA-256 of the concatenated feature files | `features.py` |
| Match | brute-force L2 kNN (k = 2) → Lowe ratio 0.8 → **displacement gate 60 px** (images are already rectified, so true matches barely move) → MAGSAC++ homography (4 px) → score = inliers; best of the enrolment captures | `match.py` |
| Decide | `authentic` if inliers ≥ T_accept (40) · `mismatch` if < T_reject (15) · otherwise `inconclusive`. Defaults are placeholders until a real evaluation rewrites `thresholds.json`. | `match.py`, `thresholds.json` |
| Evidence | side-by-side window crops with green inlier lines; log-magnitude FFT | `viz.py` |
| Regularity (experimental) | see §4 | `regularity.py` |

**Calibration note: sharpness.** Plain variance-of-Laplacian depends on the cloth's colour and contrast:
in our synthetic sweep a sharp black silk scored about 6 while a sharp pale weave scored about 230. We
therefore resize the window to 512 px and apply the same CLAHE before taking the variance. With that, every
sharp synthetic capture stayed above about 370, and the value fell below 60 near a Gaussian blur of
σ ≈ 3 px. That is where genuine matching collapses (σ 2 → 444–1,055 inliers, σ 3 → 5–47, σ 4 → 0).
Re-check this on real photos.

**Enrolment** requires three photos that pass every gate, show at least 200 keypoints and match each
other pairwise (≥ T_accept). If they don't, the API names the photo to retake. On success it signs:

```json
{"cooperative_id":"…","enrolled_at":"2026-12-27T10:00:05Z","fp_sha256":"…","piece_id":"BP-7K3Q9X","product_type":"saree","v":1,"weaver_id":"…"}
```

This is canonical JSON (sorted keys, no whitespace, UTF-8), signed with Ed25519 and encoded base64url
without padding. The browser rebuilds the same bytes and checks the signature with `@noble/ed25519`
against the public key baked into the build. **The certificate says who registered the piece; only the
cloth match says this is that piece.**

## 3. Clone Radar

Every verification is stored (piece ID, verdict, scores, optional typed city, salted daily client
hash, photo SHA-256). When one piece ID collects **≥ 2 mismatches from distinct photos**, the API
creates or updates a `tag_cloned` alert (count, cities, first/last seen, verification IDs) and sets the
piece to `flagged`. The public page then shows a red banner. A re-submitted identical photo counts once.
Test traffic (`X-Test-Run: 1`) never flags a real piece.

## 4. Weave regularity (EXPERIMENTAL, not validated)

The idea: a power loom places threads with machine regularity, while hand weaving wanders. On the
preprocessed crop (Hann-windowed FFT, DC and periods longer than 1/6 of the crop removed):

- **Spectral concentration:** power within ±2 bins of the 8 strongest peaks ÷ total power.
- **Peak FWHM:** mean full width at half maximum of those peaks.
- **Period CV:** the thread period is estimated in 16 horizontal and 16 vertical strips from the first
  autocorrelation peak; this is the coefficient of variation across strips.
- **Index** = 100 × (0.4 c + 0.3 s + 0.3 v), with c, s, v clipped and normalised (constants in the code).
  The constants were set so that synthetic textures with 2–20 % thread jitter spread across the range.
  **They are not fitted to real cloth.**

The UI shows a "Machine-like / Mixed / Hand-like" label only if `thresholds.json` holds a calibration
from a *real* evaluation: at least 20 labelled swatches, swatch-grouped 5-fold cross-validation, and a
lower bound of the Wilson 95 % CI above 0.6. Otherwise it shows the raw index with an *Experimental —
not validated* badge. On synthetic data the separation is easy (99 % CV accuracy), which by construction
says nothing about real looms.

## 5. Evaluation protocol

`eval/run_eval.py` (real) or `--synthetic`:

- Phone A: three enrolment photos per swatch. Phone B: three test photos (daylight, tube light, flash).
- Each test photo is scored against every enrolled swatch, exactly as `POST /verify` scores it.
  Genuine = same swatch. Impostor = any other swatch. **Same-bolt** pairs (two cuts from one bolt; in the
  synthetic set, identical weave parameters with a different seed) are also reported separately.
- Photos that fail a quality gate count as rejected captures and are excluded from FAR/FRR.
- Reported: ROC, EER, FRR at FAR = 0, FAR/FRR/inconclusive at the thresholds, all as **k/n**; the
  one-sided 95 % Clopper–Pearson upper bound on FAR (≈ rule of three when k = 0); results by lighting;
  a QR-only baseline (accepts 100 % of copied tags, by construction).
- Threshold rule (real data only): T_reject = max impostor score + 1, T_accept = T_reject + 10, with
  floors of 10 and 25. Synthetic runs never change the production thresholds.
- Caveat: impostor comparisons reuse photos, so they are not independent and the bound is optimistic.

**Synthetic results so far** (README and `/about`): 30 generated swatches, 0/2,610 false accepts and
0/90 false rejects at 40/15. The highest impostor score was 14 and the lowest genuine score 2,371.
**This is the expected outcome for a generator that renders the same cloth identically every time.** It
checks that the pipeline is wired correctly. It is **not** an accuracy claim. Real cloth adds 3-D thread
relief, sheen that changes with light direction, stretching, lint and focus problems, so expect a much
smaller margin.

## 6. Prior art

| Work | Relation |
|---|---|
| Toreini et al., *Texture to the Rescue: Practical Paper Fingerprinting based on Texture Patterns* (2017), [eprints.whiterose.ac.uk/116192](https://eprints.whiterose.ac.uk/id/eprint/116192/) | Shows that a commodity camera can fingerprint paper from its texture. Our core idea, texture as an unclonable identifier, is theirs; we apply it to woven cloth through a rectifying tag. |
| US Patent 11,210,495, micro-texture authentication incl. clothing, [USPTO PDF](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11210495) | Patented micro-texture authentication that covers garments. We do not claim novelty of texture authentication. This is a hackathon prototype; any commercial use would need freedom-to-operate review. |
| Berenguel Centeno et al., *Identity Document and banknote security forensics: a survey* (2019), [arXiv:1910.08993](https://arxiv.org/pdf/1910.08993): smartphone cameras struggle to get consistent images "due to the uncontrolled nature of the ambient light" | Motivates our tag (fixed scale and geometry), the quality gates, the lighting-wise evaluation and the "inconclusive" band. |
| Kim et al., *Revisiting silk: a lens-free optical physical unclonable function*, *Nature Communications* (2022), [doi](https://www.nature.com/articles/s41467-021-27278-5) | Silk's random fibres diffract light into unique, unclonable spot patterns, read without a lens or a coherent light source. Our approach differs: a phone photo of the cloth *surface* through a tag window, and we have not yet shown comparable robustness. |

**What we add:** a phone-only enrol/verify workflow for GI handloom built around a cheap printable tag;
copied-tag (clone) detection as a first-class verdict; Clone Radar, which turns attempted copies into
alerts; signed, browser-verifiable provenance; and an experimental weave-regularity score.

## 7. Threat model

| Threat | Effect today | Mitigation status |
|---|---|---|
| **Copied tag** (photocopy or scanned QR printed onto a fake) | Tag reads fine, the cloth doesn't match → **MISMATCH**; two such photos → Clone Radar flags the ID publicly | **Mitigated**: this is what the system is built for |
| **Forged QR pointing to a lookalike domain** | The fake site can say anything | **Partly mitigated.** The API warns when a scanned QR's host differs from the official app URL, and certificates are signed with a key whose public half is built into the official app. A shopper who never opens the official app is not protected. |
| **Tag moved to another part of the same cloth** | Window shows different threads → **MISMATCH**: a false alarm, not a false accept | Safe failure. Real labels must be stitched so moving them leaves damage. |
| **Tag removed and re-attached** | If put back exactly, it still matches; if not, MISMATCH | Physical tamper-evidence (stitching, security thread) is future work; the paper demo tag gives none. |
| **Photo of a photo / high-quality print of the enrolled cloth** | Might match: SIFT sees texture, not depth | **Not mitigated.** Possible future checks: flash/no-flash pair, moiré, live camera with small movement. |
| **Fake cloth enrolled by a dishonest party** | The certificate only proves who signed it | Out of scope technically. Trust rests on the cooperative's key and its GI-authorised status; keys can be revoked. |
| **Replay of an old genuine photo** | Would match | Not mitigated (photos aren't bound to a time or device). Clone Radar still logs where checks happen. |
| **Server compromise / key theft** | Attacker can sign certificates | Key only in host secrets; rotate the key and re-sign. Hardware-backed keys are future work. |
| **Denial of service / scraping** | — | Rate limits per salted client hash; uploads capped at 12 MB and 60 MP. |

## 8. Known limitations

The paper tag is pinned on for the demo. The evaluation is small or synthetic. Lighting and phone
differences, and silk stretching, can push a genuine piece into *inconclusive*. Free-tier servers sleep.
The regularity score is unvalidated. Reasons from the server are in English; the Hindi UI translates
known messages and shows unknown ones as sent.
