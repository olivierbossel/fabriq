import { expect, SAMPLE, test } from "./fixtures";

type Page = import("@playwright/test").Page;


const item = (page: Page, name: string | RegExp) => page.getByRole("menuitem", { name });

/** Whether the browser's own menu would have shown, at the next right click. */
const nativeMenus = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { natives: number };
  w.natives = 0;
  // After the app's own listener, which is on the window too.
  window.addEventListener("contextmenu", (e) => { if (!e.defaultPrevented) w.natives++; });
});

test.describe("Text fields", () => {
  test("cut, paste, copy and select all; undo takes back a paste", async ({ app, page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await app.launch();
    await page.getByRole("button", { name: "New project" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    const name = dialog.getByRole("textbox", { name: "Name" });
    const customer = dialog.getByRole("textbox", { name: "Customer" });
    await name.fill("Kitchen Dupont");
    await name.click({ button: "right" });
    await expect(item(page, /^Cut/)).toHaveAttribute("aria-disabled", "true");
    await item(page, /^Select all/).click();
    await name.click({ button: "right" });
    await item(page, /^Cut/).click();
    await expect(name).toHaveValue("");
    await customer.click({ button: "right" });
    await item(page, /^Paste/).click();
    await expect(customer).toHaveValue("Kitchen Dupont");
    // The dialog stays open, and the field takes the keyboard again.
    await expect(customer).toBeFocused();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(customer).toHaveValue("");
  });

  test("a search field in the overlay pastes too", async ({ app, page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await app.launch();
    await page.evaluate(() => navigator.clipboard.writeText("nothing like it"));
    const search = (await app.overlayTab("Textures")).getByRole("searchbox");
    await search.click({ button: "right" });
    await item(page, /^Paste/).click();
    await expect(search).toHaveValue("nothing like it");
    await expect(app.panels).toBeVisible();
  });
});

test("the browser's own menu never shows, on any step", async ({ app, page }) => {
  await app.openSample();
  await nativeMenus(page);
  for (const step of ["Drawing", "Design", "Scene", "Render", "Build"] as const) {
    await app.step(step);
    await page.mouse.click(700, 450, { button: "right" });
    await page.keyboard.press("Escape");
    await page.getByRole("heading", { level: 1, name: SAMPLE }).click({ button: "right" });
    await page.keyboard.press("Escape");
  }
  expect(await page.evaluate(() => (window as unknown as { natives: number }).natives)).toBe(0);
});
