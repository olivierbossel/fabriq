import { downloadBytes, downloadText, expect, MISS_MS, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/** A profile from before the generic panels: the sample's own boards only (already looked at for 8 mm backs). */
async function withoutGeneric(page: Page) {
  await page.evaluate(() => {
    const doc = JSON.parse(localStorage.getItem("timbr.profiles")!);
    for (const v of doc.versions) {
      const p = JSON.parse(v.profileJson);
      p.boards = p.boards.filter((b: { generic?: string }) => !b.generic);
      // Its backs were the sample's hardboard then.
      p.construction.backBoardId = "HDF-3";
      v.profileJson = JSON.stringify(p);
    }
    localStorage.setItem("timbr.profiles", JSON.stringify(doc));
  });
  await page.reload();
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Generic panels" });
/** Opens the panel choice of the cabinet's fronts in Design. */
async function frontPanels(page: Page) {
  await page.getByRole("complementary", { name: "Editor" }).getByRole("button", { name: /^Colours/ }).click();
  await page.getByRole("group", { name: "Fronts" }).getByRole("button", { name: /Change panel/ }).click();
  return page.getByRole("dialog", { name: /^Panel · Fronts/ });
}

test.describe("Generic panels", () => {
  test("a new workspace has them in its profile", async ({ app }) => {
    await app.launch();
    const profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    await expect(profile.getByRole("row", { name: "Select MEL-19" })).toContainText("Melamine chipboard");
    await expect(profile.getByRole("row", { name: "Select PLY-18" })).toContainText("2500 × 1250");
  });

  test("added from the profile: cancel, some, then the rest, never twice, kept after a reload", async ({ app, page }) => {
    await app.launch();
    await withoutGeneric(page);
    let profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    const rows = profile.getByRole("table", { name: "Boards" }).getByRole("row", { name: /^Select / });
    const own = await rows.count();
    const add = profile.getByRole("button", { name: "Add generic panels…" });

    await add.click();
    await expect(dialog(page).getByRole("checkbox", { name: /^HDF 3 mm · In your list/ })).toBeDisabled();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(rows).toHaveCount(own);

    await add.click();
    await dialog(page).getByRole("button", { name: "Select none" }).click();
    await expect(dialog(page).getByRole("button", { name: "Add 0 panels" })).toBeDisabled();
    await dialog(page).getByRole("checkbox", { name: "Plywood 18 mm" }).click();
    await dialog(page).getByRole("button", { name: "Add 1 panel" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(rows).toHaveCount(own + 1);
    await expect(profile.getByRole("row", { name: "Select PLY-18" })).toHaveAttribute("aria-selected", "true");

    await add.click();
    await expect(dialog(page).getByRole("checkbox", { name: /^Plywood 18 mm · In your list/ })).toBeDisabled();
    await dialog(page).getByRole("button", { name: /^Add 18 panels/ }).click();
    await expect(rows).toHaveCount(own + 19);

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    profile = await app.overlayTab("Profile");
    await expect(profile.getByRole("row", { name: "Select MEL-19" })).toBeVisible();
    await expect(rows).toHaveCount(own + 19);
  });

  test("added from the panel choice in Design when the profile has none, then chosen", async ({ app, page }) => {
    await app.launch();
    await withoutGeneric(page);
    await app.openProject();
    const picker = await frontPanels(page);
    await picker.getByRole("button", { name: "Add generic panels…" }).click();
    await dialog(page).getByRole("button", { name: /^Add 19 panels/ }).click();
    await expect(page.getByText("19 panels added to the profile")).toBeVisible();
    const generic = picker.getByRole("radiogroup", { name: "Generic" });
    await expect(picker.getByRole("button", { name: "Add generic panels…" })).toHaveCount(0);
    await generic.getByRole("radio", { name: /^Melamine chipboard 19/ }).click();
    await picker.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("group", { name: "Fronts" })).toContainText("Melamine chipboard");
  });
});

const bar = (page: Page) => page.getByRole("group", { name: "Piece", exact: true });
const picker = (page: Page) => page.getByRole("dialog", { name: /^Choose texture/ });
const parts = (page: Page) => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name: "Parts" }).click();
const lines = (page: Page, role: string) => page.getByRole("row", { name: new RegExp(`^P\\d+ ${role}`) });
const oak = (page: Page) => page.getByRole("list", { name: "Boards in use" }).getByRole("button", { name: /Oak veneer/ });

async function chooseTexture(page: Page, name: string) {
  await picker(page).getByRole("radio", { name }).click();
  await picker(page).getByRole("button", { name: "Apply" }).click();
  await expect(picker(page)).toBeHidden();
}

/** Clicks the 3D view until the bar shows a piece of `role`. */
async function pick(page: Page, role: string) {
  const box = (await page.getByRole("img", { name: /^3D view/ }).boundingBox())!;
  for (const y of [0.5, 0.4, 0.6, 0.3, 0.7]) {
    for (const x of [0.3, 0.7, 0.2, 0.8, 0.5]) {
      await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
      if (await expect(bar(page)).toContainText(role, { timeout: MISS_MS }).then(() => true, () => false)) return;
    }
  }
  throw new Error(`no ${role} found in the 3D view`);
}

test.describe("Panel and texture", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("the texture stays when the panel changes; undo and the default", async ({ page }) => {
    await page.getByRole("complementary", { name: "Editor" }).getByRole("button", { name: /^Colours/ }).click();
    const fronts = page.getByRole("group", { name: "Fronts" });
    await fronts.getByRole("button", { name: "Board colour" }).click();
    await chooseTexture(page, "Oak veneer");
    await expect(fronts.getByRole("button", { name: "Oak veneer" })).toBeVisible();

    await fronts.getByRole("button", { name: /Change panel/ }).click();
    const panels = page.getByRole("dialog", { name: /^Panel · Fronts/ });
    await panels.getByRole("radiogroup", { name: "Generic" }).getByRole("radio", { name: /^MDF 19/ }).click();
    await panels.getByRole("button", { name: "Apply" }).click();
    await expect(fronts).toContainText("MDF");
    await expect(fronts.getByRole("button", { name: "Oak veneer" })).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(fronts).toContainText("Bardolino oak");
    await expect(fronts.getByRole("button", { name: "Oak veneer" })).toBeVisible();
    await page.getByRole("button", { name: "Redo" }).click();
    await parts(page);
    await expect(lines(page, "Door").first()).toContainText("19");
    await expect(oak(page)).toContainText("MDF-19");
  });

  test("one piece from the 3D view: cancel, choose, by key, back to the group's, undo", async ({ page }) => {
    await page.getByRole("tab", { name: "Fronts" }).click();
    await expect(page.getByRole("img", { name: /^3D view/ })).toBeVisible(); // loaded on demand: its keys come with it
    await page.keyboard.press("Alt+1");
    await page.waitForTimeout(800); // the camera's move
    await pick(page, "Door");
    const button = bar(page).getByRole("button", { name: "Texture…" });
    await button.click();
    await picker(page).getByRole("radio", { name: "Walnut veneer" }).click();
    await picker(page).getByRole("button", { name: "Cancel" }).click();
    await expect(bar(page).getByText("Texture of its own")).toHaveCount(0);

    await button.blur();
    await page.keyboard.press("Shift+X");
    await chooseTexture(page, "Oak veneer");
    await expect(bar(page).getByText("Texture of its own")).toBeVisible();
    await parts(page);
    await expect(oak(page)).toHaveCount(1);
    await oak(page).click();
    await expect(lines(page, "Door")).toHaveCount(1);
    await oak(page).click();

    await page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name: "3D" }).click();
    await bar(page).getByRole("button", { name: "Back to the group’s texture" }).click();
    await expect(bar(page).getByText("Texture of its own")).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar(page).getByText("Texture of its own")).toBeVisible();
  });

  test("one piece selected in 2D", async ({ page }) => {
    const view = page.getByRole("img", { name: /^Front elevation, / });
    const box = (await view.boundingBox())!;
    await page.getByRole("tab", { name: "Fronts" }).click();
    await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.62);
    await expect(bar(page)).toContainText("Door");
    await page.keyboard.press("Shift+X");
    await chooseTexture(page, "Walnut veneer");
    await expect(bar(page).getByText("Texture of its own")).toBeVisible();
  });

  test("a line of the parts list, its own sheets in Build, the exports, and kept after a reload", async ({ app, page }) => {
    await parts(page);
    await lines(page, "Side").first().getByRole("button", { name: /^Texture of these pieces/ }).click();
    await chooseTexture(page, "Oak veneer");
    await expect(oak(page)).toContainText(/1 sheet/);
    await page.waitForTimeout(1200); // autosave runs about 700 ms after a valid change
    await page.reload();
    await app.step("Build");
    await expect(oak(page)).toHaveCount(1);
    await oak(page).click();
    await expect(page.getByRole("row", { name: /^P\d+ / })).toHaveCount(1);
    await oak(page).click();

    await page.getByRole("radio", { name: "Sheets" }).click();
    const sheets = page.getByRole("region", { name: /Premium white · Oak veneer/ });
    await expect(sheets).toContainText("2 pieces");

    const csv = await downloadText(await app.exportItem("Cut list · CSV"));
    const side = csv.split("\n").find((l) => /^P\d+;Side;/.test(l))!.split(";");
    expect([side[4], side[9]]).toEqual(["Premium white · Oak veneer", "along length"]);
    expect((await downloadBytes(await app.exportItem(/Excel/))).subarray(0, 2).toString()).toBe("PK");
    expect((await downloadBytes(await app.exportItem(/Cutting plan/))).subarray(0, 4).toString()).toBe("%PDF");
  });

  test("a whole type takes over the piece's own texture", async ({ page }) => {
    await parts(page);
    await lines(page, "Door").first().getByRole("button", { name: /^Texture of these pieces/ }).click();
    await chooseTexture(page, "Walnut veneer");
    await page.getByRole("complementary", { name: "Editor" }).getByRole("button", { name: /^Colours/ }).click();
    await page.getByRole("group", { name: "Fronts" }).getByRole("button", { name: "Board colour" }).click();
    await chooseTexture(page, "Oak veneer");
    const used = page.getByRole("list", { name: "Boards in use" });
    await expect(used.getByRole("button", { name: /Walnut veneer/ })).toHaveCount(0);
    await expect(oak(page)).toHaveCount(1);
  });
});
