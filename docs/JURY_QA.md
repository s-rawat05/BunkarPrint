# Jury Q&A — 20 likely questions, honest answers

Read this together as a team. The jury will question you, not the code. Where we don't know something,
say so; "we haven't measured that yet, here's how we would" beats an invented number.

---

**1. Isn't this just a QR code with extra steps?**
No. A QR code (or a blockchain record behind it) identifies a *label*, and labels can be copied. We use
the QR only to say *which* piece to compare against. The decision comes from the cloth's own thread
texture seen through the tag window. A copied tag on a fake still scans, but returns **MISMATCH**, and
repeated copies trigger Clone Radar. A QR-only system accepts 100 % of copied tags by construction.

**2. Didn't someone already invent texture fingerprinting?**
Yes, and we cite them: Toreini et al. (2017) fingerprinted paper texture with a commodity camera; US
patent 11,210,495 covers micro-texture authentication including clothing; Kim et al. (Nature Communications, 2022)
showed silk fibres acting as a lens-free optical unclonable function, using light diffracted through the silk. We don't claim to have invented the
idea. Our contribution is a **phone-only workflow for GI handloom** built around a cheap printable tag,
**copied-tag detection as an explicit verdict**, **Clone Radar**, browser-checked signed provenance and
an experimental weave-regularity score. Any commercial use would need a patent freedom-to-operate review.

**3. What are your FAR and FRR?**
On real cloth: **not yet measured**, and we won't quote a number we haven't measured. The harness and
protocol are ready (`eval/COLLECT_GUIDE.md`, `make eval`): ≥ 25 swatches including ≥ 5 same-bolt pairs,
3 enrolment photos on phone A, 3 test photos on phone B under daylight, tube light and flash. On our
**synthetic** benchmark (30 generated swatches): 0/2,610 false accepts, 0/90 false rejects; impostor
scores at most 14 inliers, genuine scores at least 2,371. That checks the pipeline is wired correctly. It
is not evidence of real accuracy, because our generator renders cloth far more consistently than a
real camera sees it.

**4. With ~25 swatches, how can you claim anything?**
We report counts (k/n) and an **upper bound**. If real testing gives 0 false accepts in about 1,800
impostor comparisons, the one-sided 95 % Clopper–Pearson bound on FAR is about 0.17 % (≈ the rule of
three, 3/n). Those comparisons reuse the same photos, so they are not independent and the bound is
optimistic. We would say "no false accepts observed; with this sample we can only rule out FAR above
roughly x %".

**5. What about different lighting and phones?**
Three defences, none perfect: (a) the tag fixes scale and geometry, so we compare rectified 1,024 px
windows; (b) CLAHE plus a high-pass filter remove much of the brightness and colour cast before SIFT;
(c) quality gates refuse glare, darkness, blur, tiny or steep photos with a specific retake message.
The evaluation is designed around this: enrol on phone A in daylight, test on phone B in daylight, tube
light and flash, and report results per lighting. Smartphone capture under ambient light is a known
weak point (arXiv 1910.08993). That is why there is an *inconclusive* band rather than a forced yes/no.

**6. Silk stretches and creases. Won't the texture change?**
Small local stretching is partly absorbed: the match is a homography with a 4 px tolerance, and we only
need dozens of consistent inliers out of thousands of features. Large distortion, folds or creases inside
the window will push a genuine piece to *inconclusive* or *mismatch*. In real use the tag should sit on a
flat, stable area (near the selvedge or pallu end) and be stitched so the cloth under it is held taut.
We haven't measured this yet; a crease/stretch test is on the evaluation list.

**7. What does a tag cost?**
The paper demo tag is a black-and-white print, 8 per A4 sheet; we haven't priced it locally, so check
a print shop (it should be well under a rupee per tag). A durable version, a woven or printed fabric
label stitched on, costs more, and we would get quotes from label makers rather than guess. Server cost
per verification is about one second of CPU. Storage is the real cost (Q13).

**8. Who enrols pieces, and why would they?**
Weavers' cooperatives or GI-authorised users of "Banaras Brocades and Sarees". It takes about two
minutes per piece: print, attach, three photos. Their incentive: a fake can no longer borrow their
QR/label credibility, they can show buyers provenance (weaver, days on the loom), and Clone Radar tells
them where copies of their tags are turning up. Whether cooperatives actually adopt it is untested;
that would be the next step (a pilot with one cooperative).

**9. What stops a dishonest party enrolling a fake as genuine?**
Nothing technical. A certificate proves *who* signed it, not that the cloth is handwoven. Trust rests on
who holds a cooperative key: issued by an admin, revocable, ideally only to GI-authorised users. The
experimental regularity score is a future aid, not a guarantee.

