import type { Locator, Page } from "@playwright/test";
import { expect, test, type App } from "./fixtures";
import { fake, placed, withFolders } from "./folders.fake";

const DECORS = { "Egger/U999.jpg": "#222222", "Egger/U104.jpg": "#eeeeee" };

async function sharesPage(app: App): Promise<Locator> {
  const settings = await app.overlayTab("Settings");
  await settings.getByRole("button", { name: "SMB shares" }).click();
  return settings;
}
const row = (settings: Locator, share: string) => settings.getByRole("list", { name: "SMB shares" }).getByRole("listitem").filter({ hasText: share });

async function login(dialog: Locator, password: string) {
  await dialog.getByRole("textbox", { name: "Password" }).fill(password);
  await dialog.getByRole("button", { name: "Connect" }).click();
}

/** Adds shares of nas.local as anna. */
async function add(settings: Locator, page: Page, names: string[]) {
  await settings.getByRole("button", { name: "Add a share…" }).click();
  const dialog = page.getByRole("dialog", { name: "Add SMB shares" });
  await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
  await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
  await login(dialog, "secret");
  for (const name of names) await dialog.getByRole("checkbox", { name }).click();
  await dialog.getByRole("button", { name: /^Add (share|\d shares)$/ }).click();
  await expect(dialog).toBeHidden();
}

