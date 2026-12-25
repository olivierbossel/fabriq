import { expect, MISS_MS, SAMPLE, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;
type Locator = import("@playwright/test").Locator;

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
    // Exact: once "View" is open, "Front view" and the others are there too.
    const line = page.getByRole("menuitem", { name, exact: true });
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

/** Right-clicks in a 3D view until its menu has this: the view can be drawn again well after the change. */
async function rightClickFor(page: Page, x: number, y: number, shown: Locator) {
  await expect(async () => {
    if (await page.getByRole("menu").count() > 0) await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.mouse.click(x, y, right);
    await expect(shown).toBeVisible({ timeout: MISS_MS });
  }).toPass({ timeout: 60_000 });
}
const menuIn3d = (page: Page, x: number, y: number, name: string) => rightClickFor(page, x, y, page.getByRole("menu", { name, exact: true }));

test.describe("Design", () => {
  test.beforeEach(async ({ app }) => emptyCabinet(app));

  test("adds a cabinet on the left, on the right, above and below; kept after a reload", async ({ app, page }) => {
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
    await cabinetMenu(page, "c1", "Add a cabinet", "Below", "With drawers");
    await expect(view3d(page, 5)).toBeVisible();
    await app.save();
    await page.reload();
    await expect(view3d(page, 5)).toBeVisible();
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
    await menuIn3d(page, ...at, "Niche");
    await choose(page, "Add a door", /^Pair/);
    await page.getByRole("tab", { name: "Fronts" }).click();
    await menuIn3d(page, at[0] - 40, at[1], "Pair");
    await item(page, "Type").press("ArrowRight");
    await expect(page.getByRole("menuitemcheckbox", { name: "Pair" })).toBeChecked();
    await page.getByRole("menuitemcheckbox", { name: "Lift-up" }).click();
    await expect(editor(page).getByRole("heading", { name: "Lift-up" })).toBeVisible();
    await menuIn3d(page, at[0] - 40, at[1], "Lift-up");
    await choose(page, "Handle…");
    await expect(page.getByRole("dialog", { name: "Handles" })).toBeVisible();
  });
});

test.describe("Scene and Render", () => {
  const settingsOf = (page: Page) => page.getByRole("complementary", { name: "Scene settings" });
  /** The 3D view once drawn at its size. */
  const roomView = async (page: Page) => {
    const canvas = page.getByRole("region", { name: "Scene" }).locator("canvas");
    await expect.poll(async () => (await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(600);
    await page.waitForTimeout(1500);
    return (await canvas.boundingBox())!;
  };
  test.beforeEach(async ({ app, page }) => {
    await app.openSample();
    await app.step("Scene");
    await expect(settingsOf(page).getByRole("tab", { name: "Room" })).toBeVisible();
  });

  test("turns and hides the unit in the 3D room, shows it again and opens it in Design", async ({ app, page }) => {
    await page.keyboard.press("d"); // without the objects, which can stand in front
    const box = await roomView(page);
    const onUnit = (shown: Locator) => rightClickFor(page, box.x + box.width / 2, box.y + box.height / 2, shown);
    await onUnit(page.getByRole("menu", { name: "Wall unit" }));
    await choose(page, "Open the fronts");
    await onUnit(item(page, "Close the fronts"));
    await choose(page, /^Hide/);
    await onUnit(page.getByRole("menu", { name: "Scene" }));
    await item(page, "Show again").press("ArrowRight");
    await page.getByRole("menu", { name: "Show again" }).getByRole("menuitem").first().click();
    // An open menu keeps the letters for itself, and it can take seconds to close without a graphics card.
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.keyboard.press("m");
    await expect(settingsOf(page).getByRole("tab", { name: "Units" })).toHaveAttribute("aria-selected", "true");
    const turn = settingsOf(page).getByRole("textbox", { name: "Turn" });
    const before = await turn.inputValue();
    await onUnit(item(page, /^Turn 90°/));
    await choose(page, /^Turn 90°/);
    await expect(turn).not.toHaveValue(before);
    await page.waitForTimeout(500);
    await onUnit(item(page, "Edit in Design"));
    await choose(page, "Edit in Design");
    await expect(page.getByRole("radiogroup", { name: "Steps" }).getByRole("radio", { name: "Design" })).toBeChecked();
  });

  test("adds an object and removes it, from the list too; saves the view; kept after a reload", async ({ app, page }) => {
    await page.keyboard.press("d");
    const box = await roomView(page);
    // The floor, in a corner of the picture.
    const onRoom = () => page.mouse.click(box.x + box.width - 12, box.y + box.height - 12, right);
    await onRoom();
    await choose(page, "Add an object", "Stool");
    const list = settingsOf(page).getByRole("list", { name: "In the room" });
    await expect(list.getByRole("button", { name: "Stool", exact: true })).toBeVisible();
    await list.getByRole("button", { name: "Sofa", exact: true }).click(right);
    await expect(page.getByRole("menu", { name: "Sofa" })).toBeVisible();
    await choose(page, /^Remove/);
    await expect(list.getByRole("button", { name: "Sofa", exact: true })).toHaveCount(0);
    await page.keyboard.press("d");
    await onRoom();
    await choose(page, "Save this view");
    await expect(page.getByText("Saved: View 1")).toBeVisible();
    await app.step("Design");
    await page.reload();
    await app.step("Render");
    await page.getByRole("complementary", { name: "Render settings" }).getByRole("tab", { name: "Camera" }).click();
    const views = page.getByRole("list", { name: "Saved views" });
    await views.getByRole("button", { name: /View 1/ }).first().click(right);
    await choose(page, "Rename");
    await page.keyboard.type("Corner");
    await page.keyboard.press("Enter");
    await expect(views).toContainText("Corner");
    await views.getByRole("button", { name: /Corner/ }).first().click(right);
    await choose(page, "Remove");
    await expect(page.getByText("No saved view.")).toBeVisible();
  });

  test("room plan: a window where the wall was clicked, its twin, undo", async ({ page }) => {
    await page.keyboard.press("p");
    const dialog = page.getByRole("dialog", { name: "Room plan" });
    const pieces = dialog.getByRole("group", { name: /^The plan/ });
    const wall = (await pieces.getByRole("button", { name: /^Wall 2, / }).boundingBox())!;
    const at = { x: wall.x + wall.width / 2, y: wall.y + wall.height * 0.75 };
    const windows = pieces.getByRole("button", { name: /^Window / });
    const n = await windows.count();
    await page.mouse.click(at.x, at.y, right);
    await expect(page.getByRole("menu", { name: "Wall 2" })).toBeVisible();
    await choose(page, /^Add$/, "Window");
    await expect(windows).toHaveCount(n + 1);
    const made = pieces.getByRole("button", { name: `Window ${n + 1}` });
    await expect(made).toHaveAttribute("aria-pressed", "true");
    const box = (await made.boundingBox())!;
    expect(at.y).toBeGreaterThan(box.y);
    expect(at.y).toBeLessThan(box.y + box.height);
    await made.click(right);
    await choose(page, "Duplicate");
    await expect(windows).toHaveCount(n + 2);
    // From the empty plan, then with the keyboard.
    const plan = (await pieces.boundingBox())!;
    await page.mouse.click(plan.x + 8, plan.y + 8, right);
    await choose(page, /^Undo/);
    await expect(windows).toHaveCount(n + 1);
    await made.focus();
    await page.keyboard.press("Shift+F10");
    await choose(page, /^Delete/);
    await expect(windows).toHaveCount(n);
    await expect(dialog).toBeVisible();
  });
});

test.describe("Lists", () => {
  test("a project: opened, duplicated and deleted from its row", async ({ app, page }) => {
    await app.launch();
    const rows = page.getByRole("button", { name: /^Open / });
    await page.getByRole("row", { name: new RegExp(SAMPLE) }).click(right);
    await expect(page.getByRole("menu", { name: SAMPLE })).toBeVisible();
    await choose(page, "Duplicate");
    await expect(rows).toHaveCount(2);
    const copy = (await rows.allInnerTexts()).find((t) => t !== SAMPLE)!;
    await page.getByRole("row", { name: new RegExp(copy.replace(/[()]/g, "\\$&")) }).click(right);
    await choose(page, "Delete");
    const ask = page.getByRole("alertdialog");
    // A right click in the question is not one on the row behind it.
    await ask.getByRole("heading").click(right);
    await expect(page.getByRole("menu")).toHaveCount(0);
    await ask.getByRole("button", { name: /Delete/ }).click();
    await expect(rows).toHaveCount(1);
    await page.getByRole("row", { name: new RegExp(SAMPLE) }).click(right);
    await choose(page, "Open");
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
  });

  test("a unit that is not shown: renamed and deleted from the header's menu", async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("button", { name: "Add unit" }).click();
    const switcher = page.getByRole("button", { name: /^Unit: / });
    await expect(switcher).toBeVisible();
    const other = page.getByRole("menu", { name: /^Unit: / }).getByRole("menuitem", { name: /^Wall unit/ });
    await switcher.click();
    await other.click(right);
    const menu = page.getByRole("menu", { name: "Wall unit", exact: true });
    await expect(menu).toBeVisible();
    await page.waitForTimeout(400); // stays once the header's menu has gone
    await menu.getByRole("menuitem", { name: /^Rename unit/ }).click();
    const rename = page.getByRole("dialog", { name: "Rename unit" });
    await expect(rename.getByRole("textbox", { name: "Name" })).toHaveValue("Wall unit");
    await rename.getByRole("textbox", { name: "Name" }).fill("Bookshelf");
    await rename.getByRole("button", { name: "Rename" }).click();
    await expect(switcher).toHaveAccessibleName(/Bookshelf/);
    await switcher.click(right);
    await choose(page, /^Delete unit/);
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("button", { name: "Add unit" })).toBeVisible();
  });

  test("a line of the parts list: shown in 3D, turned, copied", async ({ app, page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await app.openSample();
    await app.step("Build");
    const row = page.getByRole("complementary", { name: "Project details" }).getByRole("row", { name: /^P01 Side/ });
    await row.click(right);
    await expect(page.getByRole("menu", { name: "P01 Side" })).toBeVisible();
    await choose(page, "Copy the line");
    await expect(page.getByText("Copied: P01 Side")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^P01\tSide\t.+\t[\d.,]+\t[\d.,]+\t[\d.,]+\t\d+\t/);
    const turn = row.getByRole("button", { name: /^Turn grain/ });
    await expect(turn).toHaveAttribute("aria-pressed", "false");
    await row.click(right);
    await choose(page, /^Turn grain/);
    await expect(page.getByRole("button", { name: /^Turn grain .* Side/, pressed: true }).first()).toBeVisible();
    await row.click(right);
    await choose(page, "Show in 3D");
    await expect(page.getByRole("img", { name: /^3D view of/ })).toBeVisible();

    await app.step("Design");
    await page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name: "Parts" }).click();
    await page.getByRole("row", { name: /^P\d+ Shelf/ }).first().click(right);
    await choose(page, "Show in 3D");
    await expect(page.getByRole("img", { name: /^3D view of/ })).toBeVisible();
    await expect(editor(page).getByRole("heading", { name: /shelf/i, level: 2 })).toBeVisible();
  });
});
