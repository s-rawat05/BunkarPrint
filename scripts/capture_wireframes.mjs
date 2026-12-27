#!/usr/bin/env node
/**
 * Capture full-page "wireframe" screenshots of every BunkarPrint page and bind them into a PDF.
 *
 *   node scripts/capture_wireframes.mjs [--piece BP-XXXXXX] [--authentic <verification id>] [--mismatch <verification id>]
 *                                       [--genuine <photo.jpg>] [--copied <photo.jpg>] [--out docs/wireframes] [--no-pdf]
 *
 * Needs the web app (WEB_URL, default http://localhost:3000) and the API (API_URL, default http://localhost:8000)
 * running with demo data. The console pages need a cooperative key, read from the environment — never hard-code it:
 *   BP_COOP_KEY=<key>            or   BP_COOP_KEY_FILE=/path/outside/the/repo/coopkey.txt
 *
 * Result pages need two verification ids. Pass them with --authentic / --mismatch, or pass photos with
 * --genuine / --copied and the script creates them through POST /api/v1/verify with `X-Test-Run: 1`
 * (stored as test traffic: it never moves public stats and never flags a real piece).
 * Without --piece, the newest active piece of the cooperative is used.
 *
 * Output: NN-<page>-<1440|390>.png (or .jpg for very tall pages) and wireframes.pdf in --out.
 * The PDF step runs Python + Pillow (PYTHON, default services/api/.venv/bin/python).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Prefer the Playwright that apps/web pins; fall back to a global install (NODE_PATH).
function loadPlaywright() {
  for (const base of [path.join(ROOT, "apps/web/package.json"), import.meta.url]) {
    try {
      return createRequire(base)("playwright");
    } catch {
      /* try next */
    }
  }
  throw new Error("playwright not found: run `npm ci` in apps/web or install playwright globally");
}
const { chromium } = loadPlaywright();

// ---------- arguments ----------
const argv = process.argv.slice(2);
const arg = (name, def = undefined) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
};
const flag = (name) => argv.includes(`--${name}`);

const WEB = (process.env.WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
const API = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const OUT = path.resolve(ROOT, arg("out", "docs/wireframes"));
const PYTHON = process.env.PYTHON ?? path.join(ROOT, "services/api/.venv/bin/python");
const SETTLE_MS = Number(process.env.SETTLE_MS ?? 5000);
// Full-page captures bigger than this are re-encoded as JPEG (quality 80) to keep the folder small.
const MAX_PNG_BYTES = Number(process.env.MAX_PNG_BYTES ?? 1_500_000);

function coopKey() {
  if (process.env.BP_COOP_KEY) return process.env.BP_COOP_KEY.trim();
  if (process.env.BP_COOP_KEY_FILE) return readFileSync(process.env.BP_COOP_KEY_FILE, "utf8").trim();
  return "";
}

async function api(pathname, init = {}) {
  const r = await fetch(`${API}/api/v1${pathname}`, init);
  if (!r.ok) throw new Error(`${init.method ?? "GET"} ${pathname} -> ${r.status} ${await r.text()}`);
  return r.json();
}

async function verifyPhoto(file, pieceId) {
  const form = new FormData();
  form.append("image", new Blob([readFileSync(file)], { type: "image/jpeg" }), path.basename(file));
  if (pieceId) form.append("piece_id", pieceId);
  const r = await api("/verify", { method: "POST", body: form, headers: { "X-Test-Run": "1" } });
  return r;
}

// ---------- capture helpers ----------
async function settle(page) {
  await page.waitForTimeout(SETTLE_MS);
  // Walk down the page so every scroll-triggered (in-view, once) animation plays, then return to the top.
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await sleep(120);
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await sleep(1500);
    window.scrollTo(0, 0);
    await sleep(400);
  });
}

const HIDE_DEV_OVERLAY = "nextjs-portal{display:none!important}";

