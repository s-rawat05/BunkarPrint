#!/usr/bin/env node
/**
 * Record the ~30 s README demo: landing → "Why a QR code isn't enough" → cooperative console →
 * verify the genuine cloth (AUTHENTIC) → verify the same tag on other cloth (MISMATCH).
 *
 *   node scripts/record_demo_gif.mjs --piece BP-XXXXXX --genuine <genuine.jpg> --copied <copied_tag.jpg>
 *
 * Writes docs/demo.mp4 (H.264) and docs/demo.gif (960 px, 12 fps, palettegen/paletteuse). Needs ffmpeg,
 * the web app (WEB_URL, default http://localhost:3000) and the API it talks to, running with demo data.
 * The console needs a cooperative key from the environment — never hard-code it:
 *   BP_COOP_KEY=<key>   or   BP_COOP_KEY_FILE=/path/outside/the/repo/coopkey.txt
 * Every request carries `X-Test-Run: 1`, so the two verifications are stored as test traffic: public stats stay
 * clean and the copied-tag upload never flags the real piece.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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

const argv = process.argv.slice(2);
const arg = (name, def = undefined) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
};

const WEB = (process.env.WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PIECE = arg("piece");
const GENUINE = arg("genuine");
const COPIED = arg("copied");
const OUT_MP4 = path.resolve(ROOT, arg("mp4", "docs/demo.mp4"));
const OUT_GIF = path.resolve(ROOT, arg("gif", "docs/demo.gif"));
const SIZE = { width: 1280, height: 800 };

if (!PIECE || !GENUINE || !COPIED) {
  console.error("usage: node scripts/record_demo_gif.mjs --piece BP-XXXXXX --genuine <photo> --copied <photo>");
  process.exit(2);
}
for (const f of [GENUINE, COPIED]) if (!existsSync(f)) throw new Error(`missing photo: ${f}`);
const KEY = (process.env.BP_COOP_KEY ?? (process.env.BP_COOP_KEY_FILE ? readFileSync(process.env.BP_COOP_KEY_FILE, "utf8") : "")).trim();
if (!KEY) throw new Error("set BP_COOP_KEY or BP_COOP_KEY_FILE for the console scene");

const HIDE_DEV_OVERLAY = "nextjs-portal{display:none!important}";

async function newContext(browser, video) {
  const context = await browser.newContext({
    viewport: SIZE,
    deviceScaleFactor: 1,
    colorScheme: "light",
    locale: "en-US",
    ...(video ? { recordVideo: { dir: video, size: SIZE } } : {}),
  });
  await context.setExtraHTTPHeaders({ "X-Test-Run": "1" });
  await context.addInitScript((k) => {
    localStorage.setItem("bp.coopKey", k);
    localStorage.setItem("bp.theme", "light");
    localStorage.setItem("bp.locale", "en");
  }, KEY);
  // The dev-overlay badge is injected after load; keep it hidden on every document.
  await context.addInitScript((css) => {
    const add = () => {
      const s = document.createElement("style");
      s.textContent = css;
      document.head.appendChild(s);
    };
    if (document.head) add();
    else document.addEventListener("DOMContentLoaded", add);
  }, HIDE_DEV_OVERLAY);
  return context;
}

/** Eased scroll so the video reads as a person scrolling, not a jump cut. */
async function smoothScrollTo(page, target, ms = 1200) {
  await page.evaluate(
    async ([to, dur]) => {
      const from = window.scrollY;
      const y = typeof to === "string" ? document.querySelector(to).getBoundingClientRect().top + from - 72 : to;
      const t0 = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          const e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
          window.scrollTo(0, from + (y - from) * e);
          if (p < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
    },
    [target, ms],
  );
}

async function verifyScene(page, photo, expected) {
  await page.goto(`${WEB}/verify?piece=${PIECE}`, { waitUntil: "load" });
  await page.waitForTimeout(1000);
  await page.getByTestId("gallery-input").setInputFiles(photo);
  await page.waitForURL(/\/result\//, { timeout: 90_000 });
  const hero = page.getByTestId("verdict-hero");
  await hero.waitFor({ state: "visible", timeout: 30_000 });
  const verdict = await hero.getAttribute("data-verdict");
  if (verdict !== expected) console.warn(`! expected ${expected}, got ${verdict}`);
  // Hold on the verdict; at 1280×800 the browser's signature check is already in view below it.
  await page.waitForTimeout(3300);
  return verdict;
}

async function main() {
  const browser = await chromium.launch();

  // 1) Warm-up pass (not recorded): the dev server compiles each route on first hit.
  {
    const ctx = await newContext(browser, null);
    const p = await ctx.newPage();
    for (const r of ["/", "/console", `/verify?piece=${PIECE}`, `/v/${PIECE}`]) {
      await p.goto(WEB + r, { waitUntil: "load", timeout: 120_000 });
      await p.waitForTimeout(1500);
    }
    await ctx.close();
  }

  // 2) The recorded take.
  const videoDir = mkdtempSync(path.join(tmpdir(), "bp-demo-"));
  const ctx = await newContext(browser, videoDir);
  const page = await ctx.newPage();
  const tStart = Date.now();
  await page.goto(`${WEB}/`, { waitUntil: "load" });
  const trim = (Date.now() - tStart) / 1000; // cut the blank page before the first paint

  await page.waitForTimeout(3100); // hero entrance, then a beat on the headline
  await smoothScrollTo(page, "#qr-title", 1400); // "Why a QR code isn't enough"
  await page.waitForTimeout(3400);

  await page.goto(`${WEB}/console`, { waitUntil: "load" });
  await page.waitForTimeout(3600); // console entrance animation

  const v1 = await verifyScene(page, GENUINE, "authentic");
  const v2 = await verifyScene(page, COPIED, "mismatch");

  const video = page.video();
  await ctx.close();
  await browser.close();
  const webm = await video.path();
  console.log(`verdicts: ${v1}, ${v2}; raw video ${webm}; trimming ${trim.toFixed(2)} s`);

  // 3) Encode.
  const ff = (args) => {
    const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(" ")}`);
  };
  ff(["-ss", trim.toFixed(2), "-i", webm, "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p",
    "-r", "25", "-movflags", "+faststart", "-an", OUT_MP4]);
  const gifFilter = (w, colors) =>
    `fps=12,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];` +
    `[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
  // Shrink the palette until the GIF fits the README budget (≤ 8 MB).
  for (const colors of [192, 128, 96, 64]) {
    ff(["-i", OUT_MP4, "-vf", gifFilter(960, colors), "-loop", "0", OUT_GIF]);
    if (statSync(OUT_GIF).size <= 8 * 1024 * 1024) break;
  }
  rmSync(videoDir, { recursive: true, force: true });
  for (const f of [OUT_MP4, OUT_GIF]) console.log(`${path.relative(ROOT, f)}  ${(statSync(f).size / 1048576).toFixed(2)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
