import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const details = (page: Page) => page.getByRole("complementary", { name: "Project details" });
/** The parts list row of the sample's adjustable shelves, and of its backs. */
const shelves = (page: Page) => details(page).getByRole("row").filter({ hasText: "Shelf, adjustable" }).first();
const backs = (page: Page) => details(page).getByRole("row").filter({ hasText: /^P\d+ Back/ }).first();
const group = (page: Page) => page.getByRole("tabpanel", { name: "Profile" }).getByRole("group", { name: "Thicknesses" });

async function openConstruction(app: App) {
  const profile = await app.overlayTabFromProject("Profile");
  await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  await expect(group(app.page)).toBeVisible();
}

async function pick(page: Page, kind: string, option: RegExp) {
  const field = group(page).getByRole("combobox", { name: kind, exact: true });
  await field.click();
  await page.getByRole("option", { name: option }).click();
  await expect(field).toHaveText(option);
}

test.describe("Thicknesses of the workshop", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await app.step("Build");
  });

  test("backs are 8 mm melamine", async ({ page }) => {
    await expect(backs(page)).toContainText("· 8");
  });

  test("shelves at 25 mm, then back to the board's; kept after a reload", async ({ app, page }) => {
    await expect(shelves(page)).toContainText("· 19");
    await openConstruction(app);
    await expect(group(page).getByRole("combobox", { name: "Shelves", exact: true })).toHaveText("Board's · 19 mm");
    await pick(page, "Shelves", /^25 mm/);
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("· 25");

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    await app.step("Build");
    await expect(shelves(page)).toContainText("· 25");

    await openConstruction(app);
    await pick(page, "Shelves", /^Board's/);
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("· 19");
  });
});