async function capture(browser, { route, name, width, height, theme = "light", locale = "en", key }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: theme === "dark" ? "dark" : "light",
    locale: locale === "hi" ? "hi-IN" : "en-US",
  });
  await context.addInitScript(
    ([k, t, l]) => {
      try {
        if (k) localStorage.setItem("bp.coopKey", k);
        localStorage.setItem("bp.theme", t);
        localStorage.setItem("bp.locale", l);
      } catch {
        /* storage unavailable */
      }
    },
    [route.startsWith("/console") ? key : "", theme, locale],
  );
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${String(e).slice(0, 200)}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("/_next/")) problems.push(`HTTP ${r.status()} ${r.url()}`);
  });

  await page.goto(WEB + route, { waitUntil: "load", timeout: 120_000 });
  await page.addStyleTag({ content: HIDE_DEV_OVERLAY });
  await settle(page);
  await page.addStyleTag({ content: HIDE_DEV_OVERLAY });
  // A plain full-page capture paints `position: fixed` elements relative to the first screen: the blurred photo
  // canvas behind every page (components/site/app-canvas.tsx) stops with a hard edge, and the console's phone tab
  // bar lands mid-page on top of content. So: (1) grow the viewport to the document height (width unchanged, same
  // responsive layout) so fixed bars sit at the bottom of the page; (2) the console shell is min-height 100dvh, so
  // the document grows a little with it — stretch the canvas over the final scroll size to cover that.
  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  if (docHeight > height) {
    await page.setViewportSize({ width, height: docHeight });
    await page.waitForTimeout(1000);
  }
  await page.evaluate(() => {
    const { scrollWidth: w, scrollHeight: h } = document.documentElement;
    for (const el of document.querySelectorAll("div.fixed.inset-0")) {
      if (!el.classList.contains("-z-10")) continue;
      Object.assign(el.style, { position: "absolute", top: "0", left: "0", right: "auto", bottom: "auto", width: `${w}px`, height: `${h}px` });
    }
  });
  await page.waitForTimeout(600);

  let file = path.join(OUT, `${name}.png`);
  const png = await page.screenshot({ fullPage: true, animations: "allow" });
  if (png.length > MAX_PNG_BYTES) {
    file = path.join(OUT, `${name}.jpg`);
    writeFileSync(file, await page.screenshot({ fullPage: true, type: "jpeg", quality: 80 }));
  } else {
    writeFileSync(file, png);
  }
  const size = statSync(file).size;
  console.log(`${path.basename(file).padEnd(42)} ${(size / 1024).toFixed(0).padStart(6)} KB  ${route}`);
  for (const p of problems) console.log(`    ! ${p}`);
  await context.close();
  return { file, route, problems };
}

// ---------- PDF ----------
const PDF_SCRIPT = String.raw`
import json, sys
from PIL import Image, ImageDraw, ImageFont
entries, out = json.loads(sys.argv[1]), sys.argv[2]
def font(size, bold=False):
    for f in (("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), "/usr/share/fonts/truetype/dejavu/" + ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)
pages = []
for e in entries:
    im = Image.open(e["file"]).convert("RGB")
    # keep the PDF light: desktop shots at most 1200 px wide, phone shots at native width
    max_w = 1200 if im.width > 1200 else im.width
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    band = 96 if im.width >= 800 else 84
    page = Image.new("RGB", (max(im.width, 560), im.height + band), "white")
    d = ImageDraw.Draw(page)
    d.rectangle([0, 0, page.width, band - 1], fill=(28, 25, 23))
    d.text((24, 16), e["title"], fill="white", font=font(28 if im.width >= 800 else 20, True))
    d.text((24, band - 34), e["subtitle"], fill=(214, 211, 209), font=font(18 if im.width >= 800 else 14))
    page.paste(im, ((page.width - im.width) // 2, band))
    pages.append(page)
# PDF viewers cap a page at 200 in (14400 pt); pick a resolution per document that keeps the tallest page under it
res = max(72.0, max(p.height for p in pages) * 72.0 / 14000)
pages[0].save(out, "PDF", save_all=True, append_images=pages[1:], resolution=res, quality=72, optimize=True)
print(out, len(pages), "pages")
`;

function buildPdf(shots) {
  const entries = shots.map((s) => ({
    file: s.file,
    title: `${s.title} — ${s.width}×${s.height}${s.variant ? ` · ${s.variant}` : ""}`,
    subtitle: `${s.route}   (${path.basename(s.file)})`,
  }));
  const r = spawnSync(PYTHON, ["-c", PDF_SCRIPT, JSON.stringify(entries), path.join(OUT, "wireframes.pdf")], {
    stdio: "inherit",
  });
  if (r.status !== 0) throw new Error(`PDF build failed (python: ${PYTHON})`);
}

