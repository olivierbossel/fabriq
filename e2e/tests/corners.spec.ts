import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const handle = (page: Page, corner: "Top left" | "Top right" | "Bottom left") => elevation(page).getByRole("slider", { name: `${corner} corner radius` });
const pane = (page: Page, name: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name }).click();
const rows = (page: Page, role: RegExp) => page.getByRole("row", { name: role });
const corners = (page: Page) => editor(page).getByRole("group", { name: "Corners" });

/** The sample project as one console: 1000 × 800 × 350, standing on its sides, one open column (or as `more` says). */
async function console_(page: Page, more: Record<string, unknown> = {}) {
  await page.evaluate((more) => {
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, columns: [{ id: "col0", root: { id: "sec0" } }], ...more }];
      design.meubles[0].trims = [];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  }, more);
  await page.reload();
}

/** Drags a corner handle in along its diagonal by `by` px, with Alt held or not. */
async function dragIn(page: Page, corner: "Top left" | "Top right", by: number, alt = false) {
  const box = (await handle(page, corner).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const sx = corner === "Top left" ? 1 : -1;
  await page.mouse.move(x, y);
  await page.mouse.down();
  if (alt) await page.keyboard.down("Alt");
  for (let k = 1; k <= 5; k++) await page.mouse.move(x + (sx * by * k) / 5, y + (by * k) / 5);
  await page.mouse.up();
  if (alt) await page.keyboard.up("Alt");
}

const radius = async (page: Page, corner: "Top left" | "Top right") => Number(await handle(page, corner).getAttribute("aria-valuenow"));

test.describe("Rounded corners", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await console_(page);
    await expect(handle(page, "Top left")).toBeVisible();
  });

  test("a corner handle rounds the top into the side with a solid block; Alt rounds the corner across too; undo, field, keys, kerf-bent; kept after a reload", async ({ app, page }) => {
    await pane(page, "Parts");
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);

    // Dragged in: the corner is round, made as a solid block.
    await dragIn(page, "Top left", 60);
    await expect.poll(() => radius(page, "Top left")).toBeGreaterThan(19);
    expect(await radius(page, "Top right")).toBe(0);
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(1);
    await expect(page.getByRole("img", { name: /^Front elevation, / }).locator('[data-source="c1/cornerTopLeft"]')).toHaveCount(1);

    // One drag, one undo step.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => radius(page, "Top left")).toBe(0);
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);

    // Alt: both top corners, to the same radius.
    await dragIn(page, "Top left", 60, true);
    await expect.poll(() => radius(page, "Top left")).toBeGreaterThan(19);
    expect(await radius(page, "Top right")).toBe(await radius(page, "Top left"));
    await expect(rows(page, /^P\d+ Corner block/)).toContainText(/2/);

    // The Corners panel shows the radii; 0 makes a corner square again.
    await editor(page).getByRole("button", { name: /^Corners/ }).click();
    const right = corners(page).getByRole("textbox", { name: "Top right", exact: true });
    await expect(right).toHaveValue(String(await radius(page, "Top right")));
    await right.fill("0");
    await right.press("Enter");
    await expect.poll(() => radius(page, "Top right")).toBe(0);

    // A key on the handle: 5 mm more.
    const before = await radius(page, "Top left");
    await handle(page, "Top left").focus();
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => radius(page, "Top left")).toBe(before + 5);

    // Kerf-bent: the top and the side become one longer piece; no block.
    const method = editor(page).getByRole("combobox", { name: "Top left: made as" });
    await method.click();
    await page.getByRole("option", { name: "Kerf-bent" }).click();
    await expect(method).toHaveText("Kerf-bent");
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);
    await expect(editor(page).getByRole("status").filter({ hasText: "1 kerf-bent piece" })).toBeVisible();

    await app.save();
    await page.reload();
    await expect.poll(() => radius(page, "Top left")).toBe(before + 5);
    expect(await radius(page, "Top right")).toBe(0);
    await editor(page).getByRole("button", { name: /^Corners/ }).click();
    await expect(editor(page).getByRole("combobox", { name: "Top left: made as" })).toHaveText("Kerf-bent");

    // A top laid on with an overhang cannot curve into the sides: the corner is square again, nothing is refused.
    await editor(page).getByRole("button", { name: "Back" }).first().click();
    await editor(page).getByRole("button", { name: /^Top/ }).click();
    const front = editor(page).getByRole("group", { name: "Overhang" }).getByRole("textbox", { name: "Front", exact: true });
    await front.fill("20");
    await front.press("Enter");
    await expect(handle(page, "Top left")).toHaveCount(0);
    await expect(page.getByText(/curve needs the top between the sides/)).toHaveCount(0);
    await editor(page).getByRole("button", { name: "Back" }).first().click();
    await expect(editor(page).getByRole("button", { name: /^Corners/ })).toContainText("Square");
  });

  test("a top that overhangs gets corners rounded seen from above; kept after a reload", async ({ app, page }) => {
    await editor(page).getByRole("button", { name: /^Top/ }).click();
    const front = editor(page).getByRole("group", { name: "Overhang" }).getByRole("textbox", { name: "Front", exact: true });
    await front.fill("20");
    await front.press("Enter");
    const plan = editor(page).getByRole("group", { name: "Rounded corners seen from above" });
    await plan.getByRole("checkbox", { name: "Same radius for all corners" }).check();
    const fl = plan.getByRole("textbox", { name: "Front left", exact: true });
    await fl.fill("50");
    await fl.press("Enter");
    for (const name of ["Front left", "Front right", "Back left", "Back right"]) {
      await expect(plan.getByRole("textbox", { name, exact: true })).toHaveValue("50");
    }
    // A top laid on: no handle for its corners seen from the front.
    await expect(handle(page, "Top left")).toHaveCount(0);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(plan.getByRole("textbox", { name: "Back right", exact: true })).toHaveValue("0");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(plan.getByRole("textbox", { name: "Back right", exact: true })).toHaveValue("50");

    await app.save();
    await page.reload();
    await editor(page).getByRole("button", { name: /^Top/ }).click();
    await expect(editor(page).getByRole("group", { name: "Rounded corners seen from above" }).getByRole("textbox", { name: "Front left", exact: true })).toHaveValue("50");
  });

  test("a door follows the curve of its corner; kept square from its menu or its panel; undo; kept after a reload", async ({ app, page }) => {
    await console_(page, { corners: { topLeft: { radius: 40, method: "block" } }, columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" } } }] });
    const fronts = () => page.getByRole("tab", { name: "Fronts", exact: true }).click();
    await fronts();
    const door = page.getByRole("img", { name: /^Front elevation, / }).locator('[data-source="c1/col0/sec0/door"]').first();
    const round = door.locator("polygon");
    // It follows the curve: drawn as a rounded outline.
    await expect(round.first()).toBeAttached();

    // Its menu keeps it square.
    await door.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Unfollow curves" }).click();
    await expect(round).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(round.first()).toBeAttached();
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(round).toHaveCount(0);

    // Its panel shows it, and follows the curve again.
    await door.click();
    const follow = editor(page).getByRole("checkbox", { name: "Follow the curve" });
    await expect(follow).not.toBeChecked();
    await follow.check();
    await expect(round.first()).toBeAttached();
    await door.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Unfollow curves" }).click();
    await expect(round).toHaveCount(0);

    await app.save();
    await page.reload();
    await fronts();
    await expect(door).toBeVisible();
    await expect(round).toHaveCount(0);
    await door.click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Follow curves" })).toBeVisible();
  });

  test("a bottom corner rounds on a plinth too: the plinth front keeps clear of the curve; undo; kept after a reload", async ({ app, page }) => {
    await console_(page, { base: { kind: "plinth", height: 80 } });
    await pane(page, "Parts");
    const plinth = rows(page, /^P\d+ Plinth/);
    await expect(plinth).toContainText("1000");
    // A handle, not a faded dot: the plinth does not stop it.
    await expect(handle(page, "Bottom left")).toBeVisible();
    await expect(elevation(page).locator("[data-corner-blocked]")).toHaveCount(0);

    await editor(page).getByRole("button", { name: /^Corners/ }).click();
    const field = corners(page).getByRole("textbox", { name: "Bottom left", exact: true });
    await field.fill("60");
    await field.press("Enter");
    await expect.poll(async () => Number(await handle(page, "Bottom left").getAttribute("aria-valuenow"))).toBe(60);
    await expect(plinth).toContainText("940");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(plinth).toContainText("1000");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(plinth).toContainText("940");

    await app.save();
    await page.reload();
    await pane(page, "Parts");
    await expect(rows(page, /^P\d+ Plinth/)).toContainText("940");
  });

  test("an inset door kept square at a kerf-bent corner: allowed from its menu, with a warning in its panel", async ({ page }) => {
    await console_(page, { corners: { topLeft: { radius: 100, method: "kerf" } }, columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left", position: "inset" } } }] });
    await page.getByRole("tab", { name: "Fronts", exact: true }).click();
    const door = page.getByRole("img", { name: /^Front elevation, / }).locator('[data-source="c1/col0/sec0/door"]').first();
    await expect(door.locator("polygon").first()).toBeAttached();
    await door.click({ button: "right" });
    const unfollow = page.getByRole("menuitem", { name: "Unfollow curves" });
    await expect(unfollow).not.toHaveAttribute("aria-disabled", "true");
    await unfollow.click();
    await expect(door.locator("polygon")).toHaveCount(0);
    await door.click();
    await expect(editor(page).getByRole("checkbox", { name: "Follow the curve" })).not.toBeChecked();
    await expect(editor(page).getByRole("status").filter({ hasText: "its corner runs into the curve" })).toBeVisible();
  });

  /** Opens the Corners panel on a view and gives its drawing's handle for a corner. */
  const openView = async (page: Page, view: "Front" | "Top" | "Side") => {
    await editor(page).getByRole("button", { name: /^Corners/ }).click();
    await switchView(page, view);
  };
  const switchView = (page: Page, view: "Front" | "Top" | "Side") => editor(page).getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: view }).click();
  const dot = (page: Page, corner: string) => editor(page).getByRole("slider", { name: `${corner} corner radius` });
  const value = async (page: Page, corner: string) => Number(await dot(page, corner).getAttribute("aria-valuenow"));
  /** Drags a dot of the panel's drawing by (dx, dy) px; `end`: let go, or Escape first. */
  const dragDot = async (page: Page, corner: string, dx: number, dy: number, end: "drop" | "escape" = "drop") => {
    const box = (await dot(page, corner).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let k = 1; k <= 5; k++) await page.mouse.move(x + (dx * k) / 5, y + (dy * k) / 5);
    if (end === "escape") {
      await expect.poll(() => value(page, corner)).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
    }
    await page.mouse.up();
  };

  test("a corner seen from above rounds by its field: the door is narrowed, its hinges on a post; kerf-bent; undo; kept after a reload", async ({ app, page }) => {
    await console_(page, { columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" } } }] });
    await pane(page, "Parts");
    await expect(rows(page, /^P\d+ Door/)).toContainText("997");
    await openView(page, "Top");
    const field = corners(page).getByRole("textbox", { name: "Front left", exact: true });
    await field.fill("100");
    await field.press("Enter");
    await expect.poll(() => value(page, "Front left")).toBe(100);
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(1);
    await expect(rows(page, /^P\d+ Hinge post/)).toHaveCount(1);
    await expect(rows(page, /^P\d+ Door/)).toContainText("897");
    await expect(rows(page, /^P\d+ Bottom/)).toContainText("⌒");
    await expect(elevation(page).locator('[data-source="c1/cornerFrontLeft"]')).toHaveCount(1);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);
    await expect(rows(page, /^P\d+ Hinge post/)).toHaveCount(0);
    await expect(rows(page, /^P\d+ Door/)).toContainText("997");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect.poll(() => value(page, "Front left")).toBe(100);

    await editor(page).getByRole("combobox", { name: "Front left: made as" }).click();
    await page.getByRole("option", { name: "Kerf-bent" }).click();
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);
    await expect(rows(page, /^P\d+ Side/).filter({ hasText: "⌒ 1 bend" })).toHaveCount(1);

    await app.save();
    await page.reload();
    await expect(editor(page).getByRole("button", { name: /^Corners/ })).toContainText("1 rounded");
    await openView(page, "Top");
    await expect(corners(page).getByRole("textbox", { name: "Front left", exact: true })).toHaveValue("100");
    await expect(editor(page).getByRole("combobox", { name: "Front left: made as" })).toHaveText("Kerf-bent");
  });

  test("the dots of the panel's drawing round corners seen from the side and from above; Escape, undo, same radius for all; a corner that meets another curve says why it stays square", async ({ page }) => {
    await pane(page, "Parts");
    await openView(page, "Side");
    // Escape cancels the drag.
    await dragDot(page, "Front top", 20, 20, "escape");
    await expect.poll(() => value(page, "Front top")).toBe(0);
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);

    await dragDot(page, "Front top", 20, 20);
    await expect.poll(() => value(page, "Front top")).toBeGreaterThan(19);
    await expect(corners(page).getByRole("textbox", { name: "Front top", exact: true })).toHaveValue(String(await value(page, "Front top")));
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(1);
    await expect(elevation(page).locator('[data-source="c1/cornerTopFront"]')).toHaveCount(1);

    // Seen from above, the front corners would meet that curve: no dot, no radius, and the reason.
    await switchView(page, "Top");
    await expect(dot(page, "Front left")).toHaveCount(0);
    await expect(editor(page).getByRole("img", { name: "Front left corner radius: Meets a curve of another view" })).toBeVisible();
    await expect(corners(page).getByRole("textbox", { name: "Front left", exact: true })).toHaveAttribute("placeholder", "Meets a curve of another view");
    await dragDot(page, "Back left", 16, 16);
    await expect.poll(() => value(page, "Back left")).toBeGreaterThan(19);

    // One undo step per drag.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => value(page, "Back left")).toBe(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(dot(page, "Front left")).toBeVisible();
    await expect(rows(page, /^P\d+ Corner block/)).toHaveCount(0);

    // Linked: all four, from the drawing too.
    await corners(page).getByRole("checkbox", { name: "Same radius for all corners" }).check();
    await dragDot(page, "Front left", 14, -14);
    await expect.poll(() => value(page, "Front left")).toBeGreaterThan(19);
    for (const k of ["Front right", "Back left", "Back right"]) expect(await value(page, k)).toBe(await value(page, "Front left"));
  });
});
