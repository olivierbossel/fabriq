import { expect, test } from "./fixtures";

test.describe("Render step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Render");
  });

  test("sets up the room: type, walls, window", async ({ page }) => {
    const settings = page.getByRole("complementary", { name: "Scene settings" });
    await expect(settings.getByRole("heading", { name: "Present" })).toBeVisible();
    const roomType = settings.getByRole("radiogroup", { name: "Room type" });
    await roomType.getByRole("radio", { name: "Kitchen" }).click();
    await expect(roomType.getByRole("radio", { name: "Kitchen" })).toBeChecked();

    const walls = settings.getByRole("radiogroup", { name: "Walls" });
    await walls.getByRole("radio").nth(2).click();
    await expect(walls.getByRole("radio").nth(2)).toBeChecked();

    const window = settings.getByRole("switch", { name: "Window" });
    await window.click();
    await expect(window).toHaveAttribute("aria-checked", "false");
  });

  test("the scene settings have Room, Units, Light and Camera tabs", async ({ page }) => {
    const settings = page.getByRole("complementary", { name: "Scene settings" });
    for (const tab of ["Units", "Light", "Camera", "Room"]) {
      await settings.getByRole("tab", { name: tab }).click();
      await expect(settings.getByRole("tabpanel", { name: tab })).toBeVisible();
    }
  });

  test("offers both renderers, and the gallery starts empty", async ({ page }) => {
    const renderer = page.getByRole("radiogroup", { name: "Renderer" });
    await renderer.getByRole("radio", { name: "Fast" }).click();
    await expect(renderer.getByRole("radio", { name: "Fast" })).toBeChecked();
    await expect(page.getByRole("button", { name: /^Render/ }).last()).toBeVisible();
    await expect(page.getByRole("region", { name: "Renders" })).toContainText("No renders yet");
  });
});
