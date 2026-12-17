import type { Browser, Locator, Page } from "@playwright/test";
import { App, expect, SAMPLE, test } from "./fixtures";
import { fake, newComputer, placed, withFolders } from "./folders.fake";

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

const needed = (page: Page) => page.getByRole("region", { name: "Choose a folder for your workspace" });

/** The data of this computer goes to the share, which Fabriq asks for before anything else. */
async function place(page: Page) {
  await page.goto("/");
  await needed(page).getByRole("button", { name: /^Choose a share and folder…/ }).click();
  await chooseShare(page, page.getByRole("dialog", { name: "Folder of the workspace" }));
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
  await place(page);
  await expect(page.getByText("The workspace is in its folder")).toBeVisible();
  const marc = await computer(browser, disk, "Marc");
  await open(marc.page);
  await expect(marc.app.panels).toBeVisible();
  return { disk, marc };
}

/** Settings › Workspace, from the command palette. */
async function settings(page: Page) {
  const palette = await new App(page).palette();
  await palette.getByRole("combobox").fill("settings workspace");
  await palette.getByRole("option", { name: "Settings › Workspace" }).click();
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

  test("a project is a folder in the workspace: its file is another one after Save only, follows a new name, and goes with the project", async ({ app, page, browser }) => {
    const { disk, marc } = await shared(app, page, browser);
    const now = new Date();
    const at = `projects/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
    const shown = () => [...disk.keys()].filter((k) => k.startsWith(`${at}/`) && !k.endsWith("/.dir")).map((k) => k.slice(at.length + 1)).sort();
    await app.createProject("Kitchen Dupont");
    await look(page);
    await expect.poll(shown, { timeout: 20_000 }).toContain("Kitchen Dupont/Kitchen Dupont.timbr");
    const file = () => disk.get(`${at}/Kitchen Dupont/Kitchen Dupont.timbr`);
    const first = file();
    await page.getByRole("button", { name: "Add cabinet" }).first().click();
    await page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    await exchange(page, page);
    await page.waitForTimeout(1500);
    expect(file()).toBe(first);
    await app.save();
    await look(page);
    await expect.poll(() => file() !== first, { timeout: 20_000 }).toBe(true);
    disk.set(`${at}/Kitchen Dupont/Quote.pdf`, btoa("mine"));

    // Marc gives it another name: the folder follows, with the file Anna put there.
    await app.command("Close project");
    await look(marc.page);
    await marc.page.getByRole("button", { name: "Actions for Kitchen Dupont" }).click();
    await marc.page.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = marc.page.getByRole("dialog", { name: "Edit project" });
    await dialog.getByRole("textbox", { name: "Name" }).fill("Villa Muller");
    await dialog.getByRole("button", { name: "Save" }).click();
    await exchange(marc.page, page);
    await expect.poll(() => shown().filter((k) => /Villa|Dupont/.test(k)), { timeout: 20_000 }).toEqual(["Villa Muller/Quote.pdf", "Villa Muller/Villa Muller.timbr"]);
    await expect(page.getByRole("button", { name: "Open Villa Muller" })).toBeVisible({ timeout: 20_000 });

    // Deleted: what Fabriq wrote goes, the rest stays.
    await page.getByRole("button", { name: "Actions for Villa Muller" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await exchange(page, marc.page);
    await expect.poll(() => shown().filter((k) => /Villa/.test(k)), { timeout: 20_000 }).toEqual(["Villa Muller/Quote.pdf"]);
    await marc.context.close();
  });

  test("a name a colleague gave seconds ago is taken", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    await app.overlayTab("Projects");
    await marc.app.overlayTab("Projects");
    await marc.app.createProject("Bathroom");
    await marc.page.waitForTimeout(900);
    await look(marc.page);
    await marc.page.waitForTimeout(1500);
    // Anna's list was not looked at since: creating looks in the folder first.
    await page.getByRole("button", { name: "New project" }).first().click();
    const creating = page.getByRole("dialog", { name: "New project" });
    await creating.getByRole("textbox", { name: "Name" }).fill("bathroom");
    const create = creating.getByRole("button", { name: "Create project" });
    if (await create.isEnabled()) await create.click();
    await expect(creating.getByRole("alert")).toHaveText("A project with this name already exists.");
    await expect(create).toBeDisabled();
    await marc.context.close();
  });

  test("a rule pack changed on one computer, with a rule off and a value changed, is the same on the other", async ({ app, page, browser }) => {
    const { marc } = await shared(app, page, browser);
    const section = (tab: Locator, name: string) => tab.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: new RegExp(`^${name}`) });
    const tab = await app.overlayTab("Profile");
    await section(tab, "Drawing rules").click();
    await tab.getByRole("button", { name: "Rule packs…" }).click();
    await page.getByRole("menuitem", { name: /^Swiss kitchens/ }).click();
    const dialog = page.getByRole("dialog", { name: "Swiss kitchens" });
    await dialog.getByRole("radio", { name: /^EURO/ }).click();
    await dialog.getByRole("button", { name: "Update", exact: true }).click();
    const pack = tab.getByRole("region", { name: "Swiss kitchens", exact: true });
    await pack.getByRole("switch", { name: "Use rule swiss.hood_width" }).click();
    await expect(pack.getByText("18 of 19 on")).toBeVisible();
    await section(tab, "Values").click();
    const gap = tab.getByRole("textbox", { name: "Worktop to wall unit gap" });
    await gap.fill("500");
    await gap.blur();
    await exchange(page, marc.page);

    const other = await marc.app.overlayTab("Profile");
    await section(other, "Drawing rules").click();
    await expect(other.getByRole("region", { name: "Swiss kitchens", exact: true }).getByText("18 of 19 on")).toBeVisible({ timeout: 20_000 });
    await expect(other.getByRole("switch", { name: "Use rule swiss.hood_width" })).not.toBeChecked();
    await section(other, "Values").click();
    await expect(other.getByRole("textbox", { name: "Worktop to wall unit gap" })).toHaveValue("500");
    await marc.context.close();
  });

  test("a project open elsewhere is read only, until it is closed or edited anyway", async ({ app, page, browser }) => {
    await page.clock.install(); // who has a project open is looked at every 20 s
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

    // Anna's change is shown in place once she saves it.
    const width = page.getByRole("combobox", { name: "Width", exact: true }).first();
    for (const p of [page, marc.page]) await p.getByRole("button", { name: /^Dimensions ./ }).click();
    await width.fill("950");
    await width.press("Enter");
    const policy = page.getByRole("dialog").getByRole("button", { name: "Apply" });
    if (await policy.isVisible().catch(() => false)) await policy.click();
    await exchange(page, marc.page);
    await marc.page.waitForTimeout(1500);
    await expect(marc.page.getByRole("combobox", { name: "Width", exact: true }).first()).not.toHaveValue("950");
    await app.save();
    await exchange(page, marc.page);
    await expect(marc.page.getByRole("combobox", { name: "Width", exact: true }).first()).toHaveValue("950", { timeout: 20_000 });
    await expect(status).toBeVisible();

    await marc.page.getByRole("button", { name: "Edit anyway" }).click();
    const ask = marc.page.getByRole("alertdialog", { name: "Edit this project too?" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(status).toBeVisible();
    await marc.page.getByRole("button", { name: "Edit anyway" }).click();
    await ask.getByRole("button", { name: "Edit anyway" }).click();
    await expect(status).toBeHidden();
    // Anna is told at her next look.
    await page.clock.runFor(20_000);
    await expect(page.getByRole("status").filter({ hasText: "Open by Marc, read only" })).toBeVisible();
    await marc.app.command("Close project");
    await expect(marc.page.getByRole("radiogroup", { name: "Steps" })).toHaveCount(0);
    await page.clock.runFor(20_000);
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
    await place(page);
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
    await placed(page);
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
    await page.getByRole("menuitem", { name: "Fabriq", exact: true }).click();
    await expect(menuButton(page)).toContainText("Fabriq");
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
    await expect(start(page).getByRole("button", { name: /^Fabriq/ })).toBeVisible();
    await expect(start(page).getByRole("button", { name: /^Essais 2/ })).toHaveCount(0);
  });

  test("leaving a workspace with unsaved changes in its project asks first", async ({ app, page }) => {
    await withFolders(page, {});
    await placed(page);
    await app.openSample();
    await page.getByRole("button", { name: "Add cabinet" }).click();
    await page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    await app.overlayTabFromProject("Projects");
    await menu(page, "Close workspace");
    const ask = page.getByRole("alertdialog", { name: `Save the changes to ${SAMPLE}?` });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("row").filter({ hasText: SAMPLE })).toContainText("Unsaved");
    await menu(page, "Close workspace");
    await ask.getByRole("button", { name: "Save", exact: true }).click();
    await expect(start(page)).toBeVisible();
    await start(page).getByRole("button", { name: /^Fabriq/ }).click();
    await expect(page.getByRole("main").getByRole("button", { name: "Saved", exact: true })).toBeVisible();
    await expect(page.getByText("Unsaved changes recovered")).toHaveCount(0);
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

  test("without a folder nothing else shows, also after a reload; another workspace can be opened instead", async ({ app, page }) => {
    await withFolders(page, {});
    await page.goto("/");
    const choose = needed(page).getByRole("button", { name: /^Choose a share and folder…/ });
    await expect(choose).toBeFocused();
    await page.screenshot({ path: test.info().outputPath("needed.png") });
    const nothingElse = async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await page.keyboard.press("ControlOrMeta+,");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(app.panels).toHaveCount(0);
      await expect(menuButton(page)).toHaveCount(0);
    };
    await nothingElse();
    await choose.click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await nothingElse();
    await page.reload();
    await expect(choose).toBeVisible();
    await needed(page).getByRole("button", { name: /^Another workspace…/ }).click();
    await start(page).getByRole("button", { name: /^Fabriq/ }).click(); // it still needs one
    await choose.click();
    const dialog = page.getByRole("dialog", { name: "Folder of the workspace" });
    await dialog.getByRole("button", { name: /^Folder on this computer…/ }).click();
    await expect(app.panels).toBeVisible();
    await expect(page.getByRole("button", { name: `Open ${SAMPLE}`, exact: true })).toBeVisible();
    await page.reload();
    await expect(app.panels).toBeVisible();
    await app.command("Open a workspace…");
    await expect(page.getByRole("dialog", { name: "Open a workspace" })).toBeVisible();
  });

  test("Settings › Workspace: a share and folder, a new folder on it, then another one; the others are told", async ({ app, page, browser }) => {
    const disk = new Map<string, string>();
    await withFolders(page, {}, disk);
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Folder of the workspace" });
    await needed(page).getByRole("button", { name: /^Choose a share and folder…/ }).click();
    await dialog.getByRole("button", { name: /^New SMB share…/ }).click();
    await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
    await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
    await dialog.getByRole("textbox", { name: "Password" }).fill("secret");
    await dialog.getByRole("button", { name: "Connect" }).click();
    await dialog.getByRole("button", { name: "atelier" }).click();
    const makeFolder = async (name: string) => {
      await dialog.getByRole("button", { name: "New folder…" }).click();
      await dialog.getByRole("textbox", { name: "Name of the new folder" }).fill(name);
      await page.keyboard.press("Enter");
    };
    await makeFolder("a:b");
    await expect(dialog.getByRole("alert")).toHaveText("This name can't be used");
    await page.screenshot({ path: test.info().outputPath("new-folder.png") });
    await page.keyboard.press("Escape"); // the field only
    await expect(dialog.getByRole("button", { name: "New folder…" })).toBeVisible();
    await makeFolder("Atelier");
    await dialog.getByRole("button", { name: "Use Atelier" }).click();
    await expect(dialog).toBeHidden();
    const tab = await app.overlayTab("Settings");
    await tab.getByRole("button", { name: "Workspace", exact: true }).click();
    const state = tab.getByRole("status");
    await expect(tab.getByText("atelier › Atelier", { exact: true })).toBeVisible();
    await expect(state).toHaveText("Saved");
    expect(disk.has("Atelier/workspace.json")).toBe(true);
    await page.screenshot({ path: test.info().outputPath("settings.png") });

    const marc = await computer(browser, disk, "Marc");
    const openFrom = async (folder: string) => {
      const d = marc.page.getByRole("dialog", { name: "Open a workspace" });
      await d.getByRole("button", { name: /^New SMB share…/ }).click();
      await d.getByRole("textbox", { name: "Server" }).fill("nas.local");
      await d.getByRole("textbox", { name: "User name" }).fill("anna");
      await d.getByRole("textbox", { name: "Password" }).fill("secret");
      await d.getByRole("button", { name: "Connect" }).click();
      await d.getByRole("button", { name: "atelier" }).click();
      await d.getByRole("button", { name: folder, exact: true }).click();
      await d.getByRole("button", { name: `Use ${folder}` }).click();
    };
    await marc.page.goto("/");
    await start(marc.page).getByRole("button", { name: /^Open a workspace…/ }).click();
    await openFrom("Atelier");
    await expect(marc.app.panels).toBeVisible();

    // To another folder, with the share known by now.
    await app.overlayTab("Projects");
    await app.createProject("Before the move");
    await app.overlayTabFromProject("Settings");
    const change = tab.getByRole("button", { name: "Change its folder…" });
    await change.click();
    await page.keyboard.press("Escape"); // given up: nothing changed
    await expect(tab.getByText("atelier › Atelier", { exact: true })).toBeVisible();
    await change.click();
    await dialog.getByRole("button", { name: /^atelier/ }).click();
    await makeFolder("Atelier 2");
    await dialog.getByRole("button", { name: "Use Atelier 2" }).click();
    await expect(tab.getByText("atelier › Atelier 2", { exact: true })).toBeVisible();
    await expect(state).toHaveText("Saved");
    expect([...disk.keys()].filter((k) => k.startsWith("Atelier 2/items/project.")).length).toBeGreaterThan(1);

    await look(marc.page);
    await expect(marc.page.getByRole("button", { name: /^Workspace: .*, Moved to another folder$/ })).toBeVisible();
    await settings(marc.page);
    await expect(marc.page.getByText(/This workspace is in another folder now: .*Atelier 2/)).toBeVisible();
    await marc.page.screenshot({ path: test.info().outputPath("moved.png") });
    await marc.page.getByRole("button", { name: "Change its folder…" }).click();
    const other = marc.page.getByRole("dialog", { name: "Folder of the workspace" });
    await other.getByRole("button", { name: /^atelier/ }).click();
    await other.getByRole("button", { name: "Atelier 2", exact: true }).click();
    await other.getByRole("button", { name: "Use Atelier 2" }).click();
    await expect(marc.page.getByText("atelier › Atelier 2", { exact: true })).toBeVisible();
    await marc.app.overlayTab("Projects");
    await expect(marc.page.getByRole("button", { name: "Open Before the move" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Before the move" })).toBeVisible();
    await settings(page);
    await expect(page.getByText("atelier › Atelier 2", { exact: true })).toBeVisible();

    // A folder that does not answer: asked first.
    await fake.offline(page, true);
    await look(page);
    await expect(page.getByRole("button", { name: /^Workspace: .*Offline/ })).toBeVisible();
    await page.getByRole("button", { name: "Change its folder…" }).click();
    const ask = page.getByRole("alertdialog", { name: "The current folder does not answer" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(ask).toBeHidden();
    await page.getByRole("button", { name: "Change its folder…" }).click();
    await ask.getByRole("button", { name: "Choose another folder…" }).click();
    await expect(dialog).toBeVisible();
    await marc.context.close();
  });
});
