import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/**
 * The mouse's side buttons. Playwright presses only left, middle and right: the browser's events for the back (3) and
 * forward (4) buttons are sent as the browser sends them, down then up, on the element under the pointer.
 */
const side = (page: Page, button: 3 | 4) => page.evaluate((b) => {
  const at = document.elementFromPoint(5, 5) ?? document.body;
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "auxclick"]) {
    const Ctor = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    at.dispatchEvent(new Ctor(type, { button: b, bubbles: true, cancelable: true, composed: true }));
  }
}, button);
const back = (page: Page) => side(page, 3);
const forward = (page: Page) => side(page, 4);

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const drawn = (page: Page, id: string) => page.getByRole("region", { name: "2D" }).locator(`[data-source^="@unit/${id}"]`).first();

test.describe("The mouse's back and forward buttons", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
  });

  test("back closes an overlay tab as Escape does; forward opens it again; a click in between forgets it", async ({ app, page }) => {
    await app.overlayTabFromProject("Profile");
    await back(page);
    await expect(app.panels).toHaveCount(0);
    await forward(page);
    await expect(app.panels).toBeVisible();
    await expect(page.getByRole("tab", { name: "Profile", exact: true })).toHaveAttribute("aria-selected", "true");

    await back(page);
    await expect(app.panels).toHaveCount(0);
    await page.getByRole("region", { name: "2D" }).click({ position: { x: 5, y: 200 } });
    await forward(page);
    await expect(app.panels).toHaveCount(0);
  });

  test("back goes up a level in the editor, step by step; forward comes back down", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+d");
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
    await drawn(page, "plinth-").click();
    const heading = editor(page).getByRole("heading", { name: "Plinth front" });
    await expect(heading).toBeVisible();
    await back(page);
    await expect(heading).toHaveCount(0);
    await forward(page);
    await expect(heading).toBeVisible();
  });

  test("back during a drag puts things back, as Escape does", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+d");
    const grip = page.getByRole("slider", { name: /^Height of \d · / });
    const before = await grip.getAttribute("aria-valuenow");
    const b = (await grip.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y - 40, { steps: 4 });
    await expect(page.locator("[data-live]")).toBeVisible();
    await back(page);
    await page.mouse.up();
    await expect(page.locator("[data-live]")).toHaveCount(0);
    await expect(grip).toHaveAttribute("aria-valuenow", before!);
  });
});
