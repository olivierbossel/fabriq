import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const details = (page: Page) => page.getByRole("complementary", { name: "Project details" });
/** The parts list row of the sample's adjustable shelves. */
const shelves = (page: Page) => details(page).getByRole("row").filter({ hasText: "Shelf, adjustable" }).first();
const rules = (page: Page) => page.getByRole("tabpanel", { name: "Profile" }).getByRole("table", { name: "Edge banding" });

async function openRules(app: App) {
  const profile = await app.overlayTabFromProject("Profile");
  await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  await expect(rules(app.page)).toBeVisible();
}

async function pick(page: Page, cell: string, band: string) {
  await rules(page).getByRole("combobox", { name: cell, exact: true }).click();
  await page.getByRole("option", { name: new RegExp(`^${band}`) }).click();
}

test.describe("Edge banding rules of the workshop", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await app.step("Build");
  });

  test("adjustable shelves banded all round, then back to the usual edges; kept after a reload", async ({ app, page }) => {
    await expect(shelves(page)).toContainText("L1 ·");
    await openRules(app);
    for (const side of ["Back edge", "Left end", "Right end"]) await pick(page, `Shelf, adjustable · ${side}`, "Carcass band");
    await expect(rules(page).getByRole("row", { name: "Shelf, adjustable" }).getByRole("img")).toHaveAccessibleName(/Front edge, Back edge, Left end, Right end/);
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("all ·");

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    await app.step("Build");
    await expect(shelves(page)).toContainText("all ·");

    await openRules(app);
    await rules(page).getByRole("row", { name: "Shelf, adjustable" }).getByRole("button", { name: "Usual edges" }).click();
    await expect(rules(page).getByRole("combobox", { name: "Shelf, adjustable · Back edge", exact: true })).toHaveText("None");
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("L1 ·");
  });
});