/** The folder "Textures" of the share, as a texture folder: no login is asked. */
async function textureFolder(app: App, page: Page) {
  const tab = await app.overlayTab("Textures");
  await tab.getByRole("button", { name: "Add a folder…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Add a texture folder/ });
  await dialog.getByRole("button", { name: /^atelier/ }).click();
  await dialog.getByRole("button", { name: "Textures" }).click();
  await dialog.getByRole("button", { name: "Use Textures" }).click();
  await page.getByRole("dialog", { name: "Texture folder" }).getByRole("button", { name: "Save" }).click();
  await expect(tab.getByRole("status").filter({ hasText: "2 textures" })).toBeVisible();
  return tab;
}

test.describe("SMB shares", () => {
  test("shares are added with a login, and stay after a reload", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    let settings = await sharesPage(app);
    await expect(settings.getByText(/^No share yet/)).toBeVisible();

    await settings.getByRole("button", { name: "Add a share…" }).click();
    const dialog = page.getByRole("dialog", { name: "Add SMB shares" });
    await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
    await expect(dialog.getByRole("button", { name: "Connect" })).toBeDisabled();
    await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
    await login(dialog, "wrong");
    await expect(dialog.getByRole("alert")).toHaveText("Wrong user name or password");
    await expect(dialog.getByRole("textbox", { name: "Server" })).toHaveValue("nas.local");
    await login(dialog, "secret");
    await dialog.getByRole("checkbox", { name: "atelier" }).click();
    // A share the server does not list is typed.
    await dialog.getByRole("textbox", { name: "Another share" }).fill("nope");
    await dialog.getByRole("button", { name: "Add 2 shares" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("It is no longer there");
    await dialog.getByRole("textbox", { name: "Another share" }).fill("hidden$");
    await dialog.getByRole("button", { name: "Add 2 shares" }).click();
    await expect(dialog).toBeHidden();

    // A guest has no password.
    await settings.getByRole("button", { name: "Add a share…" }).click();
    await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
    await dialog.getByRole("checkbox", { name: "Connect as guest" }).click();
    await dialog.getByRole("button", { name: "Connect" }).click();
    await dialog.getByRole("checkbox", { name: "public" }).click();
    await dialog.getByRole("button", { name: "Add share" }).click();

    const all = async () => {
      await expect(row(settings, "atelier")).toContainText("nas.local · anna");
      await expect(row(settings, "hidden$")).toContainText("Connected");
      await expect(row(settings, "public")).toContainText("nas.local · Guest");
      await expect(row(settings, "atelier")).toContainText("Not used yet");
    };
    await all();
    await page.screenshot({ path: test.info().outputPath("shares.png") });
    await page.reload();
    settings = await sharesPage(app);
    await all();
  });

  test("a share serves the textures and the workspace, and takes them along when removed", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    await add(await sharesPage(app), page, ["atelier"]);
    await textureFolder(app, page);

    await page.getByRole("button", { name: /^Workspace: / }).click();
    await page.getByRole("menuitem", { name: "Change its folder…" }).click();
    const choose = page.getByRole("dialog", { name: "Folder of the workspace" });
    await expect(choose).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("choose.png") });
    await choose.getByRole("button", { name: /^atelier/ }).click();
    await choose.getByRole("button", { name: "Use atelier" }).click();
    await expect(page.getByText("The workspace is in its folder")).toBeVisible();

    let settings = await sharesPage(app);
    await expect(row(settings, "atelier")).toContainText("Used by Textures, the workspace");
    await settings.getByRole("button", { name: "Remove atelier" }).click();
    const confirm = page.getByRole("alertdialog", { name: "Remove atelier?" });
    await expect(confirm).toContainText("Textures, the workspace");
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(row(settings, "atelier")).toBeVisible();
    await settings.getByRole("button", { name: "Remove atelier" }).click();
    await confirm.getByRole("button", { name: "Remove" }).click();
    await expect(settings.getByText(/^No share yet/)).toBeVisible();

    const unlinked = async () => {
      const tab = await app.overlayTab("Textures");
      await expect(tab.getByRole("button", { name: "Textures: options" })).toBeVisible();
      await tab.getByRole("button", { name: "Textures: options" }).click();
      await expect(page.getByRole("menuitem", { name: "Locate…" })).toBeVisible();
      await page.keyboard.press("Escape");
    };
    await unlinked();
    await page.getByRole("button", { name: /^Workspace: / }).click();
    await expect(page.getByRole("menuitem", { name: "Choose its folder…" })).toBeVisible();
    await page.keyboard.press("Escape");
    // What is open stays; the next launch asks for a folder first.
    await page.reload();
    await page.getByRole("region", { name: "Choose a folder for your workspace" }).getByRole("button", { name: /^Choose a share and folder…/ }).click();
    await choose.getByRole("button", { name: /^Folder on this computer…/ }).click();
    settings = await sharesPage(app);
    await expect(settings.getByText(/^No share yet/)).toBeVisible();
    await unlinked();
  });

  test("a new password is typed once, for every folder on the share", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    await add(await sharesPage(app), page, ["atelier"]);
    let tab = await textureFolder(app, page);
    await fake.password(page, "changed");
    await tab.getByRole("button", { name: "Textures: options" }).click();
    await page.getByRole("menuitem", { name: "Read again" }).click();
    await expect(tab.getByRole("status", { name: "Wrong user name or password" })).toBeVisible();

    const settings = await sharesPage(app);
    await expect(row(settings, "atelier")).toContainText("Wrong user name or password");
    await settings.getByRole("button", { name: "Edit the login of atelier" }).click();
    const dialog = page.getByRole("dialog", { name: "Login for atelier" });
    await expect(dialog.getByRole("textbox", { name: "User name" })).toHaveValue("anna");
    await expect(dialog.getByRole("textbox", { name: "Password" })).toHaveValue("");
    await login(dialog, "secret");
    await expect(dialog.getByRole("alert")).toHaveText("Wrong user name or password");
    await dialog.getByRole("textbox", { name: "Server" }).fill("nas2.local");
    await login(dialog, "changed");
    await expect(dialog).toBeHidden();
    await expect(row(settings, "atelier")).toContainText("nas2.local · anna");
    await expect(row(settings, "atelier")).toContainText("Connected");
    tab = await app.overlayTab("Textures");
    await expect(tab.getByRole("status", { name: "Wrong user name or password" })).toHaveCount(0);

    await page.reload();
    await expect(row(await sharesPage(app), "atelier")).toContainText("nas2.local · anna");
  });

  test("a refused login is corrected while choosing a folder", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    await add(await sharesPage(app), page, ["atelier"]);
    await fake.password(page, "changed");
    const tab = await app.overlayTab("Textures");
    await tab.getByRole("button", { name: "Add a folder…" }).click();
    const dialog = page.getByRole("dialog", { name: /^Add a texture folder/ });
    await dialog.getByRole("button", { name: /^atelier/ }).click();
    await expect(dialog.getByRole("alert")).toHaveText("atelier: Wrong user name or password");
    await dialog.getByRole("button", { name: "Edit login…" }).click();
    await login(dialog, "changed");
    await expect(dialog.getByRole("button", { name: "Use atelier" })).toBeVisible();
  });

  test("the page opens from the command palette, and says what the browser preview lacks", async ({ app, page }) => {
    await app.launch();
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox").fill("smb");
    await page.getByRole("option", { name: "Settings › SMB shares" }).click();
    await expect(page.getByText("SMB shares need the desktop app.")).toBeVisible();
  });
});
