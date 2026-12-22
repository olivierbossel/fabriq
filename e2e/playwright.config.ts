import { createHash } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests of the timbr app in its browser preview (the desktop app's front end on Vite, `platform.kind ===
 * "browser"`: settings and projects in localStorage, files by download and upload). Each test starts in a fresh
 * browser context, so with an empty localStorage: the first launch. Desktop-only paths (Tauri commands, native menu,
 * local models) are not covered here.
 *
 * The app is built first (a few seconds), which loads much faster than the dev server. E2E_DEV=1, or UI mode, takes the dev
 * server instead: changes show without a new build, with readable errors (`pnpm --filter @timbr/e2e e2e:ui`).
 */
const DEV = !!process.env.E2E_DEV || process.argv.includes("--ui");
/** A port of its own for each checkout: worktrees can run their tests at the same time, and never test each other's app. */
const PORT = Number(process.env.E2E_PORT ?? 15300 + (createHash("sha1").update(import.meta.dirname).digest().readUInt16BE(0) % 600));
/** The 3D views on the graphics card, where there is one: without it they take nearly all the time of the tests. GitHub's runners have none. */
/** E2E_APP=0 or E2E_SITE=0 leaves out the app's or the website's tests, and the server they need (CI runs them apart). */
const APP = process.env.E2E_APP !== "0";
const SITE = process.env.E2E_SITE !== "0";
/** The website (apps/website), built with a fake PostHog key so that the consent banner shows; its own port. */
const SITE_PORT = PORT + 1000;
const SITE_ENV = { SITE_OUT_DIR: "../../e2e/.site", PUBLIC_POSTHOG_KEY: "phc_e2e", PUBLIC_POSTHOG_HOST: "https://posthog.e2e.test", PUBLIC_TURNSTILE_SITE_KEY: "" };
const GL = process.env.CI || process.env.E2E_SOFTWARE_GL ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  : process.platform === "darwin" ? ["--use-angle=metal", "--ignore-gpu-blocklist"]
  : process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"]
  : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Generous: without a graphics card, the 3D views freeze the page for many seconds.
  timeout: process.env.CI ? 180_000 : 120_000,
  // Before GitHub stops the machine (30 min), which would leave no report of what failed.
  globalTimeout: process.env.CI ? 26 * 60_000 : 0,
  expect: { timeout: 25_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    acceptDownloads: true,
  },
  projects: [
    ...(!APP ? [] : [{
      name: "chromium",
      testIgnore: /website\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        launchOptions: { args: GL },
      },
    }]),
    ...(!SITE ? [] : [{
      name: "website",
      testMatch: /website\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${SITE_PORT}` },
    }]),
  ],
  webServer: [...(!APP ? [] : [{
    command: DEV
      ? `pnpm --filter @timbr/desktop exec vite --port ${PORT} --strictPort --bypass-lock`
      : `pnpm --filter @timbr/desktop exec vite build --config vite.e2e.config.ts --logLevel warn && pnpm --filter @timbr/desktop exec vite preview --config vite.e2e.config.ts --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: DEV,
    timeout: 120_000,
  }]), ...(!SITE ? [] : [{
    // Astro keeps its optimised images in node_modules/.astro: only the first build is long.
    command: `pnpm --filter @timbr/website exec astro build --silent && pnpm --filter @timbr/website exec astro preview --ignore-lock --port ${SITE_PORT}`,
    env: SITE_ENV,
    url: `http://localhost:${SITE_PORT}/en/`,
    reuseExistingServer: DEV,
    timeout: Number(process.env.E2E_SITE_TIMEOUT ?? 600_000),
  }])],
});
