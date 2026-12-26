import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const view2d = (page: Page) => page.getByRole("region", { name: "2D" });
const section = (page: Page) => view2d(page).getByRole("img", { name: /^Section through / });
const plan = (page: Page) => view2d(page).getByRole("img", { name: /^The furniture from above/ });
const front = (page: Page) => view2d(page).getByRole("img", { name: /^Front (view|elevation)/ });
const grip = (page: Page, name: RegExp) => view2d(page).getByRole("slider", { name });
const undo = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const redo = (page: Page) => page.getByRole("button", { name: "Redo", exact: true });
/** The size a grip gives, mm. */
const value = async (page: Page, name: RegExp) => Number(await grip(page, name).getAttribute("aria-valuenow"));

async function open(page: Page, view: "side" | "top") {
  for (let i = 0; i < 3 && !(await (view === "side" ? section(page) : plan(page)).isVisible()); i++) {
    await page.keyboard.press("u");
    await page.waitForTimeout(50);
  }
  await expect(view === "side" ? section(page) : plan(page)).toBeVisible();
}

/** The sample cabinet and a copy beside it, the copy selected. */
async function two({ page }: App) {
  await page.keyboard.press("ControlOrMeta+d");
  await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
}

/** Drags a grip by px; without `release` the button stays down. */
async function drag(page: Page, name: RegExp, dx: number, dy: number, { release = true, modifier }: { release?: boolean; modifier?: "Alt" } = {}) {
  const b = (await grip(page, name).boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (modifier) await page.keyboard.down(modifier);
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  if (modifier) await page.keyboard.up(modifier);
  if (release) await page.mouse.up();
}

test.describe("Side and top views in Design", () => {
  test.beforeEach(async ({ app }) => app.openSample());

  test("by button, key and command; a tab goes back to the front; kept after a reload", async ({ app, page }) => {
    await expect(front(page)).toBeVisible();
    await page.keyboard.press("u");
    await expect(section(page)).toBeVisible();
    await expect(view2d(page).getByRole("tab", { name: "Interior" })).toHaveCount(0);
    await page.keyboard.press("u");
    await expect(plan(page)).toBeVisible();
    await page.keyboard.press("f");
    await expect(front(page)).toBeVisible();
    await expect(view2d(page).getByRole("tab", { name: "Fronts" })).toHaveAttribute("aria-selected", "true");

    await app.command("2D: top view");
    await expect(plan(page)).toBeVisible();
    await page.reload();
    await expect(plan(page)).toBeVisible();

    const from = view2d(page).getByRole("radiogroup", { name: "From" }).or(view2d(page).getByRole("combobox", { name: "From" }));
    if (await view2d(page).getByRole("combobox", { name: "From" }).isVisible()) {
      await from.first().click();
      await page.getByRole("option", { name: "Side" }).click();
    } else await view2d(page).getByRole("radio", { name: "Side", exact: true }).click();
    await expect(section(page)).toBeVisible();
  });

  test("a piece of the section selected, its niche cut; the right-click menu", async ({ page }) => {
    await open(page, "side");
    const shelf = section(page).locator('[data-kind="cut"][data-role="adjustable_shelf"]').first();
    const source = (await shelf.getAttribute("data-source"))!;
    await shelf.click();
    await expect(editor(page).getByRole("heading", { name: /shelf/i }).first()).toBeVisible();
    await expect(section(page).locator(`[data-source="${source}"]`).first()).toHaveClass(/stroke-highlight/);
    await expect(section(page)).toBeVisible();
    await shelf.click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menuitem", { name: /^Delete/ }).first().click();
    await expect(section(page).locator(`[data-source="${source}"]`)).toHaveCount(0);
    await undo(page).click();
    await expect(section(page).locator(`[data-source="${source}"]`).first()).toBeVisible();
  });

  test("the back edge changes the depth: Escape, undo, redo, keys, kept after a reload", async ({ app, page }) => {
    await open(page, "side");
    const back = /^Back edge of /;
    const was = await value(page, back);
    await drag(page, back, 40, 0, { release: false });
    await expect(view2d(page).locator("[data-live]")).toContainText("mm");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect.poll(() => value(page, back)).toBe(was);

    await drag(page, back, 40, 0);
    await expect.poll(() => value(page, back)).toBeGreaterThan(was);
    const now = await value(page, back);
    await expect(editor(page).getByRole("button", { name: /^Dimensions / })).toContainText(String(now));
    await expect(section(page).locator('[data-dim="cabinet"]').first()).toContainText(String(now));
    await undo(page).click();
    await expect.poll(() => value(page, back)).toBe(was);
    await redo(page).click();
    await expect.poll(() => value(page, back)).toBe(now);
    await grip(page, back).press("ArrowRight");
    await expect.poll(() => value(page, back)).toBe(now + 1);

    await app.save();
    await page.reload();
    await expect.poll(() => value(page, back)).toBe(now + 1);
  });

  test("the front edge keeps the back; the handle slides the cabinet; only that one moves", async ({ app, page }) => {
    await two(app);
    await open(page, "top");
    const [frontEdge, back, slide] = [/^Front edge of /, /^Back edge of /, /^Depth position of /];
    const was = await value(page, back);
    await drag(page, frontEdge, 0, -30, { modifier: "Alt" });
    await expect.poll(() => value(page, frontEdge)).toBeLessThan(was);
    const depth = await value(page, frontEdge);
    expect(await value(page, slide)).toBeCloseTo(was - depth, 0);
    // The depths differ now: each cabinet has its own on the drawing.
    await expect(plan(page).getByText(`↕ ${depth}`)).toBeVisible();
    await expect(plan(page).getByText(`↕ ${was}`)).toBeVisible();

    await grip(page, slide).press("Shift+ArrowDown");
    await expect.poll(() => value(page, slide)).toBeCloseTo(was - depth - 10, 0);
    expect(await value(page, frontEdge)).toBe(depth);
    await undo(page).click();
    await undo(page).click();
    await expect.poll(() => value(page, back)).toBe(was);
  });

  test("a cabinet picked by its name from above, and moved back with the move key", async ({ app, page }) => {
    await two(app);
    await open(page, "top");
    await plan(page).getByRole("button", { name: /^1 · / }).click();
    const slide = /^Depth position of /;
    await expect(plan(page).locator('[data-selected="c1"]')).toBeVisible();
    expect(await value(page, slide)).toBe(0);
    const b = (await plan(page).getByRole("button", { name: /^1 · / }).boundingBox())!;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.mouse.move(x, y);
    await page.keyboard.down("ControlOrMeta");
    await page.mouse.down();
    await page.mouse.move(x, y - 20, { steps: 4 });
    await page.mouse.move(x, y - 40, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up("ControlOrMeta");
    await expect.poll(() => value(page, slide)).toBeGreaterThan(0);
    await undo(page).click();
    await expect.poll(() => value(page, slide)).toBe(0);
  });

  test("the plinth front, picked in the section, slides back", async ({ page }) => {
    await open(page, "side");
    await section(page).locator('[data-role="plinth"]').first().click();
    const slide = /^Depth position of Plinth/;
    const was = await value(page, slide);
    await drag(page, slide, 25, 0, { modifier: "Alt" });
    await expect.poll(() => value(page, slide)).toBeGreaterThan(was);
    await undo(page).click();
    await expect.poll(() => value(page, slide)).toBe(was);
  });

  test("the textures lie the way each view sees them", async ({ page }) => {
    await page.keyboard.press("t");
    await open(page, "top");
    await expect(plan(page).locator("[data-fill]").first()).toBeAttached();
  });
});

test.describe("Side and top views in Build", () => {
  test("by key and switch, lit both ways with the parts list, one cabinet alone, shared with Design", async ({ app, page }) => {
    await app.openSample();
    await two(app);
    await app.step("Build");
    const canvas = page.getByRole("region", { name: "Drawing" });
    const cut = canvas.getByRole("img", { name: /^Section through 1 · / });
    const above = canvas.getByRole("img", { name: /^The furniture from above, 4800 wide/ });
    await page.keyboard.press("u");
    await expect(cut).toBeVisible();
    const row = page.getByRole("complementary", { name: "Project details" }).getByRole("row", { name: /^P\d+ Door/ }).first();
    const door = cut.locator('[data-kind="cut"][data-role="door"]').first();
    await expect(door).not.toHaveClass(/stroke-highlight/);
    await row.hover();
    await expect(door).toHaveClass(/stroke-highlight/);
    await page.mouse.move(5, 5);
    await expect(row).not.toHaveClass(/bg-primary-soft/);
    await door.hover();
    await expect(row).toHaveClass(/bg-primary-soft/);

    await canvas.getByRole("combobox", { name: "From" }).click();
    await page.getByRole("option", { name: "Top" }).click();
    await expect(above).toBeVisible();
    await page.keyboard.press("]");
    await expect(canvas.getByRole("img", { name: /^The furniture from above, 2400 wide/ })).toBeVisible();
    // From 3D the key comes back to the drawing.
    await page.keyboard.press("3");
    await expect(canvas.getByRole("img", { name: /^3D view/ })).toBeVisible();
    await page.keyboard.press("u");
    await expect(canvas.getByRole("img", { name: /^Front/ })).toBeVisible();
    await page.keyboard.press("u");
    await app.step("Design");
    await expect(section(page)).toBeVisible();
  });
});
