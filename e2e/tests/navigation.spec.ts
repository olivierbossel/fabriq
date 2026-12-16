import { expect, test } from "./fixtures";

test.describe("Command palette, shortcuts and navigation", () => {
  test("the palette finds projects and commands, and runs a step change", async ({ app, page }) => {
    await app.openSample();
    const palette = await app.palette();
    await palette.getByRole("combobox").fill("buil");
    await expect(palette.getByRole("option", { name: /^Build/ })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("radio", { name: "Build" })).toBeChecked();

    const again = await app.palette();
    await again.getByRole("combobox").fill("zzzz-nothing");
    await expect(again.getByText("Nothing found.")).toBeVisible();
  });

  test("the palette opens a profile section or a Settings page directly, also over the overlay, and it is kept", async ({ app, page }) => {
    await app.openSample();
    const go = async (typed: string, option: string) => {
      const palette = await app.palette();
      await palette.getByRole("combobox").fill(typed);
      await expect(palette.getByRole("option", { name: option })).toBeVisible();
      await palette.getByRole("option", { name: option }).click();
      await expect(palette).toBeHidden();
    };
    const heading = (name: string) => page.getByRole("heading", { name, exact: true, level: 2 });
    const first = await app.palette();
    await first.getByRole("combobox").fill("val");
    await expect(first.getByRole("option").first()).toHaveText("Company profile › Values");
    await page.keyboard.press("Enter");
    await expect(heading("Values")).toBeVisible();
    // The profile is shown already: its section changes.
    await page.keyboard.press("ControlOrMeta+k");
    const palette = page.getByRole("dialog", { name: "Search and commands" });
    await palette.getByRole("combobox").fill("edge bands");
    await page.keyboard.press("Enter");
    await expect(heading("Edge bands")).toBeVisible();
    await go("about", "Settings › About");
    await expect(page.getByRole("button", { name: "About", exact: true })).toHaveAttribute("aria-current", "page");

    await page.waitForTimeout(1000); // the session is written a moment after a change
    await page.reload();
    // The keys are heard once the project is back on screen.
    await expect(page.getByRole("heading", { name: "Living-room wall unit", level: 1 })).toBeVisible();
    await app.command("Company profile");
    await expect(heading("Edge bands")).toBeVisible();
  });

  test("the palette switches the theme", async ({ app, page }) => {
    await app.launch();
    const palette = await app.palette();
    await palette.getByRole("combobox").fill("dark");
    await palette.getByRole("option", { name: "Theme · Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  });

  test("keyboard: steps, palette and shortcuts help", async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("main").click({ position: { x: 5, y: 5 } }); // focus out of any field
    await page.keyboard.press("ControlOrMeta+5");
    await expect(page.getByRole("radio", { name: "Build" })).toBeChecked();
    await page.keyboard.press("ControlOrMeta+1");
    await expect(page.getByRole("radio", { name: "Drawing" })).toBeChecked();
    await page.keyboard.press("ControlOrMeta+2");
    await expect(page.getByRole("radio", { name: "Design" })).toBeChecked();

    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("dialog", { name: "Search and commands" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const help = page.getByRole("dialog", { name: /^Keyboard shortcuts/ });
    await expect(help).toBeVisible();
    await help.getByRole("textbox", { name: "Filter shortcuts" }).fill("focus");
    await expect(help.getByRole("listitem").filter({ hasText: "Focus mode" })).toBeVisible();
    await help.getByRole("textbox", { name: "Filter shortcuts" }).fill("zzzz");
    await expect(help.getByText("No shortcut matches.")).toBeVisible();
  });

  test("focus mode hides the top bar until left", async ({ app, page }) => {
    await app.openSample();
    await app.command("Focus mode");
    await expect(page.getByRole("radiogroup", { name: "Steps" })).toBeHidden();
    await page.getByRole("button", { name: "Leave focus mode" }).click();
    await expect(page.getByRole("radiogroup", { name: "Steps" })).toBeVisible();
  });

  test("the overlay closes with Esc over a project, and reopens on the last step after a reload", async ({ app, page }) => {
    await app.openSample();
    await app.step("Build");
    await app.command("Settings");
    await expect(app.panels).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(app.panels).toBeHidden();

    await page.waitForTimeout(500); // the session is written 300 ms after a change
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Living-room wall unit" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Build" })).toBeChecked();
  });

  test("with no project open, the Projects panel cannot be dismissed", async ({ app, page }) => {
    await app.launch();
    await page.keyboard.press("Escape");
    await expect(app.panels).toBeVisible();
    await expect(app.panels.getByRole("button", { name: "Close" })).toHaveCount(0);
  });

  test("the header shows the logo of the theme, the cupboard alone in a narrow window, and the page has its icon", async ({ app, page }) => {
    const logo = page.locator("[data-slot=brand-mark]:visible");
    const shows = async (src: string) => {
      await expect(logo).toHaveCount(1);
      await expect(logo).toHaveAttribute("src", src);
      // Loaded, not a broken image: the file has its own size.
      await expect.poll(() => logo.evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBe(391);
    };
    await app.launch();
    await shows("/logo-light.png"); // with no project open
    await app.openProject();
    await expect(app.main.getByRole("img", { name: "Fabriq" })).toBeVisible();
    await shows("/logo-light.png");
    const width = async () => Math.round((await logo.boundingBox())!.width);
    expect(await width()).toBe(98);

    await app.command("Theme · Dark");
    await shows("/logo-dark.png");
    await page.setViewportSize({ width: 960, height: 700 });
    await expect.poll(width).toBe(30);
    // The project's name keeps its room beside it.
    expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.width).toBeGreaterThan(60);

    const icon = await page.locator("link[rel=icon]").getAttribute("href");
    expect((await page.request.get(icon!)).headers()["content-type"]).toBe("image/png");
  });
});

test.describe("Textures", () => {
  test("the library starts empty and offers an import", async ({ app }) => {
    await app.launch();
    const textures = await app.overlayTab("Textures");
    await expect(textures.getByText("No textures yet")).toBeVisible();
    await expect(textures.getByRole("searchbox", { name: "Search textures" })).toBeVisible();
    await expect(textures.getByRole("button", { name: /^Import…/ })).toBeVisible();
  });
});
