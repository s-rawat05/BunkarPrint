# BunkarPrint: phone-based cloth fingerprints against copied handloom tags

*Hack Uttar Pradesh 2026 · Track: ODOP & Cultural Heritage Tech · Team: \<team name\>*

**Tagline:** Every handwoven piece already has a fingerprint.

## 1. Problem

Banarasi silk is Varanasi's best-known handloom, but machine-made copies are sold as genuine. A Varanasi
master weaver quoted by *The Wire* estimates that "barely 25% of the industry has handloom weavers
now". Another says a power loom makes "3-4 saris in just one day" where one sari takes "10 days … by
hand", and that "most people cannot tell the products apart" (The Wire, 21 Nov 2023). Weavers told
*National Herald* that a genuine handloom Banarasi sari "would cost four to five times more" than the
fakes (18 Oct 2021). TERI notes that powerloom owners mass-produce "cheap imitation products … with
computerised designs" (2012). These are the speakers' estimates, not official statistics.

The usual technical answer, a QR code or a blockchain record behind one, authenticates a *label*. A
photocopied label on a fake still scans as genuine.

## 2. Users

- **Buyers** in shops, at exhibitions or online, who want to check a piece with the phone they already own.
- **Weavers' cooperatives and GI-authorised users**, who want their provenance to stop being borrowed
  by copies and want to know where copies of their tags appear.
- **Inspectors and retailers** who need a quick, explainable check.

## 3. Insight

Handwoven cloth carries tiny random irregularities in every thread (wander, slubs, fibre ends) that nobody
can reproduce on purpose. *The imperfection is the signature.* If we can photograph the **same patch**
of cloth reliably with any phone, that patch identifies the piece, and a copied tag gives itself away
because it sits on the wrong cloth.

## 4. Solution

A printed tag carries a QR code and a 20 × 20 mm cut-out window framed by four ArUco markers.

- **Enrol (cooperative):** three phone photos through the window → rectified, quality-checked texture →
  RootSIFT fingerprint → **Ed25519-signed certificate** (who registered it, which weaver, when, and a
  hash of the fingerprint).
- **Verify (anyone):** scan the QR and photograph the window. Verdicts: **AUTHENTIC** (cloth matches),
  **MISMATCH** (genuine tag, different cloth: a copied tag), **INCONCLUSIVE** (retake), **NO RECORD**
  (unknown or forged tag). The browser re-checks the signature itself.
- **Clone Radar:** every mismatch is logged. Two failed attempts from different photos flag the tag, alert
  the cooperative, and put a public warning on the piece's page.
- **Experimental:** a weave-regularity score (FFT and autocorrelation) of how machine-regular the weave
  looks, clearly labelled unvalidated.

The web app (English and Hindi, installable as a PWA) has a phone-first verify flow, a cooperative
console (register with live photo-quality feedback, print tags, see alerts), a lab where judges can
compare any photos or generate labelled synthetic pairs, and a Method & Results page.

## 5. Architecture

Next.js 16 frontend on Vercel. FastAPI backend in Docker on a Hugging Face Space (2 vCPU free tier):
OpenCV (ArUco, WeChat QR, SIFT, MAGSAC++), NumPy and scikit-image for vision; SQLAlchemy and Alembic on
Supabase Postgres; private Supabase Storage buckets served only through signed URLs; Ed25519 via
`cryptography`, checked in the browser with `@noble/ed25519`. Pipeline: strip EXIF → detect markers and
QR → homography to a 1,024 px window → quality gates (sharpness, glare, darkness, pixel density,
perspective) → CLAHE + high-pass → 4,000 SIFT features (RootSIFT) → ratio test, 60 px displacement
gate, MAGSAC homography → inlier count vs. thresholds. Server time is about 0.9 s per verification in
our container test. Full detail: `docs/METHOD.md`, `docs/architecture.md`.

## 6. Evaluation plan and results

**Protocol** (`eval/run_eval.py`): ≥ 25 fabric swatches including ≥ 5 same-bolt pairs (the hardest
impostors), the printed tag attached, 3 enrolment photos on phone A and 3 test photos on phone B (daylight,
tube light, flash). Every test photo is scored against every enrolled swatch. We report ROC, EER, FRR at
FAR = 0, FAR/FRR/inconclusive as k/n at the chosen thresholds, a one-sided 95 % upper bound on FAR, results
per lighting condition, same-bolt results separately, and a QR-only baseline. Thresholds are chosen from
the data and written to the server; nothing is typed by hand.

**Real cloth: not yet measured.** Photo collection follows `eval/COLLECT_GUIDE.md`.

**Synthetic benchmark** (procedurally generated weaves and simulated phone captures; *not* evidence of
real-world accuracy), from `eval/results_synthetic.json`:

