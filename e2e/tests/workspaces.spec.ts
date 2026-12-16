import type { Browser, Locator, Page } from "@playwright/test";
import { App, expect, SAMPLE, test } from "./fixtures";
import { fake, newComputer, withFolders } from "./folders.fake";

const start = (page: Page) => page.getByRole("region", { name: "Open your workspace" });
const menuButton = (page: Page) => page.getByRole("button", { name: /^Workspace: / });
const saw = (tab: Locator) => tab.getByRole("row", { name: "Select saw" });

async function menu(page: Page, item: string | RegExp) {
  await menuButton(page).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/** Chooses the share "atelier" of the server in the folder dialog, its login typed. */
async function chooseShare(page: Page, dialog: Locator) {
  await dialog.getByRole("button", { name: /^New SMB share…/ }).click();
  await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
  await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
  await dialog.getByRole("textbox", { name: "Password" }).fill("secret");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await dialog.getByRole("button", { name: "atelier" }).click();
  await dialog.getByRole("button", { name: "Use atelier" }).click();
}

/** Another computer on the same shared folder, on its first launch. */
async function computer(browser: Browser, disk: Map<string, string>, name: string) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL!, viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const page = await context.newPage();
  await withFolders(page, {}, disk, name);
  await newComputer(page);
  return { page, app: new App(page), context };
}

/** Opens the workspace of the share from the start screen. */
async function open(page: Page) {
  await page.goto("/");
  await start(page).getByRole("button", { name: /^Open a workspace…/ }).click();
  await chooseShare(page, page.getByRole("dialog", { name: "Open a workspace" }));
}

/** Anna puts the data of her computer in the share; Marc opens it on an empty one. */
async function shared(app: App, page: Page, browser: Browser) {
  const disk = new Map<string, string>();
  await withFolders(page, {}, disk);
  await app.launch();
  await menu(page, "Choose its folder…");
  await chooseShare(page, page.getByRole("dialog", { name: "Folder of the workspace" }));
  await expect(page.getByText("The workspace is in its folder")).toBeVisible();
  const marc = await computer(browser, disk, "Marc");
  await open(marc.page);
  await expect(marc.app.panels).toBeVisible();
  return { disk, marc };
}

/** The window has the focus again: the app looks in the folder now instead of in ten seconds. */
const look = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
async function exchange(from: Page, to: Page) {
  await from.waitForTimeout(900); // what was edited is stored
  await look(from);
  await expect(from.getByRole("button", { name: /^Workspace: .*, Saved$/ }).or(from.getByRole("radiogroup", { name: "Steps" }))).toBeVisible();
  await from.waitForTimeout(700);
  await look(to);
}

async function renameSaw(tab: Locator, name: string) {
  await saw(tab).click();
  await tab.getByRole("textbox", { name: "Name" }).fill(name);
  await tab.getByRole("textbox", { name: "Name" }).blur();
}

