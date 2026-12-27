// Copy evaluation outputs (eval/results*.json + plots) into public/eval so /about renders the numbers
// produced by eval/run_eval.py — never hand-typed values. Missing files simply mean "Not yet measured".
import { cp, mkdir, rm, access, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const evalDir = path.resolve(here, "..", "..", "..", "eval");
const out = path.resolve(here, "..", "public", "eval");

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const present = [];
for (const f of ["results.json", "results_synthetic.json"]) {
  const src = path.join(evalDir, f);
  if (await exists(src)) {
    await cp(src, path.join(out, f));
    present.push(f);
    console.log(`[eval] ${f}`);
  } else {
    console.log(`[eval] ${f} not found (shown as "Not yet measured")`);
  }
}
await writeFile(path.join(out, "manifest.json"), JSON.stringify({ files: present }, null, 2) + "\n");
if (await exists(path.join(evalDir, "plots"))) await cp(path.join(evalDir, "plots"), path.join(out, "plots"), { recursive: true });
