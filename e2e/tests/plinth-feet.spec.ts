import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const details = (page: Page) => page.getByRole("complementary", { name: "Project details" });
/** The parts list rows of plinth boards. */
const plinths = (page: Page) => details(page).getByRole("row").filter({ hasText: /^P\d+\s*Plinth/ });
/** Plinth board rows of that length, mm. */
const long = (page: Page, mm: string) => plinths(page).filter({ has: page.getByRole("cell", { name: mm, exact: true }) });
/** The feet drawn through the plinth front in the front view. */
const feet2d = (page: Page) => page.getByRole("img", { name: /^Front view of the whole furniture/ }).locator("[data-foot]");

test("behind the plinth front, adjustable feet in the corners of each cabinet; or a rear board per cabinet or per row as the workshop sets; kept after a reload", async ({ app, page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  // Three base units side by side on the plinth, 600 wide and 560 deep: a foot in each corner.
  await page.evaluate(() => {
    const box = (id: string) => ({ id, width: 600, height: 870, depth: 560, base: { kind: "plinth", height: 100 }, columns: [{ id: "col0", root: { id: "sec0" } }] });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [box("a"), box("b"), box("c")];
      design.meubles[0].trims = [];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await app.step("Build");
  // Only the plinth front, as long as the row; no rear board.
  await expect(long(page, "1800.0")).toHaveCount(1);
  await expect(long(page, "600.0")).toHaveCount(0);
  // Seen through the plinth front: two places across each cabinet.
  await expect(feet2d(page)).toHaveCount(6);
  // In the hardware: 4 feet per cabinet.
  await details(page).getByRole("tab", { name: /^Hardware/ }).click();
  await expect(details(page).getByRole("tabpanel")).toContainText(/Feet/);
  await expect(details(page).getByRole("tabpanel")).toContainText(/12 pcs/);
  await details(page).getByRole("tab", { name: /^Parts/ }).click();

  const profile = await app.overlayTabFromProject("Profile");
  await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  const choice = profile.getByRole("combobox", { name: "Behind the plinth front", exact: true });
  await expect(choice).toHaveText("Adjustable feet");
  await choice.click();
  await page.getByRole("option", { name: "One board per cabinet" }).click();
  await expect(choice).toHaveText("One board per cabinet");
  await page.keyboard.press("Escape");

  // A rear board under each cabinet, 600 mm; no feet.
  await expect(long(page, "1800.0")).toHaveCount(1);
  await expect(long(page, "600.0").first()).toBeVisible();
  await expect(feet2d(page)).toHaveCount(0);

  await page.reload();
  await app.step("Build");
  await expect(long(page, "600.0").first()).toBeVisible();
  await expect(feet2d(page)).toHaveCount(0);

  // One board behind the whole row: the front board and the rear one, each as long as the row.
  const again = await app.overlayTabFromProject("Profile");
  await again.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  const rear = again.getByRole("combobox", { name: "Behind the plinth front", exact: true });
  await rear.click();
  await page.getByRole("option", { name: "One board per row" }).click();
  await expect(rear).toHaveText("One board per row");
  await page.keyboard.press("Escape");
  await expect(long(page, "1800.0")).toHaveCount(2);
  await expect(long(page, "600.0")).toHaveCount(0);
});
