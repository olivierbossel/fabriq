import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests of the timbr app in its browser preview (the desktop app's front end on Vite, `platform.kind ===
 * "browser"`: settings and projects in localStorage, files by download and upload). Each test starts in a fresh
 * browser context, so with an empty localStorage: the first launch. Desktop-only paths (Tauri commands, native menu,
 * local models) are not covered here.
 */
const PORT = 1530;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: process.env.CI ? 120_000 : 60_000,
  // GitHub runners are about three times slower than a recent Mac.
  expect: { timeout: process.env.CI ? 25_000 : 10_000 },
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
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        // WebGL for the 3D views without a GPU.
        launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
      },
    },
  ],
  webServer: {
    command: `pnpm --filter @timbr/desktop exec vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
