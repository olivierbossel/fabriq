import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const position = (page: Page) => editor(page).getByRole("group", { name: "Handle position" });
/** The two leaves of a double door, and a leaf of the other double door. */
const LEFT = "c1/col0/sec0/doorL";
const RIGHT = "c1/col0/sec0/doorR";
const OTHER = "c1/col2/sec0/doorL";

/** The middle of a front's handle as drawn, in screen pixels. */
async function handleAt(page: Page, source: string): Promise<{ x: number; y: number }> {
  return elevation(page).locator(`[data-source="${source}"] [data-handle]`).evaluate((l) => {
    const b = l.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
}

/** Screen pixels per millimetre: the cabinet's 2400 mm between the outer faces of its sides. */
async function scale(page: Page): Promise<number> {
  const box = async (s: string) => (await elevation(page).locator(`[data-source="${s}"]`).first().boundingBox())!;
  const l = await box("c1/sideL");
  const r = await box("c1/sideR");
  return (r.x + r.width - l.x) / 2400;
}

/** Selects a door by clicking the middle of it (its handle is on its free edge). */
async function selectDoor(page: Page, source: string) {
  const b = (await elevation(page).locator(`[data-source="${source}"]`).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 3);
  await expect(position(page)).toBeVisible();
}

async function typeOffset(page: Page, axis: "X (mm)" | "Y (mm)", mm: string) {
  const field = position(page).getByRole("textbox", { name: axis });
  await field.fill(mm);
  await field.press("Enter");
}

async function scope(page: Page, name: string) {
  await position(page).getByRole("combobox", { name: "Move" }).click();
  await page.getByRole("option", { name, exact: true }).click();
}

const near = (a: number, b: number, px = 1.5) => expect(Math.abs(a - b), `${a} ≈ ${b}`).toBeLessThanOrEqual(px);

test.describe("Moving handles", () => {
  test.beforeEach(async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("tab", { name: "Fronts", exact: true }).click();
    await expect(elevation(page).locator(`[data-source="${LEFT}"] [data-handle]`)).toBeAttached();
  });

  test("moves a door's handles by typed offsets, mirrored on its two leaves, then every door, and undoes it", async ({ page }) => {
    // The panel opened by the selection narrows the drawing: measured once it is open.
    await selectDoor(page, LEFT);
    const s = await scale(page);
    const l0 = await handleAt(page, LEFT);
    const r0 = await handleAt(page, RIGHT);
    const o0 = await handleAt(page, OTHER);

    // This door: X goes towards the hinges (left on the left leaf, right on the right one), Y goes up.
    await typeOffset(page, "X (mm)", "60");
    await typeOffset(page, "Y (mm)", "100");
    const l1 = await handleAt(page, LEFT);
    const r1 = await handleAt(page, RIGHT);
    near(l1.x, l0.x - 60 * s);
    near(r1.x, r0.x + 60 * s);
    near(l1.y, l0.y - 100 * s);
    near(r1.y, l1.y);
    expect(await handleAt(page, OTHER)).toEqual(o0);

    // Every door of the cabinet.
    await scope(page, "All of this kind");
    await typeOffset(page, "X (mm)", "80");
    near((await handleAt(page, LEFT)).x, l0.x - 80 * s);
    near((await handleAt(page, OTHER)).x, o0.x - 80 * s);
    near((await handleAt(page, OTHER)).y, o0.y - 100 * s);

    await page.getByRole("button", { name: "Undo" }).click();
    near((await handleAt(page, OTHER)).x, o0.x);
    near((await handleAt(page, LEFT)).x, l0.x - 60 * s);
    await page.getByRole("button", { name: "Redo" }).click();
    near((await handleAt(page, OTHER)).x, o0.x - 80 * s);

    // Back to the preset, from the field's reset button (this door only).
    await scope(page, "This one");
    await position(page).getByRole("button", { name: "Reset handle position" }).click();
    near((await handleAt(page, LEFT)).x, l0.x);
    near((await handleAt(page, LEFT)).y, l0.y);
    near((await handleAt(page, OTHER)).x, o0.x - 80 * s);
  });

  test("moves every handle of the design, drawers too", async ({ page }) => {
    await selectDoor(page, LEFT);
    const s = await scale(page);
    const drawer = elevation(page).locator('[data-source*="/drawer"] [data-handle]').first();
    const d0 = (await drawer.boundingBox())!;
    const l0 = await handleAt(page, LEFT);
    await scope(page, "Every cabinet");
    await typeOffset(page, "Y (mm)", "-30");
    near((await handleAt(page, LEFT)).y, l0.y + 30 * s);
    // The drawers are drawn in the Fronts tab too.
    near((await drawer.boundingBox())!.y, d0.y + 30 * s);
  });

  test("drags a handle, cancels a drag with Escape, and Shift-drags every door's handle", async ({ page }) => {
    await selectDoor(page, LEFT);
    const l0 = await handleAt(page, LEFT);
    const o0 = await handleAt(page, OTHER);

    // Escape puts it back while the button is still down.
    await page.mouse.move(l0.x, l0.y);
    await page.mouse.down();
    await page.mouse.move(l0.x, l0.y - 30, { steps: 5 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    near((await handleAt(page, LEFT)).y, l0.y);

    // A drag moves this door's handles only, and the panel shows the new offset.
    await page.mouse.move(l0.x, l0.y);
    await page.mouse.down();
    await page.mouse.move(l0.x, l0.y - 40, { steps: 8 });
    await page.mouse.up();
    near((await handleAt(page, LEFT)).y, l0.y - 40, 1);
    near((await handleAt(page, RIGHT)).y, l0.y - 40, 1);
    near((await handleAt(page, OTHER)).y, o0.y);
    await expect.poll(async () => Number(await position(page).getByRole("textbox", { name: "Y (mm)" }).inputValue())).toBeGreaterThan(0);

    // Shift: every door of the cabinet follows.
    const l1 = await handleAt(page, LEFT);
    await page.keyboard.down("Shift");
    await page.mouse.move(l1.x, l1.y);
    await page.mouse.down();
    await page.mouse.move(l1.x, l1.y + 60, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    near((await handleAt(page, LEFT)).y, l1.y + 60, 1);
    near((await handleAt(page, OTHER)).y, l1.y + 60, 1);
  });

  test("resets a moved handle from the context menu, and keeps a move after a reload", async ({ page }) => {
    await selectDoor(page, LEFT);
    const l0 = await handleAt(page, LEFT);
    await typeOffset(page, "Y (mm)", "120");
    const moved = await handleAt(page, LEFT);
    expect(moved.y).toBeLessThan(l0.y - 10);

    await page.waitForTimeout(1200); // kept about 700 ms after a change
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Living-room wall unit" })).toBeVisible();
    await page.getByRole("tab", { name: "Fronts", exact: true }).click();
    near((await handleAt(page, LEFT)).y, moved.y);

    const b = (await elevation(page).locator(`[data-source="${LEFT}"]`).boundingBox())!;
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 3, { button: "right" });
    await page.getByRole("menuitem", { name: "Reset handle position" }).click();
    near((await handleAt(page, LEFT)).y, l0.y);
  });
});
