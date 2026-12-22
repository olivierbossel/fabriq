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

const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const bar = (page: Page) => page.getByRole("group", { name: "Piece", exact: true });
const dialog = (page: Page) => page.getByRole("dialog", { name: /^Edges · / });
/** The lines of the sides in the editor's parts list, and the one banded front and back. */
const sides = (page: Page) => page.getByRole("row", { name: /^P\d+ Side/ });
const bothEdges = (page: Page) => sides(page).filter({ hasText: "L1 L2" });
const pane = (page: Page, name: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name }).click();

test.describe("Edges of one piece", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await elevation(page).locator('[data-source="c1/sideL"]').first().click();
    await expect(bar(page)).toContainText("Side");
  });

  test("the back edge of a side banded; undo, redo, kept after a reload, then the workshop's rules again", async ({ app, page }) => {
    await bar(page).getByRole("button", { name: "Edges" }).click();
    await expect(dialog(page)).toContainText("Workshop rules");
    await expect(dialog(page).getByRole("checkbox", { name: "Front edge" })).toBeChecked();
    await dialog(page).getByRole("checkbox", { name: "Back edge" }).check();
    await expect(dialog(page)).toContainText("Own edges");
    await expect(dialog(page).getByRole("combobox", { name: "Band on the back edge" })).toHaveText(/^Carcass band/);
    await dialog(page).getByRole("button", { name: "Done" }).click();
    // Only this side: the other one is on a line of its own.
    await pane(page, "Parts");
    await expect(sides(page)).toHaveCount(2);
    await expect(bothEdges(page)).toHaveCount(1);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bothEdges(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(bothEdges(page)).toHaveCount(1);

    await app.save();
    await page.reload();
    await pane(page, "Parts");
    await expect(bothEdges(page)).toHaveCount(1);

    // The right-click menu of the side gives it back to the rules.
    await elevation(page).locator('[data-source="c1/sideL"]').first().click({ button: "right" });
    await page.getByRole("menuitem", { name: "Follow the workshop rules" }).click();
    await expect(bothEdges(page)).toHaveCount(0);
  });

  test("every side of the cabinet, from the dialog's scope", async ({ page }) => {
    await bar(page).getByRole("button", { name: "Edges" }).click();
    await dialog(page).getByRole("combobox", { name: "Apply to" }).click();
    await page.getByRole("option", { name: "Every side of the cabinet" }).click();
    await dialog(page).getByRole("combobox", { name: "Band on the back edge" }).click();
    await page.getByRole("option", { name: /^Front band/ }).click();
    await dialog(page).getByRole("button", { name: "Done" }).click();
    // Both sides on one line, banded front and back.
    await pane(page, "Parts");
    await expect(sides(page)).toHaveCount(1);
    await expect(bothEdges(page)).toHaveCount(1);
  });
});
