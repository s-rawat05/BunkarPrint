# Collecting the real evaluation data

This is the one part of BunkarPrint that only your team can do, and it decides whether you can make
any accuracy claim at all. Until it is done, every page says **"Not yet measured"** for real-world
results. Never type numbers in by hand: judges will ask how they were measured.

Time needed: about 2–3 hours for 4 people. Cost: a few metres of fabric offcuts and some printing.

---

## 1. What you need

| Item | How many | Notes |
|---|---|---|
| Fabric swatches | **25 or more**, about 10 × 10 cm each | Handloom if you can get it (ask a local weaver or a Khadi store for offcuts). Mixed fabrics are fine. |
| Same-bolt pairs | **at least 5 pairs** (10 of the 25) | Two pieces cut side by side **from the same bolt of fabric**. They share the design, so they are the hardest test for the system. |
| Real handloom vs powerloom | optional, ≥ 5 of each | Only if you know the source for sure. Used for the experimental regularity score. Write "unknown" otherwise. |
| Printed tags | one per swatch | `python scripts/make_tag_sheet.py --new 32 -o tags.pdf`, print at **100 % / actual size**, cut out each window. |
| Phone A and phone B | 2 different phones | Ideally different brands. Phone A enrols, phone B tests. |
| Pins or tape | a few | To hold the tag flat on the cloth. |

Check the printed scale bar measures exactly 20 mm. If it doesn't, your printer rescaled the page.

## 2. Prepare each swatch

1. Give each swatch an ID: `S01`, `S02`, … Write it on masking tape on the back.
2. Pin a tag flat on the swatch. **Do not move it afterwards.** The cloth under the window is the fingerprint.
3. Note the swatch in `data/swatches/meta.csv` (copy `meta.example.csv`):

| swatch_id | bolt_id | loom_type |
|---|---|---|
| S01 | B01 | handloom |
| S02 | B01 | handloom |
| S03 | B02 | unknown |

`bolt_id` is the same for both pieces of a same-bolt pair; every other swatch gets its own bolt ID.
`loom_type` is `handloom`, `powerloom` or `unknown`.

## 3. Take six photos per swatch

Hold the phone **flat over the tag**, close enough that the whole tag fills most of the frame (the
window should be at least ~500 px wide in the photo, which most phones do at 15–20 cm). Tap to focus
on the cloth. Allow slight angle changes between shots, as a real shopper would.

| File name | Phone | Light | Purpose |
|---|---|---|---|
| `phoneA_1.jpg` | A | daylight near a window | enrolment |
| `phoneA_2.jpg` | A | daylight, tag rotated a little | enrolment |
| `phoneA_3.jpg` | A | daylight, slightly different angle | enrolment |
| `phoneB_1.jpg` | B | **daylight** | test |
| `phoneB_2.jpg` | B | **indoor tube light** (no flash) | test |
| `phoneB_3.jpg` | B | **flash on** | test |

Save them as:

```
data/swatches/S01/phoneA_1.jpg … phoneA_3.jpg, phoneB_1.jpg … phoneB_3.jpg
data/swatches/S02/…
data/swatches/meta.csv
```

Tips:
* Send photos from the phone as **original files** (Google Drive / cable). Many chat apps recompress images.
* HEIC from iPhones is fine. Rename to `.jpg` only if the file really is JPEG; the evaluator reads the
  bytes, not the extension.
* If a photo is blurry or has glare, retake it; a few rejected photos are fine and are reported.
* `data/swatches/` is **gitignored**: photos never go to GitHub.

## 4. Run the evaluation

From the repository root (with the API's Python environment):

```bash
make eval
```

This runs `eval/run_eval.py`, which:

1. enrols each swatch from its phone-A photos,
2. scores every phone-B photo against every enrolled swatch (genuine = same swatch; impostor = every
   other swatch; same-bolt impostors reported separately),
3. picks `T_accept` as the smallest threshold above every impostor score plus a margin, and writes it to
   `services/api/app/thresholds.json`,
4. writes `eval/results.json` and `eval/plots/`,
5. updates the README metrics block, commits and pushes (which redeploys the API).

Then rebuild/redeploy the web app so the About page shows the new results.

## 5. Reading the results honestly

* With 25 swatches × 3 test photos you get 75 genuine comparisons and ~1,800 impostor comparisons.
  If there are **0 false accepts**, the honest statement is an **upper bound**: with 95 % confidence the
  false-accept rate is below about 3/n (the "rule of three"); the report prints the exact figure.
* Impostor comparisons reuse the same photos, so they are not independent; that bound is optimistic.
* Report the false-reject rate and the inconclusive rate too, and say which lighting fails most.
* The regularity score stays **experimental** unless the evaluation validates it on ≥ 20 labelled
  swatches with a cross-validated accuracy whose 95 % CI is clearly above chance.
