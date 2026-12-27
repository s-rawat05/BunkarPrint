#!/usr/bin/env python3
"""Export documentation artefacts.

1. Every ```mermaid block in docs/architecture.md -> docs/diagrams/<name>.mmd, .svg and .png
   (via @mermaid-js/mermaid-cli, run with npx).
2. docs/ABSTRACT.md -> docs/ABSTRACT.pdf (Markdown -> styled HTML -> headless Chrome "print to PDF").

Needs Node (npx), Python `markdown` (pip install markdown) and a Chrome/Chromium binary:
set CHROME=/path/to/chrome, or it tries `chromium`, `google-chrome` and Playwright's browser.

    python scripts/export_docs.py
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
DIAGRAMS = DOCS / "diagrams"
NAMES = ["system", "enroll", "verify"]  # order of the mermaid blocks in architecture.md


def chrome() -> str:
    for cand in (os.environ.get("CHROME"), "/opt/pw-browsers/chromium", shutil.which("chromium"),
                 shutil.which("chromium-browser"), shutil.which("google-chrome")):
        if cand and Path(cand).exists():
            return cand
    raise SystemExit("No Chrome/Chromium found; set CHROME=/path/to/chrome")


def export_diagrams() -> None:
    DIAGRAMS.mkdir(parents=True, exist_ok=True)
    blocks = re.findall(r"```mermaid\n(.*?)```", (DOCS / "architecture.md").read_text(), flags=re.S)
    with tempfile.TemporaryDirectory() as tmp:
        cfg = Path(tmp) / "puppeteer.json"
        cfg.write_text(json.dumps({"executablePath": chrome(), "args": ["--no-sandbox", "--disable-gpu"]}))
        theme = Path(tmp) / "mermaid.json"
        theme.write_text(json.dumps({"theme": "base", "themeVariables": {
            "primaryColor": "#E3F0DC", "primaryBorderColor": "#6BA34A", "primaryTextColor": "#111418",
            "lineColor": "#4F8A35", "fontFamily": "Plus Jakarta Sans, Arial, sans-serif"}}))
        for name, src in zip(NAMES, blocks, strict=False):
            mmd = DIAGRAMS / f"{name}.mmd"
            mmd.write_text(src)
            for ext in ("svg", "png"):
                args = ["npx", "-y", "@mermaid-js/mermaid-cli", "-i", str(mmd), "-o", str(DIAGRAMS / f"{name}.{ext}"),
                        "-p", str(cfg), "-c", str(theme), "-b", "white"]
                if ext == "png":
                    args += ["-s", "2"]
                subprocess.run(args, check=True)
            print(f"diagram: {name}.svg/.png")


CSS = """
@page { size: A4; margin: 12mm 14mm 13mm; }
body { font-family: 'Plus Jakarta Sans', 'Noto Sans', Arial, sans-serif; color: #111418; font-size: 9.4pt; line-height: 1.36; }
h1 { font-size: 20pt; letter-spacing: -0.02em; margin: 0 0 4pt; }
h1 + p { color: #5f6672; margin-top: 0; }
h2 { font-size: 11.5pt; margin: 9pt 0 3pt; color: #2f5d1c; border-bottom: 1px solid #e3ead9; padding-bottom: 2pt; }
table { border-collapse: collapse; width: 100%; margin: 4pt 0; font-size: 8.8pt; }
th, td { border-bottom: 1px solid #e5e7eb; padding: 2pt 6pt; text-align: left; vertical-align: top; }
th { background: #f3f8ef; }
code { font-family: 'SFMono-Regular', Menlo, monospace; font-size: 8.8pt; background: #f4f6f3; padding: 0 2px; border-radius: 3px; }
a { color: #2f5d1c; text-decoration: none; word-break: break-all; }
li { margin: 1pt 0; }
p { margin: 4pt 0; }
ol, ul { margin: 3pt 0; padding-left: 16pt; }
.footer { margin-top: 16pt; color: #6b7280; font-size: 8.5pt; }
"""


def export_abstract() -> None:
    try:
        import markdown
    except ImportError as e:
        raise SystemExit("pip install markdown") from e
    md = (DOCS / "ABSTRACT.md").read_text()
    body = markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"])
    html = f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body}" \
           f"<p class='footer'>Generated from docs/ABSTRACT.md · github.com/s-rawat05/BunkarPrint</p></body></html>"
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "abstract.html"
        page.write_text(html)
        out = DOCS / "ABSTRACT.pdf"
        subprocess.run([chrome(), "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                        f"--print-to-pdf={out}", page.as_uri()], check=True, capture_output=True)
    print(f"abstract: {out.relative_to(ROOT)}")


if __name__ == "__main__":
    export_diagrams()
    export_abstract()
