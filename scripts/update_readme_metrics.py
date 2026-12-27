#!/usr/bin/env python3
"""Fill the README metrics block from eval/results.json and eval/results_synthetic.json.

Replaces everything between ``<!-- METRICS:START -->`` and ``<!-- METRICS:END -->``. Numbers are
only ever read from the JSON files written by eval/run_eval.py — never typed by hand. If the real
results are missing the block says "Not yet measured".
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
README = ROOT / "README.md"
START, END = "<!-- METRICS:START -->", "<!-- METRICS:END -->"


def load(name: str) -> dict | None:
    p = ROOT / "eval" / name
    return json.loads(p.read_text()) if p.is_file() else None


def pct(x: float | None, digits: int = 1) -> str:
    return "—" if x is None else f"{100 * x:.{digits}f}%"


def kn(r: dict) -> str:
    return f"{r['k']}/{r['n']}" + (f" ({pct(r['rate'])})" if r.get("rate") is not None else "")


def table(res: dict) -> str:
    m, t, c, d = res["metrics"], res["thresholds"], res["counts"], res["dataset"]
    at = m["at_thresholds"]
    rows = [
        ("Swatches / test photos", f"{d['swatches']} / {d['test_captures']} (rejected by quality gates: {d['rejected_captures']})"),
        ("Comparisons (genuine / impostor / same-bolt)", f"{c['genuine']} / {c['impostor']} / {c['same_bolt']}"),
        ("Thresholds (T_accept / T_reject)", f"{t['T_accept']} / {t['T_reject']}"),
        ("False accepts (FAR)", kn(at["FAR"])),
        ("95% upper bound on FAR", pct(at["far_upper_95"], 2)),
        ("False rejects (FRR) at T_accept", kn(at["FRR"])),
        ("Inconclusive (genuine)", kn(at["inconclusive_genuine"])),
        ("Equal error rate", pct(m["eer"], 2)),
        ("FRR at FAR = 0", pct(m["frr_at_far0"], 2)),
    ]
    if m.get("same_bolt"):
        rows.append(("Same-bolt impostors accepted", kn(m["same_bolt"]["FAR"])))
    rows.append(("QR-only baseline: copied tags accepted", pct(res["baseline_qr_only"]["copied_tag_accept_rate"], 0)))
    out = ["| Metric | Value |", "|---|---|"] + [f"| {a} | {b} |" for a, b in rows]
    out.append(f"\n<sub>Generated {res['generated_at']} at commit `{res.get('git_commit') or '?'}` by `eval/run_eval.py`. "
               f"Thresholds: {t['chosen_by']}</sub>")
    return "\n".join(out)


def block() -> str:
    real, synth = load("results.json"), load("results_synthetic.json")
    parts = ["### Real photographs"]
    if real:
        parts.append(table(real))
    else:
        parts.append("**Not yet measured — see [eval/COLLECT_GUIDE.md](eval/COLLECT_GUIDE.md).** "
                     "No accuracy claim is made until the team's photographed swatches are evaluated.")
    parts.append("\n### Synthetic benchmark (procedurally generated textures — *not* evidence of real-world accuracy)")
    parts.append(table(synth) if synth else "_Not run yet: `make eval-synthetic`._")
    return "\n\n".join(parts)


def main() -> None:
    text = README.read_text()
    if START not in text or END not in text:
        raise SystemExit(f"README.md has no {START} … {END} block")
    new = re.sub(re.escape(START) + r".*?" + re.escape(END), f"{START}\n{block()}\n{END}", text, flags=re.S)
    README.write_text(new)
    print("README metrics block updated")


if __name__ == "__main__":
    main()
