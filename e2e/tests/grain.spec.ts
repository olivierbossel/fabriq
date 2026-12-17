import { downloadText, expect, MISS_MS, test } from "./fixtures";

type Page = import("@playwright/test").Page;
type Locator = import("@playwright/test").Locator;

const bar = (page: Page) => page.getByRole("group", { name: "Piece", exact: true });
const preview = (page: Page) => page.getByRole("radiogroup", { name: "Preview" });
/** The first parts-list line of a role, and its turn button. */
const line = (page: Page, role: string) => page.getByRole("row", { name: new RegExp(`^P\\d+ ${role}`) }).first();
const turnButton = (row: Locator) => row.getByRole("button", { name: /^Turn grain/ });
/** Length and width of a line, as shown. */
const size = async (row: Locator) => [await row.getByRole("cell").nth(2).innerText(), await row.getByRole("cell").nth(3).innerText()].map((x) => x.trim());

/** Clicks the 3D view at a fraction of its size until the bar shows a piece of `role`. */
async function pick(page: Page, role: string, points: Array<[number, number]>) {
  const canvas = page.getByRole("img", { name: /^3D view/ });
  const box = (await canvas.boundingBox())!;
  for (const [x, y] of points) {
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    const shown = await expect(bar(page)).toContainText(role, { timeout: MISS_MS }).then(() => true, () => false);
    if (shown) return;
  }
  throw new Error(`no ${role} found in the 3D view`);
}
const GRID: Array<[number, number]> = [0.5, 0.4, 0.6, 0.3, 0.7].flatMap((y) => [0.3, 0.7, 0.2, 0.8, 0.5].map((x): [number, number] => [x, y]));