// ---------- main ----------
async function main() {
  const key = coopKey();
  if (!key) console.warn("! no BP_COOP_KEY / BP_COOP_KEY_FILE: console pages will show the sign-in screen");

  let piece = arg("piece");
  if (!piece && key) {
    const pieces = await api("/coop/pieces", { headers: { "X-Coop-Key": key } });
    piece = pieces.find((p) => p.status === "active")?.id;
  }
  if (!piece) throw new Error("no piece id: pass --piece BP-XXXXXX");

  let authentic = arg("authentic");
  let mismatch = arg("mismatch");
  if (!authentic && arg("genuine")) authentic = (await verifyPhoto(arg("genuine"), piece)).verification_id;
  if (!mismatch && arg("copied")) mismatch = (await verifyPhoto(arg("copied"), piece)).verification_id;

  const pages = [
    ["01-landing", "Landing", "/"],
    ["02-verify", "Verify (upload)", "/verify"],
    ["03-piece", "Piece page", `/v/${piece}`],
    ["04-piece-no-record", "Piece page — no record", "/v/BP-ZZZZZZ"],
    ["05-result-authentic", "Result — authentic", authentic && `/result/${authentic}`],
    ["06-result-mismatch", "Result — mismatch", mismatch && `/result/${mismatch}`],
    ["07-lab", "Lab", "/lab"],
    ["08-about", "About", "/about"],
    ["09-console-overview", "Console — overview", "/console"],
    ["10-console-pieces", "Console — pieces", "/console/pieces"],
    ["11-console-piece-detail", "Console — piece detail", `/console/pieces/${piece}`],
    ["12-console-alerts", "Console — alerts", "/console/alerts"],
    ["13-console-register", "Console — register a piece", "/console/register"],
  ];
  const variants = [
    ["14-landing-hindi", "Landing", "/", { locale: "hi" }, "Hindi"],
    ["15-console-overview-hindi", "Console — overview", "/console", { locale: "hi" }, "Hindi"],
    ["16-landing-dark", "Landing", "/", { theme: "dark" }, "dark mode"],
    ["17-console-overview-dark", "Console — overview", "/console", { theme: "dark" }, "dark mode"],
  ];

  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (/^\d\d-.*\.(png|jpg)$/.test(f) || f === "wireframes.pdf") rmSync(path.join(OUT, f));

  const browser = await chromium.launch();
  const shots = [];
  try {
    for (const [slug, title, route] of pages) {
      if (!route) {
        console.warn(`! skipping ${slug}: pass --authentic/--mismatch (or --genuine/--copied photos)`);
        continue;
      }
      for (const [width, height] of [
        [1440, 900],
        [390, 844],
      ]) {
        const s = await capture(browser, { route, name: `${slug}-${width}`, width, height, key });
        shots.push({ ...s, title, width, height });
      }
    }
    for (const [slug, title, route, opts, variant] of variants) {
      const s = await capture(browser, { route, name: `${slug}-1440`, width: 1440, height: 900, key, ...opts });
      shots.push({ ...s, title, width: 1440, height: 900, variant });
    }
  } finally {
    await browser.close();
  }

  if (!flag("no-pdf")) buildPdf(shots);
  writeReadme(shots);
  const total = readdirSync(OUT).reduce((n, f) => n + statSync(path.join(OUT, f)).size, 0);
  console.log(`\n${shots.length} screenshots, folder total ${(total / 1048576).toFixed(1)} MB -> ${path.relative(ROOT, OUT)}`);
}

function writeReadme(shots) {
  const device = (w) => (w >= 1000 ? "desktop" : "phone");
  const lines = shots.map(
    (s) =>
      `- \`${path.basename(s.file)}\` — ${s.title}${s.variant ? ` (${s.variant})` : ""}, \`${s.route}\`, ${device(s.width)} ${s.width}×${s.height}`,
  );
  const md = `# Wireframes

Full-page screenshots of every BunkarPrint page, captured from the running app with
\`scripts/capture_wireframes.mjs\` (Playwright/Chromium, device scale factor 1, English, light mode unless noted).
Desktop shots use a 1440×900 viewport and phone shots 390×844. Each image is the whole scrollable page, so it is
taller than the viewport. Very tall pages are saved as JPEG (quality 80) to keep the folder small. Elements that
are fixed to the viewport in the app are drawn as if the whole page were one tall screen: the blurred background
photo is stretched over the page, and the console's phone tab bar sits at the bottom. Data is the demo
cooperative's sample data. The two result pages come from \`X-Test-Run\` checks, so
they carry the "Test run" note.

\`wireframes.pdf\` has the same screenshots, one per page, titled with the page name and viewport.

${lines.join("\n")}
- \`wireframes.pdf\` — all of the above in one PDF, one screenshot per page

Regenerate (web app and API running with demo data; the console key comes from the environment, never from a file
in the repo):

\`\`\`bash
BP_COOP_KEY_FILE=/path/outside/repo/coopkey.txt node scripts/capture_wireframes.mjs \\
  --piece BP-XXXXXX --genuine <genuine.jpg> --copied <copied_tag.jpg>
\`\`\`
`;
  writeFileSync(path.join(OUT, "README.md"), md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
