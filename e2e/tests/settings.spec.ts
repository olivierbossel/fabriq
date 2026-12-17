import { expect, test } from "./fixtures";

test.describe("Settings", () => {
  test.beforeEach(async ({ app }) => {
    await app.launch();
  });

  test("switches the theme, kept after a reload", async ({ app, page }) => {
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    await (await app.overlayTab("Settings")).getByRole("radiogroup", { name: "Theme" }).getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  });

  test("switches the interface to French", async ({ app, page }) => {
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("combobox", { name: "Language" }).click();
    await page.getByRole("option", { name: "Français" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("tab", { name: "Projets" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Réglages" })).toBeVisible();

    await page.getByRole("tab", { name: "Projets" }).click();
    await page.getByRole("button", { name: /^Ouvrir / }).first().click();
    await expect(page.getByRole("radio", { name: "Conception" })).toBeChecked();
    for (const step of ["Plan", "Rendu", "Fabrication"]) await expect(page.getByRole("radio", { name: step })).toBeVisible();
  });

  test("the AI models page offers drawing intake only", async ({ app, page }) => {
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "AI models" }).click();
    await expect(page.getByText("Local models need the desktop app.")).toBeVisible();
    await settings.getByRole("tab", { name: "Use in Fabriq" }).click();
    await expect(settings.getByText("Drawing intake").first()).toBeVisible();
    await expect(settings.getByText(/Document extraction|Embeddings/)).toHaveCount(0);
  });

  test("adds a cloud AI service", async ({ app }) => {
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "AI models" }).click();
    await settings.getByRole("tab", { name: "Cloud services" }).click();
    await settings.getByRole("button", { name: "Add service" }).click();
    const service = settings.getByRole("article").first();
    await expect(service.getByRole("textbox", { name: "Address" })).toHaveValue(/^https:\/\//);
    const save = service.getByRole("button", { name: "Save key" });
    await expect(save).toBeDisabled();
    await service.getByRole("textbox", { name: /^API key/ }).fill("sk-test-not-a-real-key");
    await expect(save).toBeEnabled();
    await expect(service.getByRole("button", { name: "Test connection" })).toBeVisible();
    await service.getByRole("button", { name: "Remove" }).click();
  });

  test("About names the app and its engine", async ({ app }) => {
    const settings = await app.overlayTab("Settings");
    await settings.getByRole("button", { name: "About" }).click();
    await expect(settings).toContainText(/Fabriq \d+\.\d+\.\d+/);
    await expect(settings).toContainText(/engine \d+\.\d+\.\d+/);
    // The sources of the render assets are in docs/reference/credits.md, not here.
    await expect(settings).not.toContainText("Poly Haven");
  });
});
