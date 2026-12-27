/**
 * The Definition-of-Done journey, end to end, with synthetic test photos:
 *   1. register a piece with 3 captures in the console
 *   2. verify the same cloth            -> AUTHENTIC
 *   3. the same tag on different cloth  -> MISMATCH
 *   4. a second mismatch                -> piece flagged, alert in the console, red banner on its page
 *   5. an unknown tag                   -> NO RECORD; a blurry photo -> retake
 *   + tampering with the certificate JSON turns the browser's signature check invalid
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

const API = (process.env.E2E_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const ADMIN = process.env.E2E_ADMIN_KEY ?? "dev-admin-key";
const PY = process.env.E2E_PYTHON ?? path.resolve(__dirname, "../../../services/api/.venv/bin/python");
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function randomId() {
  return "BP-" + Array.from({ length: 6 }, () => CROCKFORD[Math.floor(Math.random() * 32)]).join("");
}

const PIECE = randomId();
const UNKNOWN = randomId();
let coopKey = "";
let photos = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }, testInfo) => {
  if (testInfo.project.name === "phone") return;
  const coop = await request.post(`${API}/api/v1/admin/cooperatives`, {
    headers: { "X-Admin-Key": ADMIN, "X-Test-Run": "1" },
    data: { name: "E2E Cooperative (test)", district: "Varanasi", is_demo: true },
  });
  expect(coop.status(), await coop.text()).toBe(201);
  coopKey = (await coop.json()).api_key;
  const weaver = await request.post(`${API}/api/v1/weavers`, {
    headers: { "X-Coop-Key": coopKey },
    data: { display_name: "E2E Weaver (sample)", cluster: "Madanpura", craft: "Banarasi silk", consent_public: true },
  });
  expect(weaver.status()).toBe(201);
  photos = mkdtempSync(path.join(tmpdir(), "bp-e2e-"));
  execFileSync(PY, [path.resolve(__dirname, "../../../scripts/make_synthetic_photos.py"), "--piece", PIECE, "--unknown", UNKNOWN,
    "--app-url", baseURL ?? "http://localhost:3000", "--out", photos], { stdio: "inherit" });
});

async function asCoop(page: Page) {
  await page.addInitScript((k) => {
    localStorage.setItem("bp.coopKey", k);
    localStorage.setItem("bp.locale", "en");
  }, coopKey);
}

async function verifyPhoto(page: Page, file: string, pieceId?: string) {
  await page.goto(pieceId ? `/verify?piece=${pieceId}` : "/verify");
  await page.getByTestId("gallery-input").setInputFiles(path.join(photos, file));
  await page.waitForURL(/\/result\//, { timeout: 90_000 });
  const hero = page.getByTestId("verdict-hero");
  await expect(hero).toBeVisible();
  return hero.getAttribute("data-verdict");
}

test("1. register a piece with three captures in the console", async ({ page }) => {
  await asCoop(page);
  await page.goto("/console/register");
  await page.getByRole("radio", { name: /E2E Weaver/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Piece title").fill("E2E saree (test)");
  await page.getByLabel("Days on the loom").fill("12");
  await page.getByLabel("I already have a printed tag").check();
  await page.getByLabel("ID printed on the tag").fill(PIECE);
  await page.getByRole("button", { name: "Create piece & tag" }).click();
  await expect(page.getByText(`Piece ${PIECE} created`)).toBeVisible();
  await page.getByRole("button", { name: /Tag is on the cloth/ }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByTestId(`capture-file-${i}`).setInputFiles(path.join(photos, `enroll_${i + 1}.jpg`));
    await expect(page.getByText("Accepted").nth(i)).toBeVisible({ timeout: 60_000 });
  }
  await expect(page.getByText("Three consistent photos")).toBeVisible();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: "Create signed certificate" }).click();
  await expect(page.getByTestId("signature-valid").first()).toBeVisible({ timeout: 60_000 });
});

test("2. the same cloth verifies as AUTHENTIC", async ({ page }) => {
  expect(await verifyPhoto(page, "genuine.jpg", PIECE)).toBe("authentic");
  await expect(page.getByTestId("signature-valid").first()).toBeVisible();
});

test("3. the same tag on different cloth is a MISMATCH", async ({ page }) => {
  expect(await verifyPhoto(page, "copied_1.jpg")).toBe("mismatch");
});

test("4. a second mismatch flags the piece and raises a console alert", async ({ page }) => {
  expect(await verifyPhoto(page, "copied_2.jpg")).toBe("mismatch");
  await page.goto(`/v/${PIECE}`);
  await expect(page.getByText(/Copies of this tag are circulating/).first()).toBeVisible();
  await asCoop(page);
  await page.goto("/console/alerts");
  await expect(page.getByText(PIECE).first()).toBeVisible();
});

test("5. an unknown tag is NO RECORD and a blurry photo asks for a retake", async ({ page }) => {
  expect(await verifyPhoto(page, "unknown.jpg")).toBe("no_record");
  expect(await verifyPhoto(page, "blurry.jpg", PIECE)).toBe("bad_capture");
  await expect(page.getByText(/blurry/i).first()).toBeVisible();
});

test("6. editing the certificate JSON makes the signature invalid", async ({ page }) => {
  await page.goto(`/v/${PIECE}`);
  await expect(page.getByTestId("signature-valid").first()).toBeVisible();
  await page.getByRole("button", { name: /Show certificate/ }).click();
  const json = page.getByTestId("certificate-json");
  const original = await json.inputValue();
  await json.fill(original.replace(PIECE, UNKNOWN));
  await expect(page.getByTestId("signature-invalid").first()).toBeVisible();
});

test("phone: landing page shows live stats and switches to Hindi @phone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("fingerprint");
  await page.getByRole("button", { name: "हिंदी में देखें" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("फ़िंगरप्रिंट");
});
