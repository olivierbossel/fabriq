import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const details = (page: Page) => page.getByRole("complementary", { name: "Project details" });
/** The parts list row of the sample's adjustable shelves, and of its backs. */
const shelves = (page: Page) => details(page).getByRole("row").filter({ hasText: "Shelf, adjustable" }).first();
const backs = (page: Page) => details(page).getByRole("row").filter({ hasText: /^P\d+ Back/ }).first();
const group = (page: Page) => page.getByRole("tabpanel", { name: "Profile" }).getByRole("group", { name: "Thicknesses" });

async function openConstruction(app: App) {
  const profile = await app.overlayTabFromProject("Profile");
  await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  await expect(group(app.page)).toBeVisible();
}

async function pick(page: Page, kind: string, option: RegExp) {
  const field = group(page).getByRole("combobox", { name: kind, exact: true });
  await field.click();
  await page.getByRole("option", { name: option }).click();
  await expect(field).toHaveText(option);
}

test.describe("Thicknesses of the workshop", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await app.step("Build");
  });

  test("backs are 8 mm melamine", async ({ page }) => {
    await expect(backs(page)).toContainText("· 8");
  });

  test("shelves at 25 mm, then back to the board's; kept after a reload", async ({ app, page }) => {
    await expect(shelves(page)).toContainText("· 19");
    await openConstruction(app);
    await expect(group(page).getByRole("combobox", { name: "Shelves", exact: true })).toHaveText("19 mm · board's");
    await pick(page, "Shelves", /^25 mm/);
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("· 25");

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    await app.step("Build");
    await expect(shelves(page)).toContainText("· 25");

    await openConstruction(app);
    await pick(page, "Shelves", /board's$/);
    await page.keyboard.press("Escape");
    await expect(shelves(page)).toContainText("· 19");
  });
});

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const cabinetGroup = (page: Page) => editor(page).getByRole("group", { name: "Thicknesses" });
const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const pane = (page: Page, name: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name }).click();
/** The editor's parts list line of the top. */
const top = (page: Page) => page.getByRole("row", { name: /^P\d+ Top/ }).first();
/** Height of a board in the 2D drawing over the bottom's, both drawn to the same scale. */
async function drawnRatio(page: Page) {
  const box = async (source: string) => (await elevation(page).locator(`[data-source="${source}"]`).first().boundingBox())!.height;
  return (await box("c1/top")) / (await box("c1/bottom"));
}

test.describe("Thicknesses of a cabinet", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
    await editor(page).getByRole("button", { name: /^Dimensions / }).click();
    await expect(cabinetGroup(page)).toBeVisible();
  });

  test("a 22 mm top: parts list and drawing; undo, redo, kept after a reload, then the workshop's again", async ({ app, page }) => {
    const field = cabinetGroup(page).getByRole("combobox", { name: "Top", exact: true });
    await expect(field).toHaveText("19 mm · workshop");
    expect(await drawnRatio(page)).toBeCloseTo(1, 1);
    await field.click();
    await page.getByRole("option", { name: /^22 mm/ }).click();
    await expect(field).toHaveText(/^22 mm/);
    await expect.poll(() => drawnRatio(page)).toBeCloseTo(22 / 19, 1);
    await pane(page, "Parts");
    await expect(top(page)).toContainText("· 22");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(top(page)).toContainText("· 19");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(top(page)).toContainText("· 22");

    await app.save();
    await page.reload();
    await pane(page, "Parts");
    await expect(top(page)).toContainText("· 22");

    await editor(page).getByRole("button", { name: /^Dimensions / }).click();
    await cabinetGroup(page).getByRole("combobox", { name: "Top", exact: true }).click();
    await page.getByRole("option", { name: /workshop$/ }).click();
    await expect(top(page)).toContainText("· 19");
  });

  test("a thickness the profile has no panel for adds it", async ({ page }) => {
    // The profile without the 22 mm generic panel.
    await page.evaluate(() => {
      const doc = JSON.parse(localStorage.getItem("timbr.profiles")!);
      for (const v of doc.versions) {
        const p = JSON.parse(v.profileJson);
        p.boards = p.boards.filter((b: { id: string }) => b.id !== "MEL-22");
        v.profileJson = JSON.stringify(p);
      }
      localStorage.setItem("timbr.profiles", JSON.stringify(doc));
    });
    await page.reload();
    await editor(page).getByRole("button", { name: /^Dimensions / }).click();
    await cabinetGroup(page).getByRole("combobox", { name: "Top", exact: true }).click();
    await page.getByRole("option", { name: "22 mm · adds MEL-22" }).click();
    await expect(page.getByText("1 panel added to the profile")).toBeVisible();
    await pane(page, "Parts");
    await expect(top(page)).toContainText("MEL-22");
    await expect(top(page)).toContainText("· 22");
  });
});

