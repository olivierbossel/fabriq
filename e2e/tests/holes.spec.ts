import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/** One open cabinet, two niches one above the other, a round hole in the lower one. */
async function openCabinet(page: Page) {
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [{
        id: "c1", width: 1000, height: 1200, depth: 500, columns: [{ id: "a", root: { id: "n", split: { along: "height", children: [
          { id: "lo", size: 550, elements: [{ id: "h", type: "cutout", panel: "back", shape: "round", width: 80, u: 300, v: 200 }] }, { id: "up" },
        ] } } }],
      }];
      delete design.meubles[0].trims;
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByRole("img", { name: /^3D view of 1 cabinet/ })).toBeVisible();
}

const hole = (page: Page, niche = "lo") => page.getByRole("img", { name: /^Front elevation, / }).locator(`[data-source^="c1/a/${niche}/"]`).filter({ has: page.locator("circle") });
const middle = async (page: Page, niche = "lo") => {
  const b = (await hole(page, niche).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Presses the hole and moves it by these pixels; the button stays down. */
async function pull(page: Page, dx: number, dy: number) {
  const at = await middle(page);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + dx / 2, at.y + dy / 2, { steps: 4 });
  await page.mouse.move(at.x + dx, at.y + dy, { steps: 4 });
  return { x: at.x + dx, y: at.y + dy };
}

test.describe("Holes in the back", () => {
  test.beforeEach(async ({ app, page }) => {
    await app.openSample();
    await openCabinet(page);
  });

  const left = (page: Page) => page.getByRole("complementary", { name: "Editor" }).getByRole("textbox", { name: "From left" });
  const bottom = (page: Page) => page.getByRole("complementary", { name: "Editor" }).getByRole("textbox", { name: "From bottom" });

  test("a hole is dragged both ways at once, undone in one step, and kept after a reload", async ({ page }) => {
    const from = await middle(page);
    const to = await pull(page, 60, -30);
    await expect(page.getByText(/^← \d/)).toBeVisible();
    await page.mouse.up();
    await expect(page.getByText(/^← \d/)).toHaveCount(0);
    const now = await middle(page);
    expect(Math.abs(now.x - to.x)).toBeLessThan(9);
    expect(Math.abs(now.y - to.y)).toBeLessThan(9);
    await expect(left(page)).not.toHaveValue("300");
    const kept = [await left(page).inputValue(), await bottom(page).inputValue()];

    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(async () => Math.round((await middle(page)).x - from.x)).toBe(0);
    await page.getByRole("button", { name: "Redo" }).click();
    await page.waitForTimeout(1200); // it is kept about 700 ms after a valid change
    await page.reload();
    await hole(page).click();
    await expect(left(page)).toHaveValue(kept[0]!);
    await expect(bottom(page)).toHaveValue(kept[1]!);
  });

  test("it goes into the niche above, and Escape during the drag puts it back", async ({ page }) => {
    const from = await middle(page);
    const niche = await page.locator('[data-opening="c1/a/up"]').boundingBox();
    const up = niche!.y + niche!.height / 2 - from.y;
    await pull(page, 20, up);
    await expect(hole(page, "up")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(hole(page, "up")).toHaveCount(0);
    await page.mouse.up();
    expect(Math.round((await middle(page)).x - from.x)).toBe(0);

    await pull(page, 20, up);
    await page.mouse.up();
    await expect(hole(page, "up")).toHaveCount(1);
    await expect(hole(page)).toHaveCount(0);
    await expect(left(page)).toBeVisible(); // still selected
  });

  test("a click selects it on the Interior tab; the keys and the arrows around it move it", async ({ page }) => {
    await hole(page).click();
    await expect(left(page)).toHaveValue("300");
    await page.keyboard.press("Alt+ArrowRight");
    await expect(left(page)).toHaveValue("301");
    await page.keyboard.press("Alt+Shift+ArrowUp");
    await expect(bottom(page)).toHaveValue("210");
    await page.getByRole("button", { name: "Move left" }).click();
    await expect(left(page)).toHaveValue("300");
    await page.getByRole("button", { name: "Move down" }).click({ modifiers: ["Shift"] });
    await expect(bottom(page)).toHaveValue("200");
    await page.screenshot({ path: test.info().outputPath("hole-selected.png") });
  });
});
