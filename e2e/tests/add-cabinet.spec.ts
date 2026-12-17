import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const plus = (page: Page, side: "to the left" | "to the right" | "above" | "below") => page.getByRole("button", { name: `Add a cabinet ${side}`, exact: true });
const view3d = (page: Page, n: number) => page.getByRole("img", { name: new RegExp(`^3D view of ${n} cabinet`) });
const whole = (page: Page) => page.getByRole("img", { name: /^Front view of the whole furniture/ });
const picked = (page: Page) => page.getByRole("complementary", { name: "Editor" }).getByRole("combobox").first();
/** The cabinet list over the 2D drawing. */
const shown = (page: Page) => page.getByRole("region", { name: "2D" }).getByRole("combobox", { name: "Cabinet" });

test.describe("Adding a cabinet around the selected one", () => {
  test.beforeEach(async ({ app }) => app.openSample());

  test("a + on each side; to the right a bookcase, selected; undo, redo, and kept after a reload", async ({ app, page }) => {
    for (const side of ["to the left", "to the right", "above", "below"] as const) await expect(plus(page, side)).toBeVisible();
    await plus(page, "to the right").click();
    await expect(page.getByRole("menu", { name: "Add a cabinet to the right" }).getByRole("menuitem")).toHaveText(["Wardrobe", "Bookcase", "TV unit", "Desk", "Sideboard", "Empty cabinet"]);
    await page.getByRole("menuitem", { name: "Bookcase" }).click();
    await expect(view3d(page, 2)).toBeVisible();
    await expect(picked(page)).toContainText("2 · Bookcase");
    // The new one is selected: its own + are there.
    await expect(plus(page, "above")).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(view3d(page, 1)).toBeVisible();
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(view3d(page, 2)).toBeVisible();
    await page.waitForTimeout(1200); // it is kept about 700 ms after a valid change
    await page.reload();
    await app.step("Design");
    await expect(view3d(page, 2)).toBeVisible();
  });

  test("below a cabinet on the floor: it stands on the new one, and the furniture is 400 mm higher", async ({ page }) => {
    await plus(page, "below").click();
    await expect(page.getByRole("menu", { name: "Add a cabinet below" }).getByRole("menuitem")).toHaveText(["With doors", "With drawers", "Open"]);
    await page.getByRole("menuitem", { name: "With drawers" }).click();
    await expect(view3d(page, 2)).toBeVisible();
    await shown(page).click();
    await page.getByRole("option", { name: "Whole unit" }).click();
    await expect(whole(page)).toHaveAccessibleName(/2400 by 2400 millimetres, 2 units/);
    // The new one is selected; its + below is past the dimensions, clear of the drawing.
    const drawing = (await whole(page).locator("[data-cabinet]").first().boundingBox())!;
    expect((await plus(page, "below").boundingBox())!.y).toBeGreaterThan(drawing.y + drawing.height + 40);
  });

  test("a side where nothing can go is greyed out and says why", async ({ page }) => {
    await plus(page, "above").click();
    await page.getByRole("menuitem", { name: "With doors" }).click();
    await expect(view3d(page, 2)).toBeVisible();
    // Alone, the wall unit on top: under it is the cabinet it stands on.
    await shown(page).click();
    await page.getByRole("option", { name: /^2 · / }).click();
    await expect(plus(page, "below")).toHaveAttribute("aria-disabled", "true");
    await expect(plus(page, "below")).toHaveAccessibleDescription("There is something there already");
    await plus(page, "below").click({ force: true }); // a click does nothing
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(view3d(page, 2)).toBeVisible();
  });

  test("by keyboard from the palette, and Below in the right-click menu", async ({ app, page }) => {
    await app.command("Add a cabinet to the left");
    const menu = page.getByRole("menu", { name: "Add a cabinet to the left" });
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(view3d(page, 2)).toBeVisible();

    const box = (await page.locator('[role="img"][aria-label^="Front elevation"]').or(whole(page)).first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.getByRole("menuitem", { name: /^Cabinet / }).press("ArrowRight");
    await page.getByRole("menuitem", { name: "Add a cabinet", exact: true }).press("ArrowRight");
    await page.getByRole("menuitem", { name: "Below", exact: true }).press("ArrowRight");
    await page.getByRole("menuitem", { name: "Open", exact: true }).click();
    await expect(view3d(page, 3)).toBeVisible();
  });
});