**10. Can a counterfeiter photograph the window and print it?**
Possibly, yes: SIFT sees 2-D texture, not depth, so a high-quality print of the enrolled cloth placed
under a copied tag might match. This is in our threat model as **not mitigated**. Possible fixes: a
flash/no-flash pair (real threads cast micro-shadows; paper doesn't), moiré detection, a short live
capture with small movement. The attacker would need a sharp, close-up, high-resolution image of that
exact window, which is a much higher bar than copying a QR code.

**11. What if the tag is cut off and stitched onto a fake?**
The window then shows the fake's threads → **MISMATCH**, and repeated attempts trigger Clone Radar. If
the tag is moved to a different spot on the *same* genuine cloth, it also reads MISMATCH: a false alarm
rather than a false accept. That is why real tags should be stitched in a tamper-evident way.

**12. How do you pick the thresholds?**
From data, never by hand. `run_eval.py` sets `T_reject` just above the highest impostor score seen and
`T_accept` 10 inliers higher (floors 10/25), and writes them to `thresholds.json`. Scores in between are
*inconclusive* (retake). Until real data exists we use placeholder defaults (40/15) and the UI says so
("thresholds: default").

**13. Does it scale to lakhs of pieces?**
Compute: yes. Verification is **1:1**, not a search: the QR says which piece, and we compare with its
three enrolment captures only, so the cost (~1 s CPU) doesn't grow with the database. Database queries
are indexed by piece. **Storage is the bottleneck:** measured about 5.7 MB per enrolled piece and about
1.2 MB per verification, so a lakh pieces would be about 570 GB as built. Easy cuts: delete the full
enrolment photo after finalising (keep window + features, about 3 MB), store evidence images as JPEG
instead of PNG, and cap stored keypoints (4,000 → 1,500). That is engineering work, not a research
problem.

**14. What about privacy?**
We store no personal data from verifiers. City is optional and typed by the user. Rate limiting uses a
salted hash of the IP that rotates daily; the IP itself is never stored. Every photo is rebuilt from raw
pixels, so EXIF and GPS are removed (tested). For verifications we keep only the cloth-window evidence
images. Weavers' names appear publicly only with their consent; otherwise only cluster and craft show.

**15. Does it work offline?**
Partly. The PWA shell (pages, instructions) loads offline, but verification needs the server: matching
runs there, and Clone Radar needs a shared log. A future version could download one piece's features
(about 2–3 MB, once compressed) when its page loads and match on the device with OpenCV.js; the Clone
Radar report would then sync later.

**16. Why not blockchain?**
A blockchain record is still attached to a label. Copy the label and the record still "verifies". The
hard problem is binding the record to the *physical cloth*, and that is what the texture match does. For
tamper-evidence of the records themselves, Ed25519 signatures checked in the browser are enough and
cost nothing. An append-only public log could be added later if cooperatives want it.

**17. Why classic SIFT instead of deep learning?**
There's no training data: every piece is a new class with three examples. SIFT + RootSIFT + geometric
verification is explainable (we show the matched points), runs on a free CPU, and has a known
behaviour. With a real dataset we would benchmark learned local features (SuperPoint/LightGlue-style
matching) as a challenger, against the same protocol.

**18. What is the weave-regularity score, and can it tell handloom from powerloom?**
Not yet, and the UI says so ("Experimental — not validated"). It measures how concentrated the weave's
frequency spectrum is and how much the thread period varies across the patch. It only shows a
"Hand-like/Machine-like" label after it passes a swatch-grouped cross-validation on ≥ 20 real labelled
swatches. On synthetic textures it separates easily, but that is circular.

**19. Is the demo data real?**
No, and it's labelled. "Demo Cooperative (sample data)" holds fictional "Sample profile" weavers, and
its pieces were enrolled from **synthetic test textures**, badged as such wherever they appear. For the
live phone demo we register a real piece of cloth on the spot.

**20. What would you do with three more months?**
(1) Collect and publish the real-cloth evaluation with confidence bounds; (2) co-design a stitched,
tamper-evident woven label with one cooperative; (3) live in-browser camera guidance to cut retakes;
(4) photo-of-a-photo defences; (5) cut storage per piece by about 3×; (6) a pilot with one GI-authorised
Banarasi cooperative, then chikankari (Lucknow) and Bhadohi carpets.

---

### Facts we may quote, and exactly how

- "barely 25% of the industry has handloom weavers now": a Varanasi master weaver, quoted by The Wire
  (21 Nov 2023). It's his estimate.
- "Where we need 10 days to make one sari by hand, they can make 3-4 saris in just one day using the
  machine": a weaver, The Wire.
- "A genuine Banarasi silk Sari woven on a handloom … would cost four to five times more": weavers quoted
  by National Herald (18 Oct 2021).
- "Most powerloom owners have been producing cheap imitation products in large numbers … with
  computerised designs": TERI (21 Dec 2012).

Don't round these into national statistics. They are what people in Varanasi told journalists.
