import { expect, SAMPLE, test, type App } from "./fixtures";

const settingsOf = (app: App) => app.page.getByRole("complementary", { name: "Scene settings" });

test.describe("Scene step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Scene");
    // Its keys work once the step has loaded.
    await expect(settingsOf(app).getByRole("tab", { name: "Room" })).toBeVisible();
  });

  test("sets up the room, and keeps it after a reload", async ({ app, page }) => {
    const settings = settingsOf(app);
    await expect(settings.getByRole("heading", { name: "Scene", exact: true })).toBeVisible();
    const roomType = settings.getByRole("radiogroup", { name: "Room type" });
    await roomType.getByRole("radio", { name: "Kitchen" }).click();
    await expect(roomType.getByRole("radio", { name: "Kitchen" })).toBeChecked();

    const walls = settings.getByRole("radiogroup", { name: "Walls" });
    await walls.getByRole("radio").nth(2).click();
    await expect(walls.getByRole("radio").nth(2)).toBeChecked();

    const window = settings.getByRole("switch", { name: "Window" });
    await window.click();
    await expect(window).toHaveAttribute("aria-checked", "false");

    // Leaving the step writes the last change.
    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Scene");
    await expect(roomType.getByRole("radio", { name: "Kitchen" })).toBeChecked();
    await expect(window).toHaveAttribute("aria-checked", "false");
  });

  test("comes before Render, by key too; the room is set here and the light there", async ({ app, page }) => {
    await expect(page.getByRole("radiogroup", { name: "Steps" }).getByRole("radio")).toHaveText(["Drawing", "Design", "Scene", "Render", "Build"]);
    await expect(settingsOf(app).getByRole("tab", { name: "Light" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Renders" })).toHaveCount(0);
    await page.keyboard.press("m");
    await expect(settingsOf(app).getByRole("tabpanel", { name: "Units" })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+4");
    await expect(page.getByRole("complementary", { name: "Render settings" })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+3");
    // Back on the tab it was left on.
    await expect(settingsOf(app).getByRole("tabpanel", { name: "Units" })).toBeVisible();
  });
});
