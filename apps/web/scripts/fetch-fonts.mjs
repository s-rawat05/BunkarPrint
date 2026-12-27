// Fetch Satoshi (ITF Free Font License, https://www.fontshare.com/fonts/satoshi) from Fontshare and
// self-host it from /public/fonts/satoshi. The files are not committed to git. If the download fails
// (offline build), the site falls back to Plus Jakarta Sans and the build continues.
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "public", "fonts", "satoshi");
const weights = [400, 500, 700];

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  await mkdir(out, { recursive: true });
  if ((await Promise.all(weights.map((w) => exists(path.join(out, `Satoshi-${w}.woff2`))))).every(Boolean)) {
    console.log("[fonts] Satoshi already present");
    return;
  }
  const css = await (await fetch(`https://api.fontshare.com/v2/css?f[]=satoshi@${weights.join(",")}&display=swap`)).text();
  const blocks = css.split("@font-face").slice(1);
  for (const block of blocks.filter((b) => /font-family:\s*'Satoshi'/.test(b))) {
    const weight = /font-weight:\s*(\d+)/.exec(block)?.[1];
    const url = /url\('([^']+\.woff2)'\)/.exec(block)?.[1];
    if (!weight || !url) continue;
    const res = await fetch(url.startsWith("//") ? `https:${url}` : url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    await writeFile(path.join(out, `Satoshi-${weight}.woff2`), Buffer.from(await res.arrayBuffer()));
    console.log(`[fonts] Satoshi ${weight} downloaded`);
  }
}

main().catch((err) => {
  console.warn(`[fonts] Could not fetch Satoshi (${err.message}); falling back to Plus Jakarta Sans.`);
});