test.describe("Turning the grain", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("from the parts list: length and width swap, undo, redo, and it is kept after a reload", async ({ page }) => {
    await preview(page).getByRole("radio", { name: "Parts" }).click();
    const door = line(page, "Door");
    const before = await size(door);
    await expect(turnButton(door)).toHaveAttribute("aria-pressed", "false");
    await turnButton(door).click();
    const turned = page.getByRole("row", { name: /^P\d+ Door/ }).filter({ has: page.getByRole("button", { pressed: true }) }).first();
    expect(await size(turned)).toEqual([before[1], before[0]]);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(turned).toHaveCount(0);
    expect(await size(line(page, "Door"))).toEqual(before);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(turned).toBeVisible();

    await page.waitForTimeout(1200); // autosave runs about 700 ms after a valid change
    await page.reload();
    await preview(page).getByRole("radio", { name: "Parts" }).click();
    await expect(turned).toBeVisible();
    expect(await size(turned)).toEqual([before[1], before[0]]);
  });

  test("from the 3D view: the clicked front, then every front, by button and by key", async ({ page }) => {
    await page.getByRole("tab", { name: "Fronts" }).click();
    await expect(page.getByRole("img", { name: /^3D view/ })).toBeVisible(); // loaded on demand: its keys come with it
    await page.keyboard.press("Alt+1");
    await page.waitForTimeout(800); // the camera's move
    await pick(page, "Door", GRID);
    const figures = async () => /([\d’' .,]+) × ([\d’' .,]+)/.exec(await bar(page).innerText())!.slice(1, 3).map((x) => x.trim());
    const before = await figures();
    const turn = bar(page).getByRole("button", { name: "Turn grain" });
    await turn.click();
    await expect(turn).toHaveAttribute("aria-pressed", "true");
    expect(await figures()).toEqual([before[1], before[0]]);

    await turn.blur();
    await page.keyboard.press("Shift+G");
    await expect(turn).toHaveAttribute("aria-pressed", "false");
    expect(await figures()).toEqual(before);

    await bar(page).getByRole("button", { name: "All fronts" }).click();
    await expect(turn).toHaveAttribute("aria-pressed", "true");
    await preview(page).getByRole("radio", { name: "Parts" }).click();
    const rows = page.getByRole("row", { name: /^P\d+ (Door|Drawer front(?!\/))/ });
    const pressed = rows.filter({ has: page.getByRole("button", { pressed: true }) });
    await expect(pressed).toHaveCount(await rows.count());
    await expect(line(page, "Side").getByRole("button", { pressed: true })).toHaveCount(0);

    await page.keyboard.press("Shift+Alt+G");
    await expect(pressed).toHaveCount(0);
  });

  test("a side picked in 3D says when it no longer fits the sheet; Escape lets go of it", async ({ page }) => {
    const editor = page.getByRole("complementary", { name: "Editor" });
    await editor.getByRole("button", { name: /^Dimensions / }).click();
    const height = editor.getByRole("combobox", { name: "Height" });
    await height.fill("2400");
    await height.press("Enter");
    await expect(page.getByRole("img", { name: /^Front elevation, / })).toHaveAccessibleName(/2400 by 2400 millimetres/);
    await height.blur();
    await expect(page.getByRole("img", { name: /^3D view/ })).toBeVisible(); // loaded on demand: its keys come with it
    await page.keyboard.press("Alt+2");
    await page.waitForTimeout(800);
    await pick(page, "Side", [[0.68, 0.5], [0.75, 0.4], [0.6, 0.6]]);
    await expect(bar(page).getByRole("button", { name: "All fronts" })).toHaveCount(0);
    await bar(page).getByRole("button", { name: "Turn grain" }).click();
    await expect(bar(page).getByRole("status")).toContainText(/^Too large for the sheet/);
    await page.keyboard.press("Shift+G");
    await expect(bar(page).getByRole("status")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(bar(page)).toHaveCount(0);
  });

  test("the arrow takes the theme's colour as soon as the theme changes", async ({ app, page }) => {
    const view = page.getByRole("img", { name: /^3D view/ });
    await expect(view).toBeVisible();
    await page.getByRole("tab", { name: "Fronts" }).click();
    await page.keyboard.press("Alt+1");
    await page.waitForTimeout(800);
    await pick(page, "Door", GRID);
    /** Pixels of the 3D view in the colour the theme gives a highlight. */
    const highlighted = async () => {
      const shot = (await view.screenshot()).toString("base64");
      return page.evaluate(async (png) => {
        const pixels = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
          const c = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
          draw(c);
          return c.getImageData(0, 0, w, h).data;
        };
        const probe = document.body.appendChild(document.createElement("span"));
        probe.style.color = "var(--highlight)";
        const color = getComputedStyle(probe).color;
        probe.remove();
        const want = pixels(1, 1, (c) => { c.fillStyle = color; c.fillRect(0, 0, 1, 1); });
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const all = pixels(image.width, image.height, (c) => c.drawImage(image, 0, 0));
        let n = 0;
        for (let i = 0; i < all.length; i += 4) if ([0, 1, 2].every((k) => Math.abs(all[i + k]! - want[k]!) < 6)) n++;
        return n;
      }, shot);
    };
    for (const theme of ["Dark", "Light"]) {
      const palette = await app.palette();
      await palette.getByRole("combobox").fill(theme);
      await palette.getByRole("option", { name: `Theme · ${theme}` }).click();
      await expect(palette).toBeHidden();
      await expect.poll(highlighted).toBeGreaterThan(200);
    }
  });

  test("from the Build step, and the cut list follows", async ({ app, page }) => {
    await app.step("Build");
    const door = line(page, "Door");
    await turnButton(door).click();
    const turned = page.getByRole("row", { name: /^P\d+ Door/ }).filter({ has: page.getByRole("button", { pressed: true }) }).first();
    const id = /^P\d+/.exec((await turned.innerText()).trim())![0];
    const [length, width] = (await size(turned)).map((x) => Number(x.replace(/[^\d.]/g, "")).toFixed(1));
    expect(Number(length)).toBeLessThan(Number(width));
    const csv = await downloadText(await app.exportItem("Cut list · CSV"));
    const row = csv.split("\n").find((l) => l.startsWith(`${id};Door;`))!;
    expect(row.split(";").slice(6, 8)).toEqual([length, width]);
  });
});
