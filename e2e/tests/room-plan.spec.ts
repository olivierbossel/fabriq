import { expect, SAMPLE, test, type App } from "./fixtures";

const settingsOf = (app: App) => app.page.getByRole("complementary", { name: "Scene settings" });
const windowOf = (app: App) => app.page.getByRole("dialog", { name: "Room plan" });
const lengthOf = (app: App) => windowOf(app).getByRole("textbox", { name: "Length" });

/** Chooses a piece of the plan by its name. */
async function choose(app: App, name: RegExp | string) {
  await windowOf(app).getByRole("group", { name: /^The plan/ }).getByRole("button", { name }).press("Enter");
}

test.describe("Room plan", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Scene");
    // Its keys work once the step has loaded.
    await expect(settingsOf(app).getByRole("tab", { name: "Room" })).toBeVisible();
  });

  test("draws the real room from the one on screen, uses it and keeps it after a reload", async ({ app, page }) => {
    await settingsOf(app).getByRole("button", { name: "Draw a plan" }).click();
    // The room on screen, with its window and the unit.
    await expect(windowOf(app).getByRole("button", { name: /^Wall \d, / })).toHaveCount(4);
    await expect(windowOf(app).getByRole("button", { name: "Window 1" })).toBeVisible();

    await choose(app, /^Wall 1, /);
    await lengthOf(app).fill("5200");
    await lengthOf(app).press("Enter");
    await choose(app, /^Wall 2, /);
    await lengthOf(app).fill("3900");
    await lengthOf(app).press("Enter");
    await expect(windowOf(app).getByRole("button", { name: "Wall 1, 5200 mm" })).toBeVisible();
    await windowOf(app).getByRole("button", { name: "Use this room" }).click();
    await expect(windowOf(app)).toBeHidden();

    const settings = settingsOf(app);
    await expect(settings.getByRole("heading", { name: "Room from a plan" })).toBeVisible();
    await expect(settings).toContainText(/5200 × 3900 × \d+ mm/);
    // Its sizes and its window are on the plan.
    await expect(settings.getByRole("switch", { name: "Window" })).toHaveCount(0);

    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Scene");
    await expect(settings).toContainText(/5200 × 3900 × \d+ mm/);

    // A standard room again: the plan is kept.
    await settings.getByRole("button", { name: "Standard room" }).click();
    await expect(settings.getByRole("switch", { name: "Window" })).toBeVisible();
    await settings.getByRole("button", { name: "Use the plan" }).click();
    await expect(settings).toContainText(/5200 × 3900 × \d+ mm/);
  });

  test("adds, moves, undoes and deletes pieces, by key too", async ({ app, page }) => {
    await page.keyboard.press("p");
    const dialog = windowOf(app);
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("menuitem", { name: "Radiator" }).click();
    const radiator = dialog.getByRole("button", { name: "Radiator 1" });
    await expect(radiator).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "Undo" }).click();
    await expect(radiator).toHaveCount(0);
    await dialog.getByRole("button", { name: "Redo" }).click();
    await expect(radiator).toBeVisible();
    await radiator.press("Enter");
    await page.keyboard.press("Delete");
    await expect(radiator).toHaveCount(0);

    // An arrow moves the window along its wall.
    await choose(app, "Window 1");
    const at = dialog.getByRole("textbox", { name: "From the corner" });
    const before = Number((await at.inputValue()).replace(/\D/g, ""));
    await dialog.getByRole("button", { name: "Window 1" }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(at).not.toHaveValue(String(before));
  });

  test("says what is wrong and waits for it before the room can be used", async ({ app, page }) => {
    await page.keyboard.press("p");
    const dialog = windowOf(app);
    await choose(app, "Window 1");
    await dialog.getByRole("textbox", { name: "Width" }).fill("9000");
    await dialog.getByRole("textbox", { name: "Width" }).press("Enter");
    await expect(dialog.getByRole("list", { name: "Doesn't fit" })).toContainText("Window 1 goes past its wall");
    await expect(dialog.getByRole("button", { name: "Use this room" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Undo" }).click();
    await expect(dialog.getByRole("button", { name: "Use this room" })).toBeEnabled();
  });

  test("leaves the scene as it was when cancelled, after asking", async ({ app, page }) => {
    await page.keyboard.press("p");
    const dialog = windowOf(app);
    await choose(app, /^Wall 1, /);
    await lengthOf(app).fill("6000");
    await lengthOf(app).press("Enter");
    // Esc leaves the piece first, then the window.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    const ask = page.getByRole("alertdialog", { name: "Leave without using this plan?" });
    await ask.getByRole("button", { name: "Keep editing" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).last().click();
    await ask.getByRole("button", { name: "Leave" }).click();
    await expect(dialog).toBeHidden();
    await expect(settingsOf(app).getByRole("button", { name: "Draw a plan" })).toBeVisible();
  });

  test("says when the unit does not fit its place, on the plan and in the Room tab", async ({ app, page }) => {
    await page.keyboard.press("p");
    const dialog = windowOf(app);
    const unfit = dialog.getByRole("list", { name: "Doesn't fit" });
    await expect(unfit).toHaveCount(0);
    await choose(app, "Wall unit");
    const width = dialog.getByRole("textbox", { name: "Width" });
    const was = Number((await width.inputValue()).replace(/\D/g, ""));
    await width.fill(String(was - 100));
    await width.press("Enter");
    await expect(unfit).toContainText("Wall unit is 100 mm wider than its place");
    // It can still be used: the line stays in the Room tab and leads to the unit.
    await dialog.getByRole("button", { name: "Use this room" }).click();
    await settingsOf(app).getByRole("button", { name: /is 100 mm wider than its place/ }).click();
    await expect(settingsOf(app).getByRole("tabpanel", { name: "Units" })).toBeVisible();
  });
});
