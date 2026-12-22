import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const region = (page: Page) => page.getByRole("region", { name: "2D" });
const drawn = (page: Page, id: string) => region(page).locator(`[data-source="@unit/${id}"]`).first();
const grip = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const guide = (page: Page, kind?: "align" | "same" | "spacing") => region(page).locator(kind ? `[data-guide="${kind}"]` : "[data-guide]");
const live = (page: Page) => region(page).locator("[data-live]");
/** The live size while a grip is held, in mm (0 when none is shown). */
const liveMm = async (page: Page) => Number(((await live(page).allTextContents())[0] ?? "0").replace(/[^\d.]/g, ""));
const field = (page: Page, name: string) => editor(page).getByRole("textbox", { name, exact: true });

/**
 * A kitchen: base units on plinths (the first two on one plinth front, the third on its own), a filler and a worktop,
 * two wall units over them with a fascia on the first.
 */
async function kitchen(app: App, trims?: object[]) {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  await page.evaluate((own) => {
    const box = (id: string, name: string, width: number, height: number, more: object = {}) =>
      ({ id, name, width, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [
        box("b1", "Base 1", 600, 870), box("b2", "Base 2", 600, 870), box("b3", "Base 3", 600, 870, { base: { kind: "plinth", split: true } }),
        box("w1", "Wall 1", 600, 700, { depth: 350, placement: { x: 0, y: 0, z: 1400 } }),
        box("w2", "Wall 2", 500, 700, { depth: 350, placement: { x: 800, y: 0, z: 1400 } }),
      ];
      design.meubles[0].trims = own ?? [
        { id: "f1", kind: "fascia", from: "w1", height: 100 },
        { id: "fl", kind: "filler", cabinet: "w2", side: "right", width: 50 },
        { id: "wt", kind: "worktop", cabinets: ["b1", "b2", "b3"], thickness: 40 },
      ];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  }, trims ?? null);
  await page.reload();
  await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
}

async function pickCabinet(page: Page, line: RegExp) {
  const box = editor(page).getByRole("combobox", { name: "Cabinet", exact: true });
  await box.click();
  await page.getByRole("option", { name: line }).click();
}

/** Shows the cabinet alone with "]", which goes from the whole unit through each cabinet in turn. */
async function showAlone(page: Page, line: RegExp) {
  const box = editor(page).getByRole("combobox", { name: "Cabinet", exact: true });
  const whole = page.getByRole("img", { name: /^Front view of the whole furniture/ });
  const shown = async () => `${await whole.count()} ${await box.textContent()}`;
  await expect(page.getByRole("listbox")).toHaveCount(0);
  for (let i = 0; i < 8; i++) {
    const was = await shown();
    if (was.startsWith("0 ") && line.test(was)) return;
    // The list keeps its keys while it has the focus: leave it first.
    await expect(async () => {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press("]");
      expect(await shown()).not.toBe(was);
    }).toPass({ timeout: 15_000 });
  }
  throw new Error(`${line} is never shown alone`);
}

/** Presses on a grip and moves the pointer by (dx, dy) px in steps, without letting go. */
async function hold(page: Page, name: string) {
  const b = (await grip(page, name).boundingBox())!;
  const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  return {
    to: (dx: number, dy = 0) => page.mouse.move(at.x + dx, at.y + dy, { steps: 4 }),
    /** Moves step by step until `until` holds, up to `max` px. */
    sweep: async (dx: number, dy: number, until: () => Promise<boolean>, max = 120) => {
      for (let k = 1; k <= max; k++) {
        await page.mouse.move(at.x + dx * k, at.y + dy * k);
        if (await until()) return;
      }
      throw new Error("never met");
    },
  };
}

test.describe("Resizing in the whole unit", () => {
  test.beforeEach(async ({ app }) => kitchen(app));

  test("a base unit widened by its grip: live size, the next ones move along; undo, redo, kept after a reload", async ({ app, page }) => {
    const width = grip(page, "Width of 1 · Base 1");
    await expect(width).toHaveAttribute("aria-valuenow", "600");
    const h = await hold(page, "Width of 1 · Base 1");
    await h.to(60);
    await expect(live(page)).toHaveText(/^\d+ mm$/);
    const shown = Number((await live(page).textContent())!.replace(/\D/g, ""));
    expect(shown).toBeGreaterThan(600);
    await page.mouse.up();
    await expect(live(page)).toHaveCount(0);
    await expect(width).toHaveAttribute("aria-valuenow", String(shown));
    // The whole unit is that much wider: the next base units kept their 600 and moved along.
    await expect(page.getByRole("img", { name: new RegExp(`^Front view of the whole furniture, ${shown + 1200} by`) })).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(width).toHaveAttribute("aria-valuenow", "600");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(width).toHaveAttribute("aria-valuenow", String(shown));
    await app.save();
    await page.reload();
    await expect(grip(page, "Width of 1 · Base 1")).toHaveAttribute("aria-valuenow", String(shown));
  });

  test("a wall unit's side lines up with a base unit's side below, with guides; not with Alt", async ({ page }) => {
    await pickCabinet(page, /^5 · /);
    const name = "Left side of 5 · Wall 2";
    await expect(grip(page, name)).toHaveAttribute("aria-valuenow", "500");
    // Out to the left: Base 2's right side (1200 wide from 1300) and Base 2's width (600, same size) come first.
    let h = await hold(page, name);
    await page.keyboard.down("Alt");
    await h.sweep(-1, 0, async () => (await liveMm(page)) >= 600);
    await expect(guide(page)).toHaveCount(0);
    await page.keyboard.up("Alt");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(grip(page, name)).toHaveAttribute("aria-valuenow", "500");

    h = await hold(page, name);
    await h.sweep(-1, 0, async () => (await guide(page, "align").count()) > 0);
    await expect(live(page)).toHaveText("700 mm");
    await page.mouse.up();
    await expect(grip(page, name)).toHaveAttribute("aria-valuenow", "700");
  });

  test("Escape during a drag puts the cabinet back", async ({ page }) => {
    const h = await hold(page, "Height of 1 · Base 1");
    await h.to(0, -40);
    await expect(live(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(live(page)).toHaveCount(0);
    await expect(grip(page, "Height of 1 · Base 1")).toHaveAttribute("aria-valuenow", "870");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  test("a plinth front's end goes from one cabinet side to the next: as wide as the plinth beside it, in the parts list", async ({ page }) => {
    const parts = page.getByRole("radiogroup", { name: "Preview" });
    const plinths = page.getByRole("row", { name: /^P\d+ Plinth/ });
    await parts.getByRole("radio", { name: "Parts" }).click();
    await expect(plinths.filter({ hasText: "1200.0" })).not.toHaveCount(0);
    await drawn(page, "plinth-b1").click();
    await expect(editor(page).getByRole("heading", { name: "Plinth front" })).toBeVisible();
    const end = "End of Plinth front";
    await expect(grip(page, end)).toHaveAttribute("aria-valuenow", "1200");
    const h = await hold(page, end);
    await h.sweep(-2, 0, async () => (await liveMm(page)) === 600);
    await expect(guide(page, "same")).toHaveCount(1);
    await expect(guide(page, "align")).toHaveCount(1);
    await page.mouse.up();
    await expect(grip(page, end)).toHaveAttribute("aria-valuenow", "600");
    // No plinth board runs under two cabinets any more.
    await expect(plinths.filter({ hasText: "1200.0" })).toHaveCount(0);
    await expect(plinths.filter({ hasText: "600.0" })).not.toHaveCount(0);
  });

  test("the plinth's height, the fascia's height, a filler's width and a worktop's overhang by their grips, by key too", async ({ page }) => {
    await drawn(page, "plinth-b1").click();
    const plinth = grip(page, "Height of Plinth front");
    const h = await hold(page, "Height of Plinth front");
    await h.to(0, -12);
    await page.mouse.up();
    const height = await plinth.getAttribute("aria-valuenow");
    expect(Number(height)).toBeGreaterThan(80);
    await expect(field(page, "Height")).toHaveValue(height!);

    await drawn(page, "f1").click();
    await expect(editor(page).getByRole("heading", { name: "Fascia" })).toBeVisible();
    await grip(page, "Height of Fascia").focus();
    for (let k = 0; k < 5; k++) await page.keyboard.press("ArrowUp");
    await expect(field(page, "Height")).toHaveValue("105");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(field(page, "Height")).toHaveValue("95");

    await drawn(page, "fl").click();
    await expect(editor(page).getByRole("heading", { name: "Filler" })).toBeVisible();
    await grip(page, "Width of Filler").focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(field(page, "Width")).toHaveValue("60");

    await drawn(page, "wt").click();
    await expect(editor(page).getByRole("heading", { name: "Worktop" })).toBeVisible();
    await grip(page, "Left overhang of Worktop").focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(field(page, "Left")).toHaveValue("11");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(field(page, "Left")).toHaveValue("10");
  });
});

test("a base unit's filler lines up with the wider filler of the wall unit over it: guides by drag and by key", async ({ app, page }) => {
  await kitchen(app, [
    { id: "fb", kind: "filler", cabinet: "b1", side: "right", width: 50 },
    { id: "fw", kind: "filler", cabinet: "w1", side: "right", width: 60 },
  ]);
  await drawn(page, "fb").click();
  await expect(editor(page).getByRole("heading", { name: "Filler" })).toBeVisible();
  const name = "Width of Filler";
  const h = await hold(page, name);
  await h.sweep(1, 0, async () => (await guide(page, "same").count()) > 0, 60);
  await expect(live(page)).toHaveText("60 mm");
  await expect(guide(page, "align")).toHaveCount(1);
  await page.mouse.up();
  await expect(field(page, "Width")).toHaveValue("60");

  // By key: away from it, no guide; back onto it, the guides for a moment.
  await grip(page, name).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(field(page, "Width")).toHaveValue("59");
  await expect(guide(page)).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(field(page, "Width")).toHaveValue("60");
  await expect(guide(page, "same")).toHaveCount(1);
  // 1.2 s; on a machine that draws the 3D view without a graphics card, its timer can come much later.
  await expect(guide(page)).toHaveCount(0, { timeout: 15_000 });
});


test.describe("Resizing a cabinet shown alone", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
  });

  test("its width by dragging, live, kept in one undo step; Escape puts its height back", async ({ page }) => {
    const width = grip(page, "Width of 1 · Wall unit");
    await expect(width).toHaveAttribute("aria-valuenow", "2400");
    await expect(page.getByRole("slider", { name: /^(Start|End|Bottom|Left overhang|Right overhang) of/ })).toHaveCount(0);
    const h = await hold(page, "Width of 1 · Wall unit");
    await h.to(60);
    await expect(live(page)).toHaveText(/^\d+ mm · in proportion$/);
    const shown = await liveMm(page);
    expect(shown).toBeGreaterThan(2400);
    await page.mouse.up();
    await expect(width).toHaveAttribute("aria-valuenow", String(shown));
    await expect(page.getByRole("img", { name: new RegExp(`^Front elevation.*${shown}`) }).or(page.getByRole("img", { name: new RegExp(`${shown}`) })).first()).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(width).toHaveAttribute("aria-valuenow", "2400");

    const tall = await hold(page, "Height of 1 · Wall unit");
    await tall.to(0, -50);
    await expect(live(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(grip(page, "Height of 1 · Wall unit")).toHaveAttribute("aria-valuenow", "2000");
  });

  test("the same width as a cabinet the view does not draw is named beside the live size", async ({ page }) => {
    await page.keyboard.press("ControlOrMeta+d");
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
    await page.keyboard.press("]");
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toHaveCount(0);
    const width = page.getByRole("slider", { name: /^Width of \d · Wall unit$/ });
    await width.focus();
    await page.keyboard.press("ArrowRight");
    await expect(width).toHaveAttribute("aria-valuenow", "2401");
    await page.keyboard.press("ArrowLeft");
    await expect(width).toHaveAttribute("aria-valuenow", "2400");
    await expect(live(page)).toContainText(/= \d · Wall unit/);
  });
});

test("a cabinet shown alone fits its fascia too: nothing of it is under the toolbar", async ({ app, page }) => {
  await kitchen(app);
  // From the whole view, "]" shows the cabinet picked alone.
  await showAlone(page, /Wall 1/);
  // A short window: the height of the cabinet and its fascia sets the scale.
  await page.setViewportSize({ width: 1600, height: 650 });
  await expect.poll(async () => (await region(page).boundingBox())!.height).toBeLessThan(600);
  const fascia = (await drawn(page, "f1").boundingBox())!;
  const bar = (await editor(page).getByRole("combobox", { name: "Cabinet", exact: true }).boundingBox())!;
  expect(fascia.y).toBeGreaterThan(bar.y + bar.height);
  const area = (await region(page).boundingBox())!;
  expect(fascia.y).toBeGreaterThan(area.y);
});

test("a fascia over cases set apart: its end goes back to a case before the gap, and out again", async ({ app, page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  await page.evaluate(() => {
    const box = (id: string, width: number, more: object = {}) => ({ id, name: id, width, height: 2400, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [box("a", 1200), box("b", 1200, { placement: { x: 1500, y: 0 } }), box("c", 600), box("d", 600, { placement: { x: 3600, y: 0 } })];
      design.meubles[0].trims = [{ id: "f", kind: "fascia", from: "a", to: "d", height: 150 }];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
  await drawn(page, "f").click();
  await expect(editor(page).getByRole("heading", { name: "Fascia" })).toBeVisible();
  const before = (await drawn(page, "f").boundingBox())!.width;
  const end = page.getByRole("slider", { name: /^End of Fascia/ });
  await end.focus();
  // Back over the gap to c, then to b.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await drawn(page, "f").boundingBox())!.width).toBeLessThan(before * 0.75);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => Math.round((await drawn(page, "f").boundingBox())!.width)).toBe(Math.round(before));
});

test("a wall unit shown alone: its bottom dragged down, it gets taller and lower, its top stays where it is; undo", async ({ app, page }) => {
  await kitchen(app);
  await showAlone(page, /Wall 1/);
  const height = page.getByRole("slider", { name: /^Height of \d · Wall 1$/ });
  const bottom = page.getByRole("slider", { name: /^Bottom of \d · Wall 1$/ });
  // Both give the cabinet's height.
  await expect(height).toHaveAttribute("aria-valuenow", "700");
  await expect(bottom).toHaveAttribute("aria-valuenow", "700");
  const topBoard = region(page).locator('[data-source^="w1/top"]').first();
  const top = (await topBoard.boundingBox())!.y;
  const b = (await bottom.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 40, { steps: 5 });
  // While held, the top does not move and the bottom follows the pointer.
  expect(Math.abs((await topBoard.boundingBox())!.y - top)).toBeLessThan(2);
  expect((await region(page).locator('[data-source^="w1/bottom"]').first().boundingBox())!.y).toBeGreaterThan(b.y + 30);
  expect((await bottom.boundingBox())!.y).toBeGreaterThan(b.y + 30);
  await page.mouse.up();
  await expect.poll(async () => Number(await height.getAttribute("aria-valuenow"))).toBeGreaterThan(700);
  await expect(bottom).toHaveAttribute("aria-valuenow", (await height.getAttribute("aria-valuenow"))!);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(height).toHaveAttribute("aria-valuenow", "700");
});
