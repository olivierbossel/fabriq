import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const whole = (page: Page) => page.getByRole("img", { name: /^Front view of the whole furniture/ });
const view3d = (page: Page) => page.getByRole("img", { name: /^3D view of/ });
/** The overall width the whole view gives, mm. */
const width = async (page: Page) => Number(/furniture, ([\d.]+) by/.exec((await whole(page).getAttribute("aria-label")) ?? "")?.[1] ?? 0);
const region = (page: Page) => page.getByRole("region", { name: "2D" });
const drawnCabinet = (page: Page, id: string) => region(page).locator(`[data-cabinet="${id}"]`).first();
/** A case's left side in the whole view, mm from b1's (b1, 600 mm wide, is the ruler: the drawing scales as cases move). */
async function leftOf(page: Page, id: string) {
  const [r, b] = [(await drawnCabinet(page, "b1").boundingBox())!, (await drawnCabinet(page, id).boundingBox())!];
  return Math.round(((b.x - r.x) * 600) / r.width);
}

/** Base units b1, b2 (with a place of its own, 150 mm after b1) and b3 after it, and a wall unit over b1. */
async function apart(app: App) {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  await page.evaluate(() => {
    const box = (id: string, name: string, w: number, h: number, more: object = {}) =>
      ({ id, name, width: w, height: h, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [
        box("b1", "Base 1", 600, 870), box("b2", "Base 2", 600, 870, { placement: { x: 750, y: 0 } }), box("b3", "Base 3", 600, 870),
        box("w1", "Wall 1", 600, 700, { depth: 350, placement: { x: 0, y: 0, z: 1400 } }),
      ];
      design.meubles[0].trims = [];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(whole(page)).toBeVisible();
  await expect.poll(() => width(page)).toBe(1950);
}

/** Holds the move key and presses at (x, y); `to` moves step by step. */
async function press(page: Page, x: number, y: number) {
  await page.mouse.move(x, y);
  await page.keyboard.down("ControlOrMeta");
  await page.mouse.down();
  return {
    to: (dx: number, dy = 0) => page.mouse.move(x + dx, y + dy, { steps: 6 }),
    sweep: async (dx: number, dy: number, until: () => Promise<boolean>, max = 200) => {
      for (let k = 1; k <= max; k++) {
        await page.mouse.move(x + dx * k, y + dy * k);
        if (await until()) return;
      }
      throw new Error("never met");
    },
    up: async () => { await page.mouse.up(); await page.keyboard.up("ControlOrMeta"); },
  };
}

test.describe("Moving cases with the move key", () => {
  test("in the whole view: a case put against the one before it closes the gap, with a guide; undo, kept after a reload", async ({ app, page }) => {
    await apart(app);
    // The bottom of the 2D view says how.
    await expect(page.getByText(/^(⌘|Ctrl)-drag a cabinet to move it: it snaps to the others and stops against them · (⌥|Alt): no snapping$/)).toBeVisible();
    const b = (await drawnCabinet(page, "b2").boundingBox())!;
    const h = await press(page, b.x + b.width / 2, b.y + b.height / 2);
    await h.sweep(-2, 0, async () => (await leftOf(page, "b2")) === 600);
    await expect(region(page).locator('[data-guide="touch"]')).toHaveCount(1);
    await h.up();
    await expect.poll(() => leftOf(page, "b2")).toBe(600);
    await expect(region(page).locator("[data-guide]")).toHaveCount(0);
    // b3 stays where it was: only what is moved moves.
    await expect.poll(() => leftOf(page, "b3")).toBe(1350);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => leftOf(page, "b2")).toBe(750);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect.poll(() => leftOf(page, "b2")).toBe(600);
    await app.save();
    await page.reload();
    await expect.poll(() => leftOf(page, "b2")).toBe(600);
  });

  test("in the whole view: a case stops against the next one instead of going into it; the last one moves away, the others stay", async ({ app, page }) => {
    await apart(app);
    const b2 = (await drawnCabinet(page, "b2").boundingBox())!;
    // b2 towards b3, which it touches: it does not go in, nothing moves.
    let h = await press(page, b2.x + b2.width / 2, b2.y + b2.height / 2);
    await h.to(80);
    await h.up();
    await expect.poll(() => leftOf(page, "b2")).toBe(750);
    await expect.poll(() => width(page)).toBe(1950);

    // b3 away to the right: a gap opens after b2, b1 and b2 stay.
    const b3 = (await drawnCabinet(page, "b3").boundingBox())!;
    h = await press(page, b3.x + b3.width / 2, b3.y + b3.height / 2);
    await h.to(60);
    await h.up();
    await expect.poll(() => width(page)).toBeGreaterThan(1950);
    expect(await leftOf(page, "b2")).toBe(750);
    expect(await leftOf(page, "b3")).toBeGreaterThan(1350);
  });

  test("in the whole view: without the key a base unit does not move; Escape puts a moved one back", async ({ app, page }) => {
    await apart(app);
    const b = (await drawnCabinet(page, "b2").boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 60, b.y + b.height / 2, { steps: 6 });
    await page.mouse.up();
    // Without the key the press is a click: nothing is moved, the case opens on its own.
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(whole(page)).toBeVisible();
    await expect.poll(() => width(page)).toBe(1950);

    await expect.poll(() => leftOf(page, "b2")).toBe(750);
    const h = await press(page, b.x + b.width / 2, b.y + b.height / 2);
    await h.sweep(-2, 0, async () => (await leftOf(page, "b2")) === 600);
    await page.keyboard.press("Escape");
    await h.up();
    await expect.poll(() => leftOf(page, "b2")).toBe(750);
  });

  test("in the whole view: a wall unit moved up hides its grips while it moves, which come back where it went", async ({ app, page }) => {
    await apart(app);
    await page.getByRole("complementary", { name: "Editor" }).getByRole("combobox", { name: "Cabinet", exact: true }).click();
    await page.getByRole("option", { name: /Wall 1/ }).click();
    const height = page.getByRole("slider", { name: /^Height of \d · Wall 1$/ });
    await expect(height).toBeVisible();
    const before = (await height.boundingBox())!.y;
    const w = (await drawnCabinet(page, "w1").boundingBox())!;
    const h = await press(page, w.x + w.width / 2, w.y + w.height / 2);
    await h.to(0, -40);
    await expect(page.getByRole("slider")).toHaveCount(0);
    await h.up();
    await expect(height).toBeVisible();
    await expect.poll(async () => (await height.boundingBox())!.y).toBeLessThan(before - 10);
  });

  test("in 3D: a case dragged with the key goes against the one before it, the free space shown; the view itself does not turn", async ({ app, page }) => {
    await apart(app);
    const v = (await view3d(page).boundingBox())!;
    const before = await view3d(page).screenshot();
    // b2 is in the middle of the furniture, which the camera frames: the press is on it.
    const h = await press(page, v.x + v.width / 2, v.y + v.height * 0.62);
    const live = page.locator("[data-live][data-snaps]");
    await h.sweep(-2, 0, async () => (await leftOf(page, "b2")) === 600, 250);
    await expect(live).toBeVisible();
    await expect(live).toHaveAttribute("data-snaps", /x:touch/);
    await expect(live.locator('[data-gap="left"]')).toHaveText("← 0");
    await h.up();
    await expect(live).toHaveCount(0);
    await expect.poll(() => leftOf(page, "b2")).toBe(600);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => leftOf(page, "b2")).toBe(750);

    // A drag without the key turns the view, and moves nothing.
    await page.mouse.move(v.x + v.width / 2, v.y + v.height * 0.62);
    await page.mouse.down();
    await page.mouse.move(v.x + v.width / 2 - 120, v.y + v.height * 0.62, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => leftOf(page, "b2")).toBe(750);
    expect((await view3d(page).screenshot()).equals(before)).toBe(false);
  });
});
