import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a running stack (docker compose, the dev servers, or production).
 *   E2E_BASE_URL   web app            (default http://localhost:3000)
 *   E2E_API_URL    API                (default http://localhost:8000)
 *   E2E_ADMIN_KEY  ADMIN_BOOTSTRAP_KEY of that API (default dev-admin-key)
 *   E2E_PYTHON     Python with the API package installed (default ../../services/api/.venv/bin/python)
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 240_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
    // Everything the tests create is stored as test traffic: excluded from public stats, and it can
    // never flag a real piece (Clone Radar only counts test mismatches against test pieces).
    extraHTTPHeaders: { "X-Test-Run": "1" },
    screenshot: "only-on-failure",
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] }, grep: /@phone/ },
  ],
});
