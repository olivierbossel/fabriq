import type { Page } from "@playwright/test";
import { expect, test, type App } from "./fixtures";
import { fake, placed, withFolders } from "./folders.fake";

const DECORS = {
  "Egger/Bois/H1180_ST37_2800x2070mm.jpg": "#a97c50",
  "Egger/Bois/Chêne Halifax.jpg": "#c9a06c",
  "Egger/Unis/U999.jpg": "#222222",
  "Egger/Unis/U104.jpg": "#eeeeee",
  "CC0/Walnut/walnut_diff_2k.jpg": "#5c4033",
  "CC0/Walnut/walnut_nor_gl_2k.jpg": "#8080ff",
  "notes.txt": "bonjour",
};

async function connectShare(app: App, page: Page) {
  const tab = await app.overlayTab("Textures");
  await tab.getByRole("button", { name: "Add a folder…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Add a texture folder/ });
  await dialog.getByRole("button", { name: /^New SMB share…/ }).click();
  await dialog.getByRole("textbox", { name: "Server" }).fill("nas.local");
  await dialog.getByRole("textbox", { name: "User name" }).fill("anna");
  await dialog.getByRole("textbox", { name: "Password" }).fill("wrong");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Wrong user name or password");
  await dialog.getByRole("textbox", { name: "Password" }).fill("secret");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await dialog.getByRole("button", { name: "atelier" }).click();
  await dialog.getByRole("button", { name: "Textures" }).click();
  await dialog.getByRole("button", { name: "Use Textures" }).click();
  const edit = page.getByRole("dialog", { name: "Texture folder" });
  await edit.getByRole("textbox", { name: "Name" }).fill("Décors atelier");
  await edit.getByRole("textbox", { name: "Width" }).fill("1200");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  return tab;
}

test.describe("Texture folders", () => {
  test("an SMB share is connected, searched, and a texture copied with its size", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    const tab = await connectShare(app, page);
    await expect(tab.getByRole("status").filter({ hasText: "5 textures" })).toBeVisible();
    await tab.getByRole("button", { name: "Show the folders in Décors atelier" }).click();
    await tab.getByRole("button", { name: /^Egger/ }).click();
    await expect(tab.getByRole("status").filter({ hasText: "4 textures" })).toBeVisible();
    // Accents and word order do not matter; a search reaches the other places on request.
    await tab.getByRole("searchbox").fill("chene bois");
    await expect(tab.getByRole("button", { name: "Chêne halifax" })).toBeVisible();
    await tab.getByRole("searchbox").fill("walnut");
    await tab.getByRole("button", { name: "Search everywhere" }).click();
    await tab.getByRole("button", { name: "Walnut" }).click();
    const sheet = page.getByRole("dialog", { name: "Walnut" });
    await expect(sheet.getByRole("textbox", { name: "Width" })).toHaveValue("1200");
    await sheet.getByRole("button", { name: "Add to my textures" }).click();
    // The library's own sheet, with both maps and where it came from.
    await expect(page.getByText("In Décors atelier › CC0 › Walnut › walnut_diff_2k.jpg")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Normal · Drop an image/ })).toBeVisible();
  });

  test("right-click menus: a folder's actions, a texture added then deleted", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    const tab = await connectShare(app, page);
    const right = { button: "right" } as const;
    await tab.getByRole("button", { name: /^Décors atelier( \d+)?$/ }).click(right);
    await page.getByRole("menuitem", { name: /^Name and default/ }).click();
    const edit = page.getByRole("dialog", { name: "Texture folder" });
    await edit.getByRole("textbox", { name: "Name" }).fill("Atelier");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(tab.getByRole("button", { name: /^Atelier( \d+)?$/ })).toBeVisible();

    const tile = tab.getByRole("button", { name: "U999", exact: true });
    await tile.click(right);
    await expect(page.getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: /^Add/ }).click();
    await page.getByRole("dialog", { name: "U999" }).getByRole("button", { name: /^Add/ }).click();
    await page.getByRole("dialog", { name: "U999" }).getByRole("button", { name: "Close" }).click();
    await tab.getByRole("button", { name: /^My textures/ }).click();
    await tile.click(right);
    await page.getByRole("menuitem", { name: /^Delete/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("U999 deleted")).toBeVisible();
    await expect(tile).toHaveCount(0);
  });

  test("a board takes a texture straight from a folder; the second time nothing is read", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    await connectShare(app, page);
    const profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).first().click();
    const finish = profile.getByRole("button", { name: "Board colour" }).first();
    await finish.click();
    const picker = page.getByRole("dialog", { name: /^Choose texture/ });
    await picker.getByRole("searchbox").fill("h1180");
    await picker.getByRole("radio", { name: /H1180/ }).click();
    await expect(picker.getByRole("textbox", { name: "Width" })).toHaveValue("2800");
    await page.screenshot({ path: test.info().outputPath("picker.png") });
    await picker.getByRole("button", { name: "Apply" }).click();
    await expect(picker).toBeHidden();
    await expect(profile.getByRole("button", { name: "H1180 ST37" }).first()).toBeVisible();
    const before = (await fake.reads(page)).length;
    // Another board: the texture is already in the library.
    await profile.getByText("Bardolino oak").click();
    await profile.getByRole("button", { name: "Oak veneer" }).or(profile.getByRole("button", { name: "Board colour" })).first().click();
    await picker.getByRole("searchbox").fill("h1180");
    await picker.getByRole("radio", { name: /H1180/ }).dblclick();
    await expect(picker).toBeHidden();
    expect((await fake.reads(page)).length).toBe(before);
  });

  test("offline, the folder says so and a pick fails without harm", async ({ app, page }) => {
    await withFolders(page, DECORS);
    await placed(page);
    await app.launch();
    const tab = await connectShare(app, page);
    await expect(tab.getByRole("button", { name: "U999" })).toBeVisible();
    await fake.offline(page, true);
    await tab.getByRole("button", { name: "Décors atelier: options" }).click();
    await page.getByRole("menuitem", { name: "Read again" }).click();
    await expect(tab.getByRole("status", { name: /Offline/ })).toBeVisible();
    await tab.getByRole("button", { name: "U999" }).click();
    const sheet = page.getByRole("dialog", { name: "U999" });
    await sheet.getByRole("button", { name: "Add to my textures" }).click();
    await expect(sheet.getByRole("alert")).toContainText("The server does not answer");
  });

  test("a folder of thousands draws what is on screen and stays after a restart", async ({ app, page }) => {
    const many = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`Decors/D${String(i).padStart(4, "0")}.jpg`, "#b08050"]));
    await withFolders(page, many);
    await placed(page);
    await app.launch();
    const tab = await app.overlayTab("Textures");
    await tab.getByRole("button", { name: "Add a folder…" }).click();
    await page.getByRole("button", { name: /^Folder on this computer…/ }).click();
    await page.getByRole("dialog", { name: "Texture folder" }).getByRole("button", { name: "Save" }).click();
    await expect(tab.getByRole("status").filter({ hasText: "5000 textures" })).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await fake.reads(page)).length).toBeLessThan(150);
    expect(await tab.locator("[data-texture]").count()).toBeLessThan(500);
    await page.screenshot({ path: test.info().outputPath("tab.png") });
    await page.reload();
    const again = await app.overlayTab("Textures");
    await expect(again.getByRole("button", { name: "Decors: options" })).toBeVisible();
    await again.getByRole("button", { name: "Decors: options" }).click();
    await page.getByRole("menuitem", { name: "Remove…" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
    await expect(again.getByRole("button", { name: "Decors: options" })).toHaveCount(0);
  });
});
