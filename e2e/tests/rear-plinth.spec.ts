import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const details = (page: Page) => page.getByRole("complementary", { name: "Project details" });
/** The parts list rows of plinth boards. */
const plinths = (page: Page) => details(page).getByRole("row").filter({ hasText: /^P\d+\s*Plinth/ });
/** Plinth board rows of that length, mm. */
const long = (page: Page, mm: string) => plinths(page).filter({ has: page.getByRole("cell", { name: mm, exact: true }) });

test("the rear plinth board is one board behind a row of cabinets, or one per cabinet as the workshop sets; kept after a reload", async ({ app, page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  // Three base units side by side on the plinth.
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
  // The front board and the rear one, each as long as the row.
  await expect(long(page, "1800.0")).toHaveCount(2);
  await expect(long(page, "600.0")).toHaveCount(0);

  const profile = await app.overlayTabFromProject("Profile");
  await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Construction/ }).click();
  const choice = profile.getByRole("combobox", { name: "Rear plinth board", exact: true });
  await expect(choice).toHaveText("One per row");
  await choice.click();
  await page.getByRole("option", { name: "One per cabinet" }).click();
  await expect(choice).toHaveText("One per cabinet");
  await page.keyboard.press("Escape");

  // The rear boards are now one per cabinet, 600 mm each; the front board is still one.
  await expect(long(page, "1800.0")).toHaveCount(1);
  await expect(long(page, "600.0").first()).toBeVisible();

  await page.reload();
  await app.step("Build");
  await expect(long(page, "1800.0")).toHaveCount(1);
  await expect(long(page, "600.0").first()).toBeVisible();
});
