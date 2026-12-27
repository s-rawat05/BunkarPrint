#!/usr/bin/env python3
"""BunkarPrint evaluation harness.

REAL mode (default) reads the team's photographs::

    data/swatches/<swatch_id>/phoneA_1.jpg … phoneA_3.jpg   # enrolment (phone A)
    data/swatches/<swatch_id>/phoneB_1.jpg … phoneB_3.jpg   # tests (phone B): 1 daylight, 2 tube light, 3 flash
    data/swatches/meta.csv                                   # swatch_id,bolt_id,loom_type

and writes ``eval/results.json``, plots, and (unless ``--no-write-thresholds``) the chosen thresholds
to ``services/api/app/thresholds.json``.

SYNTHETIC mode (``--synthetic``) runs the identical pipeline on procedurally generated weave
textures and simulated phone captures, writes ``eval/results_synthetic.json`` and NEVER touches
the production thresholds. Synthetic numbers say nothing about real-world accuracy.

Protocol
--------
* Every phone-B test capture is scored against every enrolled swatch: score = max inliers over that
  swatch's three enrolment captures (exactly what ``POST /verify`` does).
* Genuine = same swatch. Impostor = any other swatch. Same-bolt impostors (two cuts of the same
  fabric, or same-design synthetic twins) are also reported on their own.
* Captures that fail the quality gates are counted as rejected captures (the app asks for a retake)
  and excluded from FAR/FRR.
* Impostor comparisons re-use the same photos, so they are not independent: treat the 95 % upper
  bound on FAR as optimistic.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.config import THRESHOLDS_PATH, load_thresholds
from app.vision import synth
from app.vision.loader import ImageError
from app.vision.match import match_best
from app.vision.pipeline import analyze_capture
from app.vision.regularity import compute_regularity

EVAL_DIR = ROOT / "eval"
SWATCH_DIR = ROOT / "data" / "swatches"
LIGHTING_BY_INDEX = {1: "daylight", 2: "tube", 3: "flash"}
MARGIN = 10
FLOOR_REJECT, FLOOR_ACCEPT = 10, 25


@dataclass
class Capture:
    swatch: str
    phone: str  # "A" | "B"
    index: int
    lighting: str
    ok: bool
    reasons: list[str] = field(default_factory=list)
    features: object = None
    regularity: dict | None = None


@dataclass
class Swatch:
    id: str
    bolt: str
    loom: str
    enroll: list[Capture] = field(default_factory=list)
    tests: list[Capture] = field(default_factory=list)


# --------------------------------------------------------------------------- statistics


def rate(k: int, n: int) -> dict:
    return {"rate": (k / n) if n else None, "k": int(k), "n": int(n)}


def clopper_pearson_upper(k: int, n: int, conf: float = 0.95) -> float | None:
    """One-sided upper confidence bound for a binomial proportion."""
    if n == 0:
        return None
    if k >= n:
        return 1.0
    from scipy.stats import beta

    return float(beta.ppf(conf, k + 1, n - k))


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float] | None:
    if n == 0:
        return None
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def roc_points(gen: np.ndarray, imp: np.ndarray) -> list[dict]:
    if len(gen) == 0 or len(imp) == 0:
        return []
    ts = np.unique(np.concatenate([gen, imp, [0, max(gen.max(), imp.max()) + 1]]))
    pts = [{"threshold": int(t), "far": float(np.mean(imp >= t)), "tpr": float(np.mean(gen >= t))} for t in ts]
    # keep the curve small: thin long runs of identical points
    out, last = [], None
    for p in pts:
        key = (round(p["far"], 6), round(p["tpr"], 6))
        if key != last:
            out.append(p)
            last = key
    return out


def eer(gen: np.ndarray, imp: np.ndarray) -> tuple[float | None, float | None]:
    if len(gen) == 0 or len(imp) == 0:
        return None, None
    best = None
    for t in np.unique(np.concatenate([gen, imp, [max(gen.max(), imp.max()) + 1]])):
        far, frr = float(np.mean(imp >= t)), float(np.mean(gen < t))
        gap = abs(far - frr)
        if best is None or gap < best[0]:
            best = (gap, (far + frr) / 2, float(t))
    return best[1], best[2]


def summary(a: np.ndarray) -> dict | None:
    if len(a) == 0:
        return None
    return {"min": int(a.min()), "median": float(np.median(a)), "max": int(a.max()), "n": int(len(a))}


# --------------------------------------------------------------------------- data


def analyse(data: bytes) -> tuple[bool, list[str], object, object]:
    try:
        a = analyze_capture(data, require_quality=True)
    except ImageError as e:
        return False, [e.message], None, None
    if not a.ok:
        return False, a.reasons, None, None
    return True, [], a.features, a.pre


def load_real(folder: Path) -> list[Swatch]:
    meta: dict[str, dict] = {}
    meta_csv = folder / "meta.csv"
    if meta_csv.is_file():
        with meta_csv.open() as f:
            for row in csv.DictReader(f):
                meta[row["swatch_id"].strip()] = row
    swatches = []
    for d in sorted(p for p in folder.iterdir() if p.is_dir()):
        m = meta.get(d.name, {})
        sw = Swatch(d.name, (m.get("bolt_id") or d.name).strip(), (m.get("loom_type") or "unknown").strip().lower())
        for phone, bucket in (("A", sw.enroll), ("B", sw.tests)):
            for i in (1, 2, 3):
                p = d / f"phone{phone}_{i}.jpg"
                if not p.is_file():
                    continue
                ok, reasons, feats, pre = analyse(p.read_bytes())
                lighting = LIGHTING_BY_INDEX.get(i, "unknown") if phone == "B" else "enrolment"
                bucket.append(Capture(d.name, phone, i, lighting, ok, reasons, feats,
                                      compute_regularity(pre) if pre is not None else None))
        if sw.enroll or sw.tests:
            swatches.append(sw)
        print(f"  {d.name}: {sum(c.ok for c in sw.enroll)}/{len(sw.enroll)} enrol, {sum(c.ok for c in sw.tests)}/{len(sw.tests)} test")
    return swatches


def make_synthetic(n: int, twins: int, seed: int) -> list[Swatch]:
    """n swatches; `twins` same-design pairs (synthetic "same bolt"); a third are machine-regular."""
    rng = np.random.default_rng(seed)
    swatches: list[Swatch] = []
    specs = []
    for k in range(n):
        power = k % 3 == 2
        params = synth.POWERLOOM_PRESET if power else synth.HANDLOOM_PRESETS[k % len(synth.HANDLOOM_PRESETS)]
        specs.append((f"S{k:02d}", params, "powerloom" if power else "handloom", f"B{k:02d}"))
    # twins: the next swatch reuses the previous one's parameters and bolt id with a new seed
    for t in range(twins):
        i = 2 * t
        if i + 1 < n:
            sid, params, loom, bolt = specs[i]
            specs[i + 1] = (specs[i + 1][0], params, loom, bolt)
    url = "https://bunkarprint.example/v/"
    for k, (sid, params, loom, bolt) in enumerate(specs):
        t0 = time.time()
        sw_obj = synth.make_swatch(seed * 1000 + k, params, px_per_mm=30.0)
        sw = Swatch(sid, bolt, loom)
        pid = "BP-" + format(k, "06d").replace("0", "A")[:6]
        for i in (1, 2, 3):  # phone A: gentle, daylight, larger sensor
            spec = synth.random_capture_spec(rng, "daylight", out_size=(2250, 3000), strength=0.6)
            ok, reasons, feats, pre = analyse(synth.capture(sw_obj, pid, url + pid, spec, int(rng.integers(1 << 30))))
            sw.enroll.append(Capture(sid, "A", i, "enrolment", ok, reasons, feats,
                                     compute_regularity(pre) if pre is not None else None))
        for i in (1, 2, 3):  # phone B: different size/optics, three lighting conditions, stronger variation
            spec = synth.random_capture_spec(rng, LIGHTING_BY_INDEX[i], out_size=(2000, 2667), strength=1.0)
            ok, reasons, feats, pre = analyse(synth.capture(sw_obj, pid, url + pid, spec, int(rng.integers(1 << 30))))
            sw.tests.append(Capture(sid, "B", i, LIGHTING_BY_INDEX[i], ok, reasons, feats,
                                    compute_regularity(pre) if pre is not None else None))
        swatches.append(sw)
        print(f"  {sid} ({loom}, bolt {bolt}): {sum(c.ok for c in sw.enroll)}/3 enrol, "
              f"{sum(c.ok for c in sw.tests)}/3 test  [{time.time() - t0:.1f}s]")
    return swatches


# --------------------------------------------------------------------------- scoring


def score_all(swatches: list[Swatch], workers: int = 4) -> list[dict]:
    refs = {s.id: [c.features for c in s.enroll if c.ok] for s in swatches}
    enrolled = [s for s in swatches if refs[s.id]]
    jobs = [(q, e) for s in swatches for q in s.tests if q.ok for e in enrolled]
    bolt = {s.id: s.bolt for s in swatches}

    def run(job):
        q, e = job
        score = match_best(q.features, refs[e.id]).inliers
        kind = "genuine" if q.swatch == e.id else ("same_bolt" if bolt[q.swatch] == bolt[e.id] else "impostor")
        return {"query": q.swatch, "lighting": q.lighting, "enrolled": e.id, "score": int(score), "kind": kind}

    t0 = time.time()
    with ThreadPoolExecutor(max_workers=workers) as ex:
        rows = list(ex.map(run, jobs))
    print(f"  scored {len(rows)} comparisons in {time.time() - t0:.1f}s")
    return rows


def choose_thresholds(imp_all: np.ndarray) -> tuple[int, int]:
    """Smallest thresholds above every observed impostor score, plus a safety margin."""
    max_imp = int(imp_all.max()) if len(imp_all) else 0
    t_reject = max(FLOOR_REJECT, max_imp + 1)
    t_accept = max(FLOOR_ACCEPT, max_imp + 1 + MARGIN)
    return t_accept, t_reject


def regularity_eval(swatches: list[Swatch], real: bool, folds: int = 5) -> dict | None:
    """Can the regularity index tell handloom from powerloom? Swatch-grouped stratified CV (no leakage)."""
    labelled = [s for s in swatches if s.loom in ("handloom", "powerloom")]
    hand = [s for s in labelled if s.loom == "handloom"]
    power = [s for s in labelled if s.loom == "powerloom"]
    if len(hand) < 5 or len(power) < 5:
        return None
    rng = np.random.default_rng(0)
    fold_of = {}
    for group in (hand, power):
        order = rng.permutation(len(group))
        for rank, idx in enumerate(order):
            fold_of[group[idx].id] = rank % folds

    def samples(ss):
        return [(c.regularity["regularity_index"], s.loom == "powerloom")
                for s in ss for c in s.enroll + s.tests if c.ok and c.regularity]

    correct = total = 0
    cuts = []
    for f in range(folds):
        train = samples([s for s in labelled if fold_of[s.id] != f])
        test = samples([s for s in labelled if fold_of[s.id] == f])
        if not train or not test:
            continue
        xs = sorted({x for x, _ in train})
        best = max(((sum((x >= t) == y for x, y in train), t) for t in xs), key=lambda p: p[0])
        cut = best[1]
        cuts.append(cut)
        correct += sum((x >= cut) == y for x, y in test)
        total += len(test)
    if total == 0:
        return None
    acc = correct / total
    ci = wilson(correct, total)
    validated = bool(real and len(labelled) >= 20 and ci and ci[0] > 0.6)
    return {
        "validated": validated,
        "n": total,
        "swatches": len(labelled),
        "cv_accuracy": round(acc, 4),
        "ci95": [round(ci[0], 4), round(ci[1], 4)] if ci else None,
        "cut": float(np.median(cuts)) if cuts else None,
        "note": ("Threshold on the regularity index, 5-fold cross-validation grouped by swatch (captures of one "
                 "swatch never span train and test). Wilson 95% CI over captures (not independent: optimistic)."
                 + ("" if real else " SYNTHETIC: says nothing about real cloth.")),
    }


# --------------------------------------------------------------------------- report


def plots(kind: str, gen, imp, same, t_accept, t_reject, roc) -> dict:
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return {}
    out = EVAL_DIR / "plots"
    out.mkdir(parents=True, exist_ok=True)
    tag = "" if kind == "real" else "_synthetic"
    paths = {}
    hi = max([1, *gen, *imp, *same])
    bins = np.unique(np.round(np.geomspace(1, hi + 1, 40))).astype(int)
    bins = np.concatenate([[0], bins])
    fig, ax = plt.subplots(figsize=(7, 3.6), dpi=150)
    for arr, label, col in ((imp, "impostor (different cloth)", "#E5484D"), (same, "same-bolt impostor", "#F5A524"),
                            (gen, "genuine (same cloth)", "#6BA34A")):
        if len(arr):
            ax.hist(np.maximum(arr, 0.5), bins=np.maximum(bins, 0.5), alpha=0.75, label=f"{label} (n={len(arr)})", color=col)
    ax.set_xscale("log")
    for t, name in ((t_reject, "T_reject"), (t_accept, "T_accept")):
        ax.axvline(t, color="#111418", lw=1, ls="--")
        ax.text(t, ax.get_ylim()[1] * 0.92, f" {name}={t}", fontsize=8)
    ax.set_xlabel("geometric inliers (log scale; 0 shown at 0.5)")
    ax.set_ylabel("comparisons")
    ax.set_title(f"Score distributions — {'REAL photos' if kind == 'real' else 'SYNTHETIC test textures'}")
    ax.legend(fontsize=8, frameon=False)
    fig.tight_layout()
    p = out / f"hist{tag}.png"
    fig.savefig(p)
    plt.close(fig)
    paths["hist"] = f"plots/{p.name}"
    if roc:
        fig, ax = plt.subplots(figsize=(4.2, 4), dpi=150)
        far = [max(r["far"], 1e-4) for r in roc]
        ax.plot(far, [r["tpr"] for r in roc], color="#6BA34A", lw=2, drawstyle="steps-post")
        ax.set_xscale("log")
        ax.set_xlim(1e-4, 1)
        ax.set_ylim(0, 1.02)
        ax.set_xlabel("false accept rate (log; 0 drawn at 1e-4)")
        ax.set_ylabel("true accept rate")
        ax.set_title("ROC — " + ("REAL" if kind == "real" else "SYNTHETIC"))
        ax.grid(alpha=0.3)
        fig.tight_layout()
        p = out / f"roc{tag}.png"
        fig.savefig(p)
        plt.close(fig)
        paths["roc"] = f"plots/{p.name}"
    return paths


def git_commit() -> str | None:
    try:
        return subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], text=True).strip()
    except Exception:
        return None


def build_report(kind: str, swatches: list[Swatch], rows: list[dict], write_thresholds: bool) -> dict:
    gen = np.array([r["score"] for r in rows if r["kind"] == "genuine"])
    imp = np.array([r["score"] for r in rows if r["kind"] == "impostor"])
    same = np.array([r["score"] for r in rows if r["kind"] == "same_bolt"])
    imp_all = np.concatenate([imp, same]) if len(same) else imp

    current = load_thresholds()
    suggested_accept, suggested_reject = choose_thresholds(imp_all)
    if kind == "real":
        t_accept, t_reject = suggested_accept, suggested_reject
        chosen_by = (f"smallest thresholds above every observed impostor score (max {int(imp_all.max()) if len(imp_all) else 0}) "
                     f"plus a {MARGIN}-inlier margin; floors {FLOOR_REJECT}/{FLOOR_ACCEPT}")
    else:
        t_accept, t_reject = current.t_accept, current.t_reject
        chosen_by = (f"current thresholds.json (source: {current.source}); synthetic runs never change production "
                     f"thresholds. The rule would suggest T_accept={suggested_accept}, T_reject={suggested_reject}.")

    fa = int(np.sum(imp_all >= t_accept))
    fr = int(np.sum(gen < t_accept))
    inc_g = int(np.sum((gen >= t_reject) & (gen < t_accept)))
    inc_i = int(np.sum((imp_all >= t_reject) & (imp_all < t_accept)))
    e, e_t = eer(gen, imp_all)
    far0_t = int(imp_all.max()) + 1 if len(imp_all) else None
    frr_far0 = float(np.mean(gen < far0_t)) if (len(gen) and far0_t is not None) else None
    roc = roc_points(gen, imp_all)

    edges = [0, 1, 4, 8, 15, 25, 40, 60, 100, 150, 250, 400, 650, 1000, 1600, 2500, 4000, 10000]
    hist = {"bin_edges": edges}
    for name, arr in (("genuine", gen), ("impostor", imp), ("same_bolt", same)):
        hist[name] = np.histogram(arr, bins=edges)[0].astype(int).tolist() if len(arr) else [0] * (len(edges) - 1)

    by_light = []
    for light in ("daylight", "tube", "flash", "unknown"):
        g = np.array([r["score"] for r in rows if r["kind"] == "genuine" and r["lighting"] == light])
        if len(g):
            by_light.append({"lighting": light, "n_genuine": int(len(g)), "FRR": rate(int(np.sum(g < t_accept)), len(g)),
                             "median_score": float(np.median(g))})

    tests = [c for s in swatches for c in s.tests]
    enrols = [c for s in swatches for c in s.enroll]
    rejected = sum(not c.ok for c in tests + enrols)
    reg = regularity_eval(swatches, real=(kind == "real"))
    report = {
        "kind": kind,
        "label": ("REAL photographs of fabric swatches" if kind == "real"
                  else "SYNTHETIC test textures — procedurally generated weave and simulated phone captures. "
                       "Not evidence of real-world accuracy."),
        "generated_at": datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "git_commit": git_commit(),
        "dataset": {
            "swatches": len(swatches),
            "same_bolt_groups": len({s.bolt for s in swatches if sum(t.bolt == s.bolt for t in swatches) > 1}),
            "enroll_captures": sum(c.ok for c in enrols),
            "test_captures": sum(c.ok for c in tests),
            "rejected_captures": rejected,
            "notes": ("Phone A = enrolment (3 per swatch), phone B = tests (daylight, tube light, flash). "
                      "Rejected captures failed a quality gate and would be asked to retake."),
        },
        "thresholds": {"T_accept": t_accept, "T_reject": t_reject, "chosen_by": chosen_by},
        "counts": {"genuine": int(len(gen)), "impostor": int(len(imp)), "same_bolt": int(len(same))},
        "metrics": {
            "eer": e, "eer_threshold": e_t,
            "frr_at_far0": frr_far0, "far0_threshold": far0_t,
            "at_thresholds": {
                "FAR": rate(fa, len(imp_all)),
                "FRR": rate(fr, len(gen)),
                "inconclusive_genuine": rate(inc_g, len(gen)),
                "inconclusive_impostor": rate(inc_i, len(imp_all)),
                "far_upper_95": clopper_pearson_upper(fa, len(imp_all)),
                "far_upper_95_method": ("one-sided 95% Clopper–Pearson; with 0 false accepts this is ≈ the rule of "
                                        "three (3/n). Comparisons share photos, so the bound is optimistic."),
            },
            "same_bolt": ({"FAR": rate(int(np.sum(same >= t_accept)), len(same)),
                           "far_upper_95": clopper_pearson_upper(int(np.sum(same >= t_accept)), len(same)),
                           "max_score": int(same.max())} if len(same) else None),
        },
        "roc": roc,
        "score_summary": {"genuine": summary(gen), "impostor": summary(imp), "same_bolt": summary(same)},
        "histogram": hist,
        "by_lighting": by_light,
        "baseline_qr_only": {
            "copied_tag_accept_rate": 1.0,
            "note": "By construction: a QR code carries no information about the cloth, so a copied tag on any "
                    "cloth scans as genuine. Analytical, not measured.",
        },
        "regularity": reg,
        "plots": {},
    }
    report["plots"] = plots(kind, gen, imp, same, t_accept, t_reject, roc)

    if kind == "real" and write_thresholds:
        data = {"T_accept": t_accept, "T_reject": t_reject, "source": "real-eval",
                "notes": {"summary": chosen_by, "generated_at": report["generated_at"],
                          "genuine": int(len(gen)), "impostor": int(len(imp_all)), "git_commit": report["git_commit"]}}
        if reg and reg["validated"] and reg.get("cut") is not None:
            data["regularity_calibration"] = {"source": "real", "validated": True, "machine_above": reg["cut"],
                                              "hand_below": reg["cut"], "cv_accuracy": reg["cv_accuracy"],
                                              "ci95": reg["ci95"]}
        THRESHOLDS_PATH.write_text(json.dumps(data, indent=2) + "\n")
        print(f"  wrote {THRESHOLDS_PATH.relative_to(ROOT)}: T_accept={t_accept}, T_reject={t_reject}")
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--synthetic", action="store_true", help="run on generated textures (never changes thresholds)")
    ap.add_argument("--swatches", type=int, default=30, help="synthetic: number of swatches")
    ap.add_argument("--twins", type=int, default=6, help="synthetic: number of same-design pairs")
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--data", default=str(SWATCH_DIR))
    ap.add_argument("--no-write-thresholds", action="store_true")
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()

    t0 = time.time()
    if args.synthetic:
        print(f"SYNTHETIC evaluation: {args.swatches} generated swatches ({args.twins} same-design pairs)")
        swatches = make_synthetic(args.swatches, args.twins, args.seed)
        kind, out = "synthetic", EVAL_DIR / "results_synthetic.json"
    else:
        folder = Path(args.data)
        dirs = [p for p in folder.iterdir() if p.is_dir()] if folder.is_dir() else []
        if not dirs:
            sys.exit(f"No swatch folders in {folder}. Collect photos with eval/COLLECT_GUIDE.md, "
                     "or run with --synthetic.")
        print(f"REAL evaluation on {len(dirs)} swatch folders in {folder}")
        swatches = load_real(folder)
        kind, out = "real", EVAL_DIR / "results.json"

    rows = score_all(swatches, args.workers)
    report = build_report(kind, swatches, rows, write_thresholds=not args.no_write_thresholds)
    out.write_text(json.dumps(report, indent=2) + "\n")
    m = report["metrics"]["at_thresholds"]
    print(f"\n{kind.upper()} results -> {out.relative_to(ROOT)}  ({time.time() - t0:.0f}s)")
    print(f"  genuine={report['counts']['genuine']} impostor={report['counts']['impostor']} same_bolt={report['counts']['same_bolt']}")
    print(f"  at T_accept={report['thresholds']['T_accept']}: FAR {m['FAR']['k']}/{m['FAR']['n']}, "
          f"FRR {m['FRR']['k']}/{m['FRR']['n']}, FAR 95% upper bound {m['far_upper_95']}")


if __name__ == "__main__":
    main()