test.describe("Workspaces", () => {
  test.setTimeout(150_000);

  test("first launch: a new workspace on a share, then opened on another computer with everything", async ({ page, app, browser }) => {
    const disk = new Map<string, string>();
    await withFolders(page, {}, disk);
    await newComputer(page);
    await page.goto("/");
    await expect(start(page).getByRole("button", { name: /^Open a workspace…/ })).toBeFocused();
    await page.screenshot({ path: test.info().outputPath("start.png") });
    await start(page).getByRole("button", { name: /^New workspace…/ }).click();
    const named = page.getByRole("dialog", { name: "New workspace" });
    await named.getByRole("textbox", { name: "Name" }).fill("Atelier Dupont");
    await named.getByRole("button", { name: "Choose a folder…" }).click();
    await chooseShare(page, page.getByRole("dialog", { name: "Where to keep the workspace" }));
    await expect(menuButton(page)).toContainText("Atelier Dupont");
    await app.createProject("Kitchen Muller", "Muller");
    await app.overlayTabFromProject("Settings");
    await page.getByRole("radio", { name: "Dark" }).click();
    const profile = await app.overlayTab("Profile");
    await renameSaw(profile, "Big saw");
    await page.waitForTimeout(1500);
    await look(page);

    const marc = await computer(browser, disk, "Marc");
    await expect.poll(() => [...disk.keys()].filter((k) => k.startsWith("items/profile.")).length).toBeGreaterThan(0);
    await page.waitForTimeout(3000);
    await open(marc.page);
    await expect(menuButton(marc.page)).toContainText("Atelier Dupont");
    await expect(marc.page.locator("html")).toHaveClass(/dark/);
    await expect(saw(await marc.app.overlayTab("Profile"))).toContainText("Big saw");
    await marc.page.screenshot({ path: test.info().outputPath("opened.png") });
    await marc.app.overlayTab("Projects");
    await marc.app.openProject("Kitchen Muller");
    // Still there at the next launch, without asking.
    await marc.page.reload();
    await expect(marc.page.getByRole("heading", { level: 1, name: "Kitchen Muller" })).toBeVisible();
    await marc.context.close();
  });

  test("the start screen: an empty folder, and giving up", async ({ page }) => {
    await withFolders(page, {});
    await newComputer(page);
    await page.goto("/");
    await start(page).getByRole("button", { name: /^Open a workspace…/ }).click();
    const dialog = page.getByRole("dialog", { name: "Open a workspace" });
    await chooseShare(page, dialog);
    await expect(dialog.getByRole("alert")).toContainText("There is no workspace in this folder");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(start(page)).toBeVisible();
    await page.reload();
    await expect(start(page)).toBeVisible();
  });

  test("projects, profile and settings changed on one computer appear on the other", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    await expect(marc.page.getByRole("button", { name: `Open ${SAMPLE}`, exact: true })).toBeVisible();
    // Each changes another part of the profile at the same time.
    await renameSaw(await app.overlayTab("Profile"), "Anna's saw");
    await marc.app.overlayTab("Settings");
    await marc.page.getByRole("radio", { name: "Dark" }).click();
    await marc.app.overlayTab("Projects");
    await marc.app.createProject("Bathroom");
    await exchange(marc.page, page);
    await exchange(page, marc.page);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await app.overlayTab("Projects");
    await expect(page.getByRole("button", { name: "Open Bathroom" })).toBeVisible();
    await expect(saw(await marc.app.overlayTabFromProject("Profile"))).toContainText("Anna's saw");
    // A deletion too.
    await page.getByRole("button", { name: "Actions for Bathroom" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await exchange(page, marc.page);
    await marc.app.overlayTab("Projects");
    await expect(marc.page.getByRole("button", { name: "Open Bathroom" })).toHaveCount(0);
    await marc.context.close();
  });

  test("a project open elsewhere is read only, until it is closed or edited anyway", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    await app.openProject();
    await expect(page.getByRole("button", { name: "Edit anyway" })).toHaveCount(0);
    await marc.app.openProject();
    const status = marc.page.getByRole("status").filter({ hasText: "Open by Anna, read only" });
    await expect(status).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("read-only.png") });

    // Nothing can be changed, and it says why.
    await marc.page.getByRole("button", { name: "Add cabinet" }).click();
    await marc.page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    await expect(marc.page.getByText("You see their changes as they are saved.")).toBeVisible();

    // Anna's change is shown in place.
    const width = page.getByRole("textbox", { name: "Width", exact: true }).first();
    for (const p of [page, marc.page]) await p.getByRole("button", { name: /^Dimensions ./ }).click();
    await width.fill("950");
    await width.press("Enter");
    const policy = page.getByRole("dialog").getByRole("button", { name: "Apply" });
    if (await policy.isVisible().catch(() => false)) await policy.click();
    await exchange(page, marc.page);
    await expect(marc.page.getByRole("textbox", { name: "Width", exact: true }).first()).toHaveValue("950", { timeout: 20_000 });
    await expect(status).toBeVisible();

    await marc.page.getByRole("button", { name: "Edit anyway" }).click();
    const ask = marc.page.getByRole("alertdialog", { name: "Edit this project too?" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(status).toBeVisible();
    await marc.page.getByRole("button", { name: "Edit anyway" }).click();
    await ask.getByRole("button", { name: "Edit anyway" }).click();
    await expect(status).toBeHidden();
    // Anna is told at her next look.
    await expect(page.getByRole("status").filter({ hasText: "Open by Marc, read only" })).toBeVisible({ timeout: 40_000 });
    await marc.app.command("Close project");
    await expect(page.getByText("The project is free: you can edit it")).toBeVisible({ timeout: 40_000 });
    await marc.context.close();
  });

  test("changed by both while offline: one is kept as a copy", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    await fake.offline(marc.page, true);
    const rename = async (p: Page, customer: string) => {
      await p.getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
      await p.getByRole("menuitem", { name: "Edit" }).click();
      const dialog = p.getByRole("dialog", { name: "Edit project" });
      await dialog.getByRole("textbox", { name: "Customer" }).fill(customer);
      await dialog.getByRole("button", { name: "Save" }).click();
      await expect(dialog).toBeHidden();
    };
    await rename(marc.page, "Marc's customer");
    await look(marc.page);
    await expect(marc.page.getByRole("button", { name: /^Workspace: .*Offline, 1 change waiting$/ })).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("offline.png") });
    await rename(page, "Anna's customer");
    await exchange(page, page);
    await fake.offline(marc.page, false);
    await exchange(marc.page, page);
    await expect(marc.page.getByText(`Your version is kept as “${SAMPLE} (Marc's copy)”.`)).toBeVisible();
    for (const p of [marc.page, page]) {
      await expect(p.getByRole("row").filter({ hasText: `${SAMPLE} (Marc's copy)` })).toContainText("Marc's customer", { timeout: 20_000 });
      await expect(p.getByRole("row").filter({ hasText: "Anna's customer" })).toBeVisible();
    }
    await marc.context.close();
  });

  test("the password of the keys: set once, refused, skipped, then typed", async ({ app, page, browser }) => {
    const disk = new Map<string, string>();
    await withFolders(page, {}, disk);
    await app.launch();
    await menu(page, "Choose its folder…");
    await chooseShare(page, page.getByRole("dialog", { name: "Folder of the workspace" }));
    await expect(page.getByText("The workspace is in its folder")).toBeVisible();
    await menu(page, "Password for the keys…");
    const dialog = page.getByRole("dialog", { name: "Password for the keys" });
    await dialog.getByRole("textbox", { name: "Password" }).fill("chene");
    await dialog.getByRole("button", { name: "Set password" }).click();
    await expect(page.getByText("The keys are in the workspace, encrypted")).toBeVisible();

    const marc = await computer(browser, disk, "Marc");
    await open(marc.page);
    const ask = marc.page.getByRole("region", { name: "Password for the keys" });
    await ask.getByRole("textbox", { name: "Password" }).fill("sapin");
    await ask.getByRole("button", { name: "Unlock" }).click();
    await expect(ask.getByRole("alert")).toHaveText("This is not the password");
    await marc.page.screenshot({ path: test.info().outputPath("password.png") });
    await ask.getByRole("button", { name: "Skip" }).click();
    await expect(marc.app.panels).toBeVisible();
    await menu(marc.page, "Password for the keys…");
    await marc.page.getByRole("dialog").getByRole("textbox", { name: "Password" }).fill("chene");
    await marc.page.getByRole("dialog").getByRole("button", { name: "Unlock" }).click();
    await expect(marc.page.getByText("The keys are ready")).toBeVisible();
    await marc.page.reload();
    await expect(marc.app.panels).toBeVisible(); // not asked again
    await marc.context.close();
  });

  test("two workspaces: each has its projects, settings and profile", async ({ app, page }) => {
    await withFolders(page, {});
    await app.launch();
    await app.createProject("Only in the first");
    await app.command("Close project");
    await menu(page, "New workspace…");
    const named = page.getByRole("dialog", { name: "New workspace" });
    await named.getByRole("textbox", { name: "Name" }).fill("Essais");
    await page.keyboard.press("Enter");
    await chooseShare(page, page.getByRole("dialog", { name: "Where to keep the workspace" }));
    await expect(menuButton(page)).toContainText("Essais");
    await expect(page.getByRole("button", { name: "Open Only in the first" })).toHaveCount(0);
    await renameSaw(await app.overlayTab("Profile"), "Test saw");
    await app.overlayTab("Settings");
    await page.getByRole("radio", { name: "Dark" }).click();

    await menuButton(page).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("menu.png") });
    await page.getByRole("menuitem", { name: "Timbr", exact: true }).click();
    await expect(menuButton(page)).toContainText("Timbr");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(saw(await app.overlayTab("Profile"))).not.toContainText("Test saw");
    await app.overlayTab("Projects");
    await expect(page.getByRole("button", { name: "Open Only in the first" })).toBeVisible();

    await menu(page, "Close workspace");
    await expect(start(page)).toBeVisible();
    await start(page).getByRole("button", { name: /^Essais/ }).click();
    await expect(menuButton(page)).toContainText("Essais");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(saw(await app.overlayTab("Profile"))).toContainText("Test saw");
    await menu(page, "Rename…");
    await page.getByRole("dialog", { name: "Rename the workspace" }).getByRole("textbox", { name: "Name" }).fill("Essais 2");
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toContainText("Essais 2");
    await page.reload();
    await expect(menuButton(page)).toContainText("Essais 2");

    // Taken off this computer; it can be opened again from its folder.
    await menu(page, "Close workspace");
    await start(page).getByRole("button", { name: "Remove Essais 2 from this computer" }).click();
    const ask = page.getByRole("alertdialog", { name: "Remove Essais 2 from this computer?" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(start(page).getByRole("button", { name: /^Essais 2/ })).toBeVisible();
    await start(page).getByRole("button", { name: "Remove Essais 2 from this computer" }).click();
    await ask.getByRole("button", { name: "Remove" }).click();
    await expect(start(page).getByRole("button", { name: /^Essais 2/ })).toHaveCount(0);
    await page.reload();
    await expect(start(page).getByRole("button", { name: /^Timbr/ })).toBeVisible();
    await expect(start(page).getByRole("button", { name: /^Essais 2/ })).toHaveCount(0);
  });

  test("history: an earlier profile is put in use again for everyone", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    const tab = await app.overlayTab("Profile");
    const other = await marc.app.overlayTab("Profile");
    const before = (await saw(tab).textContent())!;
    await renameSaw(other, "Wrong saw");
    await exchange(marc.page, page);
    await expect(saw(tab)).toContainText("Wrong saw", { timeout: 20_000 });
    await menu(marc.page, "History…");
    const history = marc.page.getByRole("dialog", { name: "History" });
    const list = history.getByRole("listitem");
    await expect(list.first()).toContainText("Marc");
    await history.getByRole("button", { name: "Show changes" }).first().click();
    await expect(history.getByRole("cell", { name: "Wrong saw" })).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("history.png") });
    await history.getByRole("button", { name: "Restore…" }).last().click();
    await marc.page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await history.getByRole("button", { name: "Restore…" }).last().click();
    await marc.page.getByRole("alertdialog").getByRole("button", { name: "Restore" }).click();
    await expect(saw(other)).toHaveText(before);
    await exchange(marc.page, page);
    await expect(saw(tab)).toHaveText(before, { timeout: 20_000 });
    await marc.context.close();
  });

  test("the folder is offered once for the data that was here, and the palette has the commands", async ({ app, page }) => {
    await withFolders(page, {});
    await app.launch();
    const offer = page.getByText("Your data is now the workspace Timbr");
    await expect(offer).toBeVisible();
    await page.getByRole("button", { name: "Later" }).click();
    await page.reload();
    await expect(app.panels).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(offer).toHaveCount(0);
    await app.command("Open a workspace…");
    await expect(page.getByRole("dialog", { name: "Open a workspace" })).toBeVisible();
  });
});
