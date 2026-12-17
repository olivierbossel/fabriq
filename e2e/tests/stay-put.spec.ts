import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/** One open cabinet with this content. */
async function openCabinet(page: Page, root: object) {
  await page.evaluate((inside) => {
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [{ id: "c1", width: 1000, height: 2000, depth: 500, columns: [{ id: "a", root: inside }] }];
      delete design.meubles[0].trims;
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  }, root);
  await page.reload();
  await expect(page.getByRole("img", { name: /^3D view of 1 cabinet/ })).toBeVisible();
}

/** The middle of a piece in the 2D view (a level line has no height: Playwright takes it for hidden). */
const middle = (page: Page, source: string) => page.locator(`[data-source="${source}"]`).first().evaluate((g) => {
  const r = g.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
const RAIL = "c1/a/up/rail";
const SHELF = "c1/a/lo/top";

test("a fixed shelf moved under a clothes rail leaves it there, and pushes it once it reaches it", async ({ app, page }) => {
  await app.openSample();
  await openCabinet(page, { id: "n", split: { along: "height", children: [{ id: "lo", size: 500 }, { id: "up", elements: [{ id: "rail", type: "rail", at: 1100 }] }] } });
  const pick = async () => { const b = await middle(page, SHELF); await page.mouse.click(b.x - 40, b.y); };
  await pick();
  const rail = await middle(page, RAIL);
  const shelf = await middle(page, SHELF);
  const railAt = async () => Math.round((await middle(page, RAIL)).y - rail.y);
  const shelfAt = async () => Math.round((await middle(page, SHELF)).y - shelf.y);
  const grip = page.getByRole("slider", { name: "Drag to move" });

  // Nudged, then dragged half of the way up.
  await page.getByRole("button", { name: "Move up", exact: true }).click();
  expect(Math.abs(await railAt())).toBeLessThanOrEqual(1);
  const half = (shelf.y - rail.y) / 2;
  const drag = async (to: number) => {
    const b = (await grip.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(shelf.x, shelf.y - 20, { steps: 3 });
    await page.mouse.move(shelf.x, to, { steps: 6 });
  };
  await drag(shelf.y - half);
  await expect.poll(shelfAt).toBeLessThan(-half + 12);
  expect(Math.abs(await railAt())).toBeLessThanOrEqual(1);
  // Further in the same drag: the rail goes up with it. Escape puts both back.
  await page.mouse.move(shelf.x, rail.y - 20, { steps: 4 });
  await expect.poll(railAt).toBeLessThan(-12);
  await page.screenshot({ path: test.info().outputPath("pushed.png") });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(async () => Math.abs(await railAt())).toBeLessThanOrEqual(1);

  await drag(shelf.y - half);
  await page.mouse.up();
  await expect.poll(shelfAt).toBeLessThan(-half + 12);
  expect(Math.abs(await railAt())).toBeLessThanOrEqual(1);
  const moved = await shelfAt();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(shelfAt).toBeGreaterThan(moved + 20);
  expect(Math.abs(await railAt())).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect.poll(shelfAt).toBe(moved);
  await app.save();
  await page.reload();
  await expect(page.getByRole("img", { name: /^3D view of 1 cabinet/ })).toBeVisible();
  await expect.poll(shelfAt).toBe(moved);
  expect(Math.abs(await railAt())).toBeLessThanOrEqual(1);
});

test("one of several evenly spread shelves moved or deleted leaves the others", async ({ app, page }) => {
  await app.openSample();
  await openCabinet(page, { id: "n", elements: ["s1", "s2", "s3"].map((id) => ({ id, type: "shelf" })) });
  const at = async () => Promise.all(["s1", "s3"].map(async (s) => Math.round((await middle(page, `c1/a/n/${s}`)).y)));
  const b = await middle(page, "c1/a/n/s2");
  await page.mouse.click(b.x - 40, b.y);
  const before = await at();
  await page.getByRole("button", { name: "Move up", exact: true }).click();
  await expect.poll(async () => (await middle(page, "c1/a/n/s2")).y).toBeLessThan(b.y - 2);
  expect(await at()).toEqual(before);
  await page.keyboard.press("Delete");
  await expect(page.locator('[data-source="c1/a/n/s2"]')).toHaveCount(0);
  expect(await at()).toEqual(before);
});
