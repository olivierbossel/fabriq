import type { Page } from "@playwright/test";
import { expect, SAMPLE, test } from "./fixtures";

/**
 * The interface of app updates. The browser preview has no updater, so the module that calls the shell
 * (`src/lib/updates/api.ts`) is replaced by one a test drives; downloading and installing themselves are the shell's.
 */
async function withUpdater(page: Page, fake: { version: string | null; failCheck?: boolean; checkMs?: number; failDownload?: string }) {
  await page.route("**/src/lib/updates/api.ts*", (route) => route.fulfill({
    contentType: "text/javascript",
    body: `
      const fake = ${JSON.stringify(fake)};
      export const DOWNLOAD_PAGE = "https://example.test/releases";
      export const updatesApi = {
        available: true,
        check: async () => { await new Promise((r) => setTimeout(r, fake.checkMs ?? 0)); if (fake.failCheck) throw "network: offline"; return fake.version && { version: fake.version }; },
        download: async (progress) => {
          if (fake.failDownload) throw fake.failDownload;
          progress({ downloaded: 42, total: 100 });
          await new Promise((r) => setTimeout(r, 800));
        },
        install: async () => { window.installed = (window.installed ?? 0) + 1; },
      };`,
  }));
}
const installs = (page: Page) => page.evaluate(() => (window as { installed?: number }).installed ?? 0);

test.describe("Updates", () => {
  test("the browser preview says nothing about updates", async ({ app }) => {
    await app.launch();
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "About" }).click();
    await expect(settings).toContainText(/Fabriq \d+\.\d+\.\d+/);
    await expect(settings.getByRole("button", { name: "Check for updates" })).toHaveCount(0);
  });

  test("a new version is announced after launch and installed on click", async ({ app, page }) => {
    await withUpdater(page, { version: "9.9.9" });
    await app.launch();
    const notice = page.getByRole("listitem").filter({ hasText: "Fabriq 9.9.9 is available" });
    await expect(notice).toBeVisible();
    expect(await installs(page)).toBe(0);
    await notice.getByRole("button", { name: "Install and restart" }).click();
    await expect(page.getByText("Downloading Fabriq 9.9.9… 42%")).toBeVisible();
    await expect(page.getByRole("alertdialog", { name: "Installing Fabriq 9.9.9…" })).toBeVisible();
    await expect.poll(() => installs(page)).toBe(1);
  });

  test("the notice stays when the window draws late (hidden behind another)", async ({ app, page }) => {
    await withUpdater(page, { version: "9.9.9", checkMs: 100 });
    await page.addInitScript(() => {
      window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 600);
    });
    await app.launch();
    await expect(page.getByRole("button", { name: "Install and restart" })).toBeVisible();
    await page.waitForTimeout(2000);
    await expect(page.getByRole("button", { name: "Install and restart" })).toBeVisible();
  });

  test("Later puts the notice away; Settings still offers the update", async ({ app, page }) => {
    await withUpdater(page, { version: "9.9.9" });
    await app.launch();
    await page.getByRole("button", { name: "Later" }).click();
    await expect(page.getByRole("button", { name: "Later" })).toHaveCount(0);
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "About" }).click();
    await expect(settings.getByRole("status")).toHaveText("Fabriq 9.9.9 is available");
    await settings.getByRole("button", { name: "Install and restart" }).click();
    await expect.poll(() => installs(page)).toBe(1);
  });

  test("Check for updates says when Fabriq is up to date", async ({ app, page }) => {
    await withUpdater(page, { version: null });
    await app.launch();
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "About" }).click();
    await settings.getByRole("button", { name: "Check for updates" }).click();
    await expect(settings.getByRole("status")).toHaveText(/^Fabriq \d+\.\d+\.\d+ is the latest version\.$/);
  });

  test("a failed check is told in Settings", async ({ app, page }) => {
    await withUpdater(page, { version: null, failCheck: true });
    await app.launch();
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "About" }).click();
    await settings.getByRole("button", { name: "Check for updates" }).click();
    await expect(settings.getByRole("status")).toContainText("The update server did not answer");
  });

  test("a failed download keeps the app as it is and links to the download page", async ({ app, page }) => {
    await withUpdater(page, { version: "9.9.9", failDownload: "signature: bad" });
    await app.launch();
    await page.getByRole("button", { name: "Install and restart" }).click();
    await expect(page.getByText("Fabriq 9.9.9 was not installed")).toBeVisible();
    await expect(page.getByRole("button", { name: "Download page" })).toBeVisible();
    expect(await installs(page)).toBe(0);
  });

  test("unsaved changes are asked about before installing, the field being typed in included", async ({ app, page }) => {
    await withUpdater(page, { version: "9.9.9" });
    await app.launch();
    await app.openProject();
    const editor = page.getByRole("complementary", { name: "Editor" });
    await editor.getByRole("button", { name: /^Dimensions / }).click();
    await editor.getByRole("combobox", { name: "Height" }).fill("2100");
    // Typed and not confirmed: it counts too.
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("dialog", { name: "Search and commands" }).getByRole("option", { name: "Fabriq 9.9.9 is available › Install and restart" }).click();
    const ask = page.getByRole("alertdialog", { name: `Save the changes to ${SAMPLE}?` });
    await ask.getByRole("button", { name: "Cancel" }).click();
    expect(await installs(page)).toBe(0);
    await page.getByRole("button", { name: "Install and restart" }).click();
    await ask.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(() => installs(page), { timeout: 20_000 }).toBe(1);
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain("2100");
  });
});