| | Value |
|---|---|
| Swatches / test photos | 30 / 90 (6 same-design pairs) |
| Comparisons: genuine / impostor / same-design | 90 / 2,574 / 36 |
| False accepts at T_accept = 40 | 0 / 2,610 (95 % upper bound 0.11 %) |
| False rejects at T_accept = 40 | 0 / 90 |
| Same-design impostors accepted | 0 / 36 (95 % upper bound 8 %) |
| Highest impostor score / lowest genuine score | 14 / 2,371 inliers |
| QR-only baseline: copied tags accepted | 100 % (by construction) |

The wide synthetic margin mainly shows the pipeline is correct. Real cloth adds 3-D relief, sheen,
stretching and focus problems, so we expect a much smaller margin and will report whatever we measure.

## 7. Impact and adoption path

1. **Pilot:** one Varanasi weavers' cooperative or GI-authorised user of "Banaras Brocades and Sarees";
   enrol new pieces at the loom (about two minutes per piece).
2. **Tamper-evident label:** replace the paper tag with a stitched woven label that keeps the window.
3. **Buyers:** QR → page → photo; no app install (PWA), Hindi by default where the phone prefers it.
4. **Extend to other ODOP products** with a visible micro-structure: Lucknow chikankari (thread work),
   Bhadohi carpets (knot structure), and possibly Moradabad brass (tool marks; needs testing).

Clone Radar gives cooperatives something QR schemes cannot: evidence of *where* their tags are being
copied.

## 8. Feasibility and cost

- **Tag:** a black-and-white print, 8 per A4 sheet; the per-tag cost should be well under a rupee (check
  local print prices). A stitched woven label costs more and needs quotes.
- **Compute:** about 1 s of CPU per verification. Matching is 1:1 (the QR names the piece), so cost does
  not grow with the number of pieces.
- **Storage** is the main cost: measured about 5.7 MB per enrolled piece and 1.2 MB per verification as
  built, reducible about 3× (drop raw photos after enrolment, JPEG evidence, fewer keypoints).
- **Hosting:** runs on free tiers (Vercel, Hugging Face Space, Supabase); free servers sleep and need a
  warm-up before demos.

## 9. Limitations

No real-cloth accuracy yet. The paper demo tag is not tamper-evident. Lighting and phone differences and
silk stretching can cause inconclusive results. A tag moved on the same cloth causes a false alarm. A
high-quality print of the enrolled window might fool the matcher (not mitigated). Trust in a certificate
rests on the cooperative that signed it. The regularity score is unvalidated. Texture fingerprinting
itself is prior art (below); our contribution is the phone-only GI handloom workflow, copied-tag
detection, Clone Radar and the experimental regularity score.

## 10. References

1. S. Gurmat, "Varanasi's Muslim Silk-Weavers Battle Mechanisation, Communalism and Politics", *The Wire*,
   21 Nov 2023. https://thewire.in/politics/rights/varanasi-muslim-silk-weavers-mechanisation-communalism
2. H. Upadhyay, "Attack on traditional skill: Varanasi weavers stare at a dead end", *National Herald*,
   18 Oct 2021. https://www.nationalheraldindia.com/amp/story/india/attack-on-traditional-skill-varanasi-weavers-stare-at-a-dead-end
3. "Restore glory of the Banarasi Sari", TERI (reprinted from *Hindu Business Line*), 21 Dec 2012.
   https://www.teriin.org/opinion/restore-glory-banarasi-sari
4. E. Toreini et al., "Texture to the Rescue: Practical Paper Fingerprinting based on Texture Patterns",
   *ACM TOPS*, 2017. https://eprints.whiterose.ac.uk/id/eprint/116192/
5. New York University, "Systems, methods and computer-accessible mediums for authentication and verification of
   physical objects", US Patent 11,210,495 B2, granted 28 Dec 2021 (measures microscopic textures; lists the luxury
   clothing industry among applications).
   https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11210495
6. A. Berenguel Centeno, O. Ramos Terrades, J. Lladós Canet, C. Cañero Morales, "Identity Document and
   banknote security forensics: a survey", arXiv:1910.08993, 2019 (notes that smartphone cameras struggle to
   capture consistent images "due to the uncontrolled nature of the ambient light"). https://arxiv.org/pdf/1910.08993
7. M. S. Kim et al., "Revisiting silk: a lens-free optical physical unclonable function", *Nature Communications*,
   2022. https://www.nature.com/articles/s41467-021-27278-5
8. R. Arandjelović, A. Zisserman, "Three things everyone should know to improve object retrieval" (RootSIFT),
   CVPR 2012.
9. D. Barath et al., "MAGSAC++, a fast, reliable and accurate robust estimator", CVPR 2020.
