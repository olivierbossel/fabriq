import { expect, test } from "./fixtures";

test.describe("Render step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Render");
  });

  test("the render settings have Light and Camera tabs", async ({ page }) => {
    const settings = page.getByRole("complementary", { name: "Render settings" });
    await expect(settings.getByRole("heading", { name: "Render" })).toBeVisible();
    await expect(settings.getByRole("tab")).toHaveText(["Light", "Camera"]);
    await page.keyboard.press("c");
    await expect(settings.getByRole("tabpanel", { name: "Camera" })).toBeVisible();
    await settings.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: "Front" }).click();
    await settings.getByRole("tab", { name: "Light" }).click();
    await expect(settings.getByRole("tabpanel", { name: "Light" })).toBeVisible();
  });

  test("offers both renderers, and the gallery starts empty", async ({ page }) => {
    const renderer = page.getByRole("radiogroup", { name: "Renderer" });
    await renderer.getByRole("radio", { name: "Fast" }).click();
    await expect(renderer.getByRole("radio", { name: "Fast" })).toBeChecked();
    await expect(page.getByRole("button", { name: /^Render/ }).last()).toBeVisible();
    await expect(page.getByRole("region", { name: "Renders" })).toContainText("No renders yet");
  });
});
