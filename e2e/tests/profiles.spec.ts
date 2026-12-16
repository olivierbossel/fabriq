import type { Browser, Locator, Page } from "@playwright/test";
import { App, expect, SAMPLE, test } from "./fixtures";
import { fake, withFolders } from "./folders.fake";

/** A second computer on the same shared folder. */
async function colleague(browser: Browser, disk: Map<string, string>) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL!, viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const page = await context.newPage();
  await withFolders(page, {}, disk, "Marc");
  return { page, app: new App(page), context };
}

async function menu(page: Page, item: string | RegExp) {
  await page.getByRole("button", { name: /^Profile in use/ }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/** Connects the share as the profiles folder; leaves its dialog open. */
async function connect(app: App, page: Page): Promise<{ tab: Locator; place: Locator }> {
  const tab = await app.overlayTab("Profile");
  await menu(page, "Profiles folder…");
  const dialog = page.getByRole("dialog", { name: /^Choose the profiles folder/ });
  await dialog.getByRole("button", { name: /^New SMB share…/ }).click();
  await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
  await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
  await dialog.getByRole("textbox", { name: "Password" }).fill("secret");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await dialog.getByRole("button", { name: "atelier" }).click();
  await dialog.getByRole("button", { name: "Use atelier" }).click();
  return { tab, place: page.getByRole("dialog", { name: /^Profiles folder/ }) };
}

async function renameSaw(tab: Locator, name: string) {
  await tab.getByRole("row", { name: "Select saw" }).click();
  await tab.getByRole("textbox", { name: "Name" }).fill(name);
  await tab.getByRole("textbox", { name: "Name" }).blur();
}
const saw = (tab: Locator) => tab.getByRole("row", { name: "Select saw" });

/** Anna's profile "Atelier", published with the dark theme; Marc uses it. */
async function shared(app: App, page: Page, browser: Browser) {
  const disk = new Map<string, string>();
  await withFolders(page, {}, disk);
  await app.launch();
  const { tab, place } = await connect(app, page);
  await expect(place.getByText("No profile yet.")).toBeVisible();
  await page.keyboard.press("Escape");
  await menu(page, "Rename…");
  await page.getByRole("dialog", { name: "Rename the profile" }).getByRole("textbox", { name: "Name" }).fill("Atelier");
  await page.keyboard.press("Enter");
  await app.overlayTab("Settings");
  await page.getByRole("radio", { name: "Dark" }).click();
  await app.overlayTab("Profile");
  await page.getByRole("button", { name: "Publish…" }).click();
  const publish = page.getByRole("dialog", { name: /^Publish Atelier/ });
  await expect(publish.getByRole("textbox", { name: "Signed" })).toHaveValue("Anna");
  await publish.getByRole("textbox", { name: "Note" }).fill("First");
  await page.screenshot({ path: test.info().outputPath("publish-first.png") });
  await publish.getByRole("button", { name: "Publish version 1" }).click();
  await expect(page.getByText("Atelier, version 1 published")).toBeVisible();

  const marc = await colleague(browser, disk);
  await marc.app.launch();
  const m = await connect(marc.app, marc.page);
  await expect(m.place.getByRole("listitem").filter({ hasText: "Atelier" })).toBeVisible();
  await marc.page.waitForTimeout(300);
  await marc.page.screenshot({ path: test.info().outputPath("place.png") });
  await m.place.getByRole("button", { name: "Use", exact: true }).click();
  await expect(marc.page.getByText("Atelier is in use")).toBeVisible();
  return { disk, tab, marc: { ...marc, tab: m.tab } };
}

async function publishSaw(page: Page, tab: Locator, name: string, version: number, note = "") {
  await renameSaw(tab, name);
  await expect(page.getByText(/^(Unpublished changes|Version \d+ available)$/)).toBeVisible();
  await page.getByRole("button", { name: "Publish…" }).click();
  const publish = page.getByRole("dialog", { name: /^Publish Atelier/ });
  await expect(publish.getByRole("cell", { name })).toBeVisible();
  if (note) await publish.getByRole("textbox", { name: "Note" }).fill(note);
  await page.screenshot({ path: test.info().outputPath(`publish-${version}.png`) });
  await publish.getByRole("button", { name: /^Publish version/ }).click();
}

test.describe("Shared profiles", () => {
  test.setTimeout(120_000);

  test("a profile with its settings is used on another computer, and a new version offered", async ({ app, page, browser }) => {
    const { tab, marc } = await shared(app, page, browser);
    // The theme came with it, at once.
    await expect(marc.page.locator("html")).toHaveClass(/dark/);

    await publishSaw(page, tab, "Saw v2", 2, "New saw");
    await expect(page.getByText("Atelier, version 2 published")).toBeVisible();
    await expect(page.getByText("Unpublished changes")).toBeHidden();

    await menu(marc.page, "Look for new versions");
    const notice = marc.page.getByRole("listitem").filter({ hasText: "New version of Atelier (2)" });
    await expect(notice).toContainText("Anna · New saw");
    await marc.page.waitForTimeout(600);
    await marc.page.screenshot({ path: test.info().outputPath("notice.png") });
    await notice.getByRole("button", { name: "What changed" }).click();
    const version = marc.page.getByRole("dialog", { name: "Atelier, version 2" });
    await expect(version.getByRole("cell", { name: "Saw v2" })).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("version.png") });
    await version.getByRole("button", { name: "Use", exact: true }).click();
    await expect(saw(marc.tab)).toContainText("Saw v2");
    await expect(notice).toBeHidden();
    await marc.context.close();
  });

  test("two people changed it: the choice is asked, and nothing is lost", async ({ app, page, browser }) => {
    const { tab, marc } = await shared(app, page, browser);
    await publishSaw(page, tab, "Anna's saw", 2);
    await expect(page.getByText("version 2 published")).toBeVisible();

    await publishSaw(marc.page, marc.tab, "Marc's saw", 2);
    const publish = marc.page.getByRole("dialog", { name: /^Publish Atelier/ });
    await expect(publish.getByText("Anna published version 2 in the meantime.")).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("conflict.png") });
    await publish.getByRole("button", { name: "See it" }).click();
    const version = marc.page.getByRole("dialog", { name: "Atelier, version 2" });
    await expect(version.getByText(/^You have an unpublished change/)).toBeVisible();
    await version.getByRole("button", { name: "Use", exact: true }).click();
    await expect(saw(marc.tab)).toContainText("Anna's saw");
    await marc.page.waitForTimeout(2000); // the edits of the screen that was replaced must not come back
    await expect(saw(marc.tab)).toContainText("Anna's saw");

    await marc.page.getByRole("button", { name: "History" }).click();
    const history = marc.page.getByRole("dialog", { name: "History of Atelier" });
    await history.getByRole("button", { name: "Show changes" }).click();
    await expect(history.getByRole("cell", { name: "Anna's saw" })).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("history.png") });
    await history.getByRole("region", { name: "Put aside on this computer" }).getByRole("button", { name: "Restore…" }).click();
    await marc.page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect(saw(marc.tab)).toContainText("Marc's saw");
    await expect(marc.page.getByText("Unpublished changes")).toBeVisible();
    await marc.context.close();
  });

  test("offline, the app keeps its copy; back online, it publishes", async ({ app, page }) => {
    await withFolders(page, {});
    await app.launch();
    const { tab, place } = await connect(app, page);
    await place.getByRole("button", { name: /^Publish .* here…$/ }).click();
    await fake.offline(page, true);
    await page.getByRole("button", { name: "Publish version 1" }).click();
    await expect(page.getByRole("alert")).toContainText("The server does not answer");
    await fake.offline(page, false);
    await page.getByRole("button", { name: "Publish version 1" }).click();
    await expect(page.getByText("version 1 published")).toBeVisible();
    await expect(saw(tab)).toBeVisible();
  });

  test("several profiles: each keeps its content, and a project offers to switch to its own", async ({ app, page }) => {
    await withFolders(page, {});
    await app.openSample(); // the project now remembers the profile
    await app.overlayTabFromProject("Profile");
    await menu(page, "New profile…");
    const dialog = page.getByRole("dialog", { name: "New profile" });
    await dialog.getByRole("textbox", { name: "Name" }).fill("Essais");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Profile in use: Essais" })).toBeVisible();
    const tab = page.getByRole("tabpanel", { name: "Profile" });
    await renameSaw(tab, "Test saw");
    await page.waitForTimeout(2000);
    await page.reload();

    const ask = page.getByRole("alertdialog", { name: /^This project was made with Atelier Demo/ });
    await expect(ask).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("project.png") });
    await ask.getByRole("button", { name: /^Switch to Atelier Demo/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.overlayTabFromProject("Profile");
    await expect(saw(tab)).not.toContainText("Test saw");
    await menu(page, /^Essais/);
    await expect(saw(tab)).toContainText("Test saw");
    await page.getByRole("button", { name: /^Profile in use/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: test.info().outputPath("menu.png") });
  });
});
