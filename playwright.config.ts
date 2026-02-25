import { defineConfig } from "playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4174);
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;
const e2eBypassSecret = process.env.E2E_AUTH_BYPASS_SECRET;

const extraHTTPHeaders: Record<string, string> = {};
if (e2eBypassSecret) {
  extraHTTPHeaders["x-e2e-auth-secret"] = e2eBypassSecret;
}

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"]],
  outputDir: ".tmp/playwright/test-results",
  use: {
    baseURL,
    trace: "on-first-retry",
    extraHTTPHeaders,
  },
  webServer: {
    command: `bun run preview -- --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ?? "e2e-better-auth-secret",
    },
  },
});
