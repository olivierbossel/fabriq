import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;
type Locator = import("@playwright/test").Locator;
const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });

/** Clicks a free spot of a niche of the 2D elevation (one not covered by a shelf or a front). */
async function clickNiche(page: Page) {
  const at = await page.evaluate(() => {
    for (const r of document.querySelectorAll<SVGRectElement>("[data-opening]")) {
      const b = r.getBoundingClientRect();
      for (const fy of [0.5, 0.3, 0.7, 0.15, 0.85]) {
        const x = b.left + b.width / 2, y = b.top + b.height * fy;
        if (document.elementFromPoint(x, y) === r) return { x, y };
      }
    }
    return null;
  });
  expect(at, "a free spot in a niche").not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
}

/** Pictures of the 3D view: now, and once it has stopped changing. */
const pictures = (view: Locator) => {
  const shot = async () => (await view.screenshot()).toString("base64");
  const settled = async () => {
    let last = await shot();
    await expect.poll(async () => { const now = await shot(); const same = now === last; last = now; return same; }, { intervals: [300] }).toBe(true);
    return last;
  };
  return { shot, settled };
};

test.describe("Design step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("the triangle of a door points at its handle", async ({ page }) => {
    await page.getByRole("tab", { name: "Fronts", exact: true }).click();
    await expect(elevation(page).locator('[data-source*="/door"] polyline').first()).toBeVisible();
    const doors = await elevation(page).locator('[data-source*="/door"]').evaluateAll((all) => all.map((g) => {
      const x = g.querySelector("polyline")!.getAttribute("points")!.split(" ").map((p) => Number(p.split(",")[0]));
      return { base: x[0]!, point: x[1]!, handle: Number(g.querySelector("line")!.getAttribute("x1")) };
    }));
    expect(doors).toHaveLength(4);
    for (const d of doors) expect(Math.abs(d.handle - d.point)).toBeLessThan(Math.abs(d.handle - d.base));
  });

  test("changes the cabinet width, applied to all columns, then undoes and redoes it", async ({ page }) => {
    const editor = page.getByRole("complementary", { name: "Editor" });
    await editor.getByRole("button", { name: /^Dimensions / }).click();
    const width = editor.getByRole("textbox", { name: "Width" });
    await width.fill("2700");
    await width.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Width change" });
    await dialog.getByText("All columns").click();
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(elevation(page)).toHaveAccessibleName(/2700 by 2000 millimetres/);

    await width.blur();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(elevation(page)).toHaveAccessibleName(/2400 by 2000 millimetres/);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(elevation(page)).toHaveAccessibleName(/2700 by 2000 millimetres/);
  });

  test("an edit is saved and still there after a reload", async ({ app, page }) => {
    const editor = page.getByRole("complementary", { name: "Editor" });
    await editor.getByRole("button", { name: /^Dimensions / }).click();
    const height = editor.getByRole("textbox", { name: "Height" });
    await height.fill("2100");
    await height.press("Enter");
    await expect(elevation(page)).toHaveAccessibleName(/2400 by 2100 millimetres/);

    await page.waitForTimeout(1200); // autosave runs about 700 ms after a valid change
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Living-room wall unit" })).toBeVisible();
    await expect(elevation(page)).toHaveAccessibleName(/2400 by 2100 millimetres/);
    void app;
  });

  test("adds a cabinet from a template", async ({ page }) => {
    await page.getByRole("button", { name: "Add cabinet" }).click();
    const dialog = page.getByRole("dialog", { name: "Add cabinet" });
    await expect(dialog).toBeVisible();
    await dialog.locator("[data-template]").filter({ hasText: "Bookcase" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
  });

  test("a plinth pointed at in 2D lights up in 3D, also when reached from a cabinet", async ({ page }) => {
    test.slow(); // the 3D view is compared picture by picture
    await page.getByRole("button", { name: "Add cabinet" }).click();
    await page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    const front = page.getByRole("img", { name: /^Front view of the whole furniture/ });
    const view = page.getByRole("img", { name: /^3D view/ });
    await expect(front).toBeVisible();
    await expect(view).toBeVisible();
    const plinth = front.locator('[data-source^="@unit/plinth"]').first();
    const box = (await plinth.boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const { shot, settled } = pictures(view);
    await page.mouse.move(at.x, box.y + box.height + 60); // under the furniture
    const rest = await settled();

    await page.mouse.move(at.x, at.y);
    await expect.poll(shot).not.toBe(rest);
    const lit = await settled();

    await page.mouse.move(at.x, box.y + box.height + 60);
    await expect.poll(shot).toBe(rest);

    await page.mouse.move(at.x, box.y - 60); // the cabinet, its door
    await expect.poll(shot).not.toBe(rest);
    await page.mouse.move(at.x, at.y);
    await expect.poll(shot).toBe(lit);
  });

  test("a cabinet pointed at in the cabinet list lights up in 2D and in 3D, by key too", async ({ page }) => {
    test.slow(); // the 3D view is compared picture by picture
    await page.getByRole("button", { name: "Add cabinet" }).click();
    await page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    const front = page.locator('[role="img"][aria-label^="Front view of the whole furniture"]');
    const pointed = front.locator("[data-pointed]");
    const { shot, settled } = pictures(page.locator('[role="img"][aria-label^="3D view"]'));
    const list = page.getByRole("region", { name: "2D" }).getByRole("combobox", { name: "Cabinet" });
    const line = (k: number) => page.getByRole("option", { name: new RegExp(`^${k} · `) });
    await expect(front).toBeVisible();

    await list.click();
    await page.getByRole("option", { name: "Whole unit" }).hover();
    await expect(pointed).toHaveCount(0);
    const rest = await settled();

    await line(1).hover();
    await expect(pointed).toHaveCount(1);
    const first = await pointed.getAttribute("data-pointed");
    await expect.poll(shot).not.toBe(rest);
    const lit = await settled();

    await page.keyboard.press("ArrowDown");
    await expect(pointed).not.toHaveAttribute("data-pointed", first!);
    await expect.poll(shot).not.toBe(lit);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(pointed).toHaveCount(0);
    await expect.poll(shot).toBe(rest);
  });

  test("the 2D canvas shows interior, fronts and back", async ({ page }) => {
    const canvas = page.getByRole("region", { name: "2D" });
    for (const tab of ["Fronts", "Back", "Interior"]) {
      await canvas.getByRole("tab", { name: tab }).click();
      await expect(canvas.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
      await expect(elevation(page)).toBeVisible();
    }
    await canvas.getByRole("button", { name: "Niche sizes" }).click();
    await expect(elevation(page)).toBeVisible();
  });

  test("clicking a niche offers what can be added to it", async ({ page }) => {
    await clickNiche(page);
    await expect(page.getByRole("group", { name: "Add" })).toBeVisible();
    await expect(page.getByText("Shelves").first()).toBeVisible();
    await expect(page.getByText("Drawers").first()).toBeVisible();
  });

  test("adds a fixed shelf to a niche, and the part count grows; undo removes it", async ({ page }) => {
    const before = await page.getByRole("img", { name: /^3D view of 1 cabinet, \d+ parts/ }).getAttribute("aria-label");
    const parts = Number(/(\d+) parts/.exec(before ?? "")?.[1]);
    await clickNiche(page);
    await expect(page.getByRole("group", { name: "Add" })).toBeVisible();
    await page.getByRole("group", { name: "Add" }).getByRole("button", { name: "Fixed" }).click();
    await expect(page.getByRole("img", { name: new RegExp(`^3D view of 1 cabinet, ${parts + 1} parts`) })).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("img", { name: new RegExp(`^3D view of 1 cabinet, ${parts} parts`) })).toBeVisible();
  });

  test("opens each panel of the cabinet menu and comes back", async ({ page }) => {
    const editor = page.getByRole("complementary", { name: "Editor" });
    for (const item of [/^Top /, /^Base /, /^Options/, /^Hardware /, /^Colours/, /^Handles/]) {
      await editor.getByRole("button", { name: item }).click();
      await expect(editor.getByRole("button", { name: "Back" })).toBeVisible();
      await editor.getByRole("button", { name: "Back" }).click();
      await expect(editor.getByRole("navigation", { name: "Cabinet" })).toBeVisible();
    }
  });

  test("the 3D view tools toggle and the parts list replaces the 3D view", async ({ page }) => {
    const tools = page.getByRole("toolbar", { name: "View tools" });
    await expect(page.getByRole("img", { name: /^3D view of 1 cabinet/ })).toBeVisible();
    for (const name of ["Hide fronts", "Exploded", "Dimensions"]) {
      const button = tools.getByRole("button", { name });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    }
    await page.getByRole("button", { name: "Fit" }).click();
    await page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name: "Parts" }).click();
    await expect(page.getByRole("table").first()).toContainText("Side");
  });

  // The engine's checks are out of the interface (CHECKS_UI).
  test("shows no checks button over the 3D view", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Fit" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Checks/ })).toHaveCount(0);
  });
});
