import { expect, SAMPLE, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const item = (page: Page, name: string | RegExp) => page.getByRole("menuitem", { name });

/** Whether the browser's own menu would have shown, at the next right click. */
const nativeMenus = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { natives: number };
  w.natives = 0;
  // After the app's own listener, which is on the window too.
  window.addEventListener("contextmenu", (e) => { if (!e.defaultPrevented) w.natives++; });
});

test.describe("Text fields", () => {
  test("cut, paste, copy and select all; undo takes back a paste", async ({ app, page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await app.launch();
    await page.getByRole("button", { name: "New project" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    const name = dialog.getByRole("textbox", { name: "Name" });
    const customer = dialog.getByRole("textbox", { name: "Customer" });
    await name.fill("Kitchen Dupont");
    await name.click({ button: "right" });
    await expect(item(page, /^Cut/)).toHaveAttribute("aria-disabled", "true");
    await item(page, /^Select all/).click();
    await name.click({ button: "right" });
    await item(page, /^Cut/).click();
    await expect(name).toHaveValue("");
    await customer.click({ button: "right" });
    await item(page, /^Paste/).click();
    await expect(customer).toHaveValue("Kitchen Dupont");
    // The dialog stays open, and the field takes the keyboard again.
    await expect(customer).toBeFocused();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(customer).toHaveValue("");
  });

  test("a search field in the overlay pastes too", async ({ app, page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await app.launch();
    await page.evaluate(() => navigator.clipboard.writeText("nothing like it"));
    const search = (await app.overlayTab("Textures")).getByRole("searchbox");
    await search.click({ button: "right" });
    await item(page, /^Paste/).click();
    await expect(search).toHaveValue("nothing like it");
    await expect(app.panels).toBeVisible();
  });
});

test("the browser's own menu never shows, on any step", async ({ app, page }) => {
  await app.openSample();
  await nativeMenus(page);
  for (const step of ["Drawing", "Design", "Scene", "Render", "Build"] as const) {
    await app.step(step);
    await page.mouse.click(700, 450, { button: "right" });
    await page.keyboard.press("Escape");
    await page.getByRole("heading", { level: 1, name: SAMPLE }).click({ button: "right" });
    await page.keyboard.press("Escape");
  }
  expect(await page.evaluate(() => (window as unknown as { natives: number }).natives)).toBe(0);
});

const view2d = (page: Page) => page.getByRole("region", { name: "2D" });
const view3d = (page: Page, cabinets: number) => page.getByRole("img", { name: new RegExp(`^3D view of ${cabinets} cabinet`) });
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });

/** Opens submenus by name, then clicks the last one. */
async function choose(page: Page, ...names: Array<string | RegExp>) {
  for (const name of names.slice(0, -1)) {
    const line = item(page, name);
    await line.hover();
    await line.press("ArrowRight");
  }
  await item(page, names[names.length - 1]!).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** One empty cabinet with one niche, in place of the sample's. */
async function emptyCabinet(app: App) {
  const { page } = app;
  await app.openSample();
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [{ id: "c1", name: "Base", width: 900, height: 870, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }] }];
      delete design.meubles[0].trims;
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(view3d(page, 1)).toBeVisible();
}
const niche = (page: Page) => view2d(page).locator("[data-opening]");
const cabinet = (page: Page, id: string) => view2d(page).locator(`[data-cabinet="${id}"]`);
const right = { button: "right" } as const;

/** The menu of a cabinet, through the one of what is in its middle. */
async function cabinetMenu(page: Page, id: string, ...names: Array<string | RegExp>) {
  // A lone cabinet is drawn in its editor, which has its niches; a unit of several has an area for each.
  const box = (await cabinet(page, id).or(niche(page)).first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, right);
  await item(page, /^Cabinet /).press("ArrowRight");
  if (names.length > 0) await choose(page, ...names);
}

test.describe("Design", () => {
  test.beforeEach(async ({ app }) => emptyCabinet(app));

  test("adds a cabinet on the left, on the right and above; kept after a reload", async ({ app, page }) => {
    await cabinetMenu(page, "c1", "Add a cabinet", "Above", "With doors");
    await expect(view3d(page, 2)).toBeVisible();
    await cabinetMenu(page, "c1");
    await item(page, "Add a cabinet").press("ArrowRight");
    // Something hangs there now.
    await expect(item(page, /^Above/)).toContainText("There is something there already");
    await expect(item(page, /^Above/)).toHaveAttribute("aria-disabled", "true");
    await choose(page, "To the right", "Empty cabinet");
    await expect(view3d(page, 3)).toBeVisible();
    await cabinetMenu(page, "c1", "Add a cabinet", "To the left", "Bookcase");
    await expect(view3d(page, 4)).toBeVisible();
    await app.save();
    await page.reload();
    await expect(view3d(page, 4)).toBeVisible();
    await page.getByRole("main").getByRole("img", { name: /^Front view/ }).waitFor();
    // The one on the left pushed the cabinet and its wall unit along.
    const left = async (id: string) => (await cabinet(page, id).boundingBox())!.x;
    expect(await left("c4")).toBeLessThan(await left("c1"));
    expect(Math.abs(await left("c2") - await left("c1"))).toBeLessThan(1);
    expect(await left("c3")).toBeGreaterThan(await left("c1"));
  });

  test("fills, divides, copies and pastes a niche; undo", async ({ page }) => {
    await niche(page).first().click(right);
    await choose(page, /^Divide across/);
    await expect(niche(page)).toHaveCount(2);
    await niche(page).first().click(right);
    await choose(page, "Add drawers", "3 drawers");
    await expect(editor(page).getByRole("heading", { name: "Drawers" })).toBeVisible();
    const drawers = view2d(page).locator('[data-source*="drawer"]');
    const n = await drawers.count();
    expect(n).toBeGreaterThan(0);
    await drawers.first().click(right);
    await expect(page.getByRole("menu", { name: "Drawers" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    // The content of the niche, with the keys: the selection is the drawers in it.
    await page.keyboard.press("ControlOrMeta+c");
    await expect(page.getByText("Copied: Niche")).toBeVisible();
    await niche(page).last().click(right);
    await choose(page, "Paste the content");
    await expect(drawers).toHaveCount(2 * n);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(drawers).toHaveCount(n);
  });

  test("copies and pastes a cabinet with the keys, moves it and deletes it", async ({ page }) => {
    await cabinetMenu(page, "c1", "Copy the cabinet");
    await page.keyboard.press("ControlOrMeta+v");
    await expect(view3d(page, 2)).toBeVisible();
    await cabinetMenu(page, "c2", "Move to the left");
    const left = async (id: string) => (await cabinet(page, id).boundingBox())!.x;
    await expect.poll(async () => await left("c2") < await left("c1")).toBe(true);
    await cabinetMenu(page, "c2", "Delete the cabinet");
    await expect(view3d(page, 1)).toBeVisible();
  });

  test("offers the selection's menu on Shift+F10, and the whole view's on empty space", async ({ page }) => {
    await page.keyboard.press("Shift+F10");
    await expect(page.getByRole("menu", { name: /Base/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    const box = (await view3d(page, 1).boundingBox())!;
    await page.mouse.click(box.x + 12, box.y + box.height - 12, right);
    await expect(page.getByRole("menu", { name: "Unit" })).toBeVisible();
    await choose(page, "View", /^Top view/);
    await expect(page.getByRole("button", { name: "Top", exact: true })).toBeVisible();
  });

  test("deletes a piece from the 3D view, and undo; a right drag opens nothing", async ({ page }) => {
    const view = view3d(page, 1);
    await page.keyboard.press("Alt+2");
    await page.waitForTimeout(800);
    const box = (await view.boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down(right);
    await page.mouse.move(at.x + 60, at.y + 20, { steps: 6 });
    await page.mouse.up(right);
    await page.waitForTimeout(300);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.keyboard.press(".");
    await page.waitForTimeout(600);
    await page.mouse.click(at.x, at.y, right);
    await expect(page.getByRole("menu", { name: "Side" })).toBeVisible();
    await choose(page, /^Delete/);
    await expect(editor(page).getByRole("group", { name: "Removed boards" })).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(editor(page).getByRole("group", { name: "Removed boards" })).toHaveCount(0);
    await page.mouse.click(at.x, at.y, right);
    await choose(page, "Show in the parts list");
    await expect(page.getByRole("row", { name: /Side/ })).toBeFocused();
  });

  test("the back seen in 3D stands for the niche: a door is added, its type changed", async ({ page }) => {
    await page.keyboard.press("Alt+1");
    await page.waitForTimeout(800);
    const box = (await view3d(page, 1).boundingBox())!;
    const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.mouse.click(...at, right);
    await expect(page.getByRole("menu", { name: "Niche" })).toBeVisible();
    await choose(page, "Add a door", /^Pair/);
    await page.getByRole("tab", { name: "Fronts" }).click();
    await page.waitForTimeout(800);
    await page.mouse.click(at[0] - 40, at[1], right);
    await expect(page.getByRole("menu", { name: "Pair" })).toBeVisible();
    await item(page, "Type").press("ArrowRight");
    await expect(page.getByRole("menuitemcheckbox", { name: "Pair" })).toBeChecked();
    await page.getByRole("menuitemcheckbox", { name: "Lift-up" }).click();
    await expect(editor(page).getByRole("heading", { name: "Lift-up" })).toBeVisible();
    await page.mouse.click(at[0] - 40, at[1], right);
    await choose(page, "Handle…");
    await expect(page.getByRole("dialog", { name: "Handles" })).toBeVisible();
  });
});
