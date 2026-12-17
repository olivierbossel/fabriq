import { expect, SAMPLE, test } from "./fixtures";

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

  test("keeps views: saved and named, gone back to, changed, removed, kept after a reload", async ({ app, page }) => {
    const settings = page.getByRole("complementary", { name: "Render settings" });
    await settings.getByRole("tab", { name: "Camera" }).click();
    const presets = settings.getByRole("radiogroup", { name: "View" });
    const views = settings.getByRole("region", { name: "Saved views" });
    await expect(page.getByRole("button", { name: /^Render all views/ })).toHaveCount(0);

    await presets.getByRole("radio", { name: "Front" }).click();
    await views.getByRole("button", { name: "Save this view" }).click();
    await views.getByRole("textbox", { name: "Name of the view" }).fill("From the door");
    await page.keyboard.press("Enter");
    await presets.getByRole("radio", { name: "Close-up" }).click();
    await views.getByRole("button", { name: "Save this view" }).click();
    // Esc keeps the name proposed.
    await page.keyboard.press("Escape");
    await expect(views.getByRole("button", { name: "Go to View 2" })).toHaveAttribute("aria-current", "true");

    await views.getByRole("button", { name: "Go to From the door" }).click();
    await expect(presets.getByRole("radio", { name: "Front" })).toBeChecked();
    await presets.getByRole("radio", { name: "¾ right" }).click();
    await views.getByRole("button", { name: "From the door: more" }).click();
    await page.getByRole("menuitem", { name: "Update to this view" }).click();
    await expect(views.getByRole("button", { name: "Go to From the door" })).toHaveAttribute("aria-current", "true");
    await views.getByRole("button", { name: "View 2: more" }).click();
    await page.getByRole("menuitem", { name: "Remove" }).click();
    await expect(page.getByRole("button", { name: "Render all views (1)" })).toBeVisible();

    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Render");
    await settings.getByRole("tab", { name: "Camera" }).click();
    await presets.getByRole("radio", { name: "Front" }).click();
    await views.getByRole("button", { name: "Go to From the door" }).click();
    await expect(presets.getByRole("radio", { name: "¾ right" })).toBeChecked();
  });

  test("renders every saved view with the fast renderer, each under its name", async ({ page }) => {
    test.slow(); // two renders, without a graphics card
    const settings = page.getByRole("complementary", { name: "Render settings" });
    await settings.getByRole("tab", { name: "Camera" }).click();
    const views = settings.getByRole("region", { name: "Saved views" });
    for (const [preset, name] of [["Front", "From the door"], ["Close-up", "Shelves"]] as const) {
      await settings.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: preset }).click();
      await views.getByRole("button", { name: "Save this view" }).click();
      await views.getByRole("textbox", { name: "Name of the view" }).fill(name);
      await page.keyboard.press("Enter");
    }
    await page.getByRole("radiogroup", { name: "Renderer" }).getByRole("radio", { name: "Fast" }).click();
    await page.getByRole("button", { name: "Render all views (2)" }).click();
    const gallery = page.getByRole("region", { name: "Renders" });
    await expect(gallery.getByRole("button", { name: "Render 2 · Shelves" })).toBeVisible({ timeout: 150_000 });
    const first = gallery.getByRole("button", { name: /^Render 1 · From the door/ });
    await expect(first).toBeVisible();

    // Its right-click menu: the project's picture, then deleted once confirmed.
    await first.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Set as thumbnail" }).click();
    await expect(first).toHaveAccessibleName(/thumbnail/i);
    await first.click({ button: "right" });
    await page.getByRole("menuitem", { name: /^Delete/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /^Delete/ }).click();
    await expect(first).toHaveCount(0);
    // The camera is where it was, and the views are still there.
    await expect(views.getByRole("button", { name: "Go to Shelves" })).toHaveAttribute("aria-current", "true");
  });

  test("a render asked for before the 3D view is loaded waits for it", async ({ app, page }) => {
    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Render");
    // In the page, so that nothing is waited for between the two clicks.
    await page.evaluate(async () => {
      const find = (role: string, text: string) => [...document.querySelectorAll<HTMLElement>(role)].find((e) => e.textContent?.startsWith(text));
      while (!find("[role=radio]", "Fast")) await new Promise((done) => setTimeout(done, 5));
      find("[role=radio]", "Fast")!.click();
      await new Promise((done) => setTimeout(done, 0));
      find("button:not([role])", "Render1920")!.click();
    });
    await expect(page.getByRole("region", { name: "Renders" }).getByRole("button", { name: "Render 1", exact: true })).toBeVisible({ timeout: 45_000 });
  });
});
