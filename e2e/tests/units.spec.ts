import { expect, keepMessages, test } from "./fixtures";
import type { Page } from "@playwright/test";

/** Opens the unit switcher's menu, once the previous one has closed. */
async function unitsMenu(page: Page) {
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: /^Unit: / }).click();
  const menu = page.getByRole("menu", { name: /^Unit: / });
  await expect(menu).toBeVisible();
  return menu;
}

test.describe("Units of a project", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("adds, renames, duplicates and deletes a unit", async ({ app, page }) => {
    await page.getByRole("button", { name: "Add unit" }).click();
    const switcher = page.getByRole("button", { name: /^Unit: / });
    await expect(switcher).toBeVisible();

    // Rename the new unit.
    await (await unitsMenu(page)).getByRole("menuitem", { name: /Rename unit/ }).click();
    const rename = page.getByRole("dialog", { name: "Rename unit" });
    await rename.getByRole("textbox", { name: "Name" }).fill("TV bench");
    await rename.getByRole("button", { name: "Rename" }).click();
    await expect(switcher).toHaveAccessibleName(/TV bench/);

    // Duplicate it.
    await (await unitsMenu(page)).getByRole("menuitem", { name: /Duplicate unit/ }).click();
    await expect((await unitsMenu(page)).getByRole("menuitem", { name: /^TV bench/ })).toHaveCount(2);
    await page.keyboard.press("Escape");

    // Delete the copy; the toast offers Undo.
    await app.command("Delete unit");
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText(/deleted/).first()).toBeVisible();
    const menu = await unitsMenu(page);
    await expect(menu.getByRole("menuitem", { name: /^TV bench/ })).toHaveCount(1);
    await expect(menu.getByRole("menuitem", { name: /^Wall unit/ })).toHaveCount(1);
  });

  test("switches between units, and Build shows the whole furniture", async ({ app, page }) => {
    await page.getByRole("button", { name: "Add unit" }).click();
    await (await unitsMenu(page)).getByRole("menuitem", { name: /^Wall unit/ }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Wall unit" })).toBeVisible();

    await app.step("Build");
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture, 2400 by 2000 millimetres, 1 unit/ })).toBeVisible();
    await page.getByRole("button", { name: "All units" }).click();
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture, .*, 2 units/ })).toBeVisible();
  });

  test("a project keeps at least one unit", async ({ app, page }) => {
    await keepMessages(page);
    await app.command("Delete unit");
    const confirm = page.getByRole("alertdialog");
    if (await confirm.isVisible().catch(() => false)) await confirm.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("A project keeps at least one unit")).toBeVisible();
  });
});
