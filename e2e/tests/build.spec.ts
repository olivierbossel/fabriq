import { expect, test } from "./fixtures";

test.describe("Build step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Build");
  });

  test("shows the front view and the parts list of the sample", async ({ page }) => {
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture, 2400 by 2000 millimetres/ })).toBeVisible();
    const details = page.getByRole("complementary", { name: "Project details" });
    await expect(details).toContainText("2400 × 2000 × 420 mm · 3 columns");
    await expect(details.getByRole("row", { name: /^P01 Side/ })).toBeVisible();
    await expect(details.getByRole("row", { name: /^P12 Door/ })).toBeVisible();
    await expect(details).toContainText(/\d+ pieces · \d+ sheets · [\d.]+ m edging/);
  });

  test("clicking a board in the legend filters the parts list", async ({ page }) => {
    const details = page.getByRole("complementary", { name: "Project details" });
    const rows = details.getByRole("row").filter({ hasText: /^P\d+/ });
    const all = await rows.count();
    await details.getByRole("list", { name: "Boards in use" }).getByRole("button").filter({ hasText: "HDF" }).click();
    await expect.poll(() => rows.count()).toBeLessThan(all);
    await expect(details.getByRole("row", { name: /^P09 Back/ })).toBeVisible();
  });

  test("switches the inspector tabs: hardware and checks", async ({ page }) => {
    const details = page.getByRole("complementary", { name: "Project details" });
    await details.getByRole("tab", { name: /^Hardware/ }).click();
    await expect(details.getByRole("tabpanel")).toContainText(/hinge/i);
    await details.getByRole("tab", { name: /^Checks/ }).click();
    await expect(details.getByRole("tabpanel")).toContainText(/Door|Shelf|sag/i);
    await details.getByRole("tab", { name: /^Parts/ }).click();
    await expect(details.getByRole("row", { name: /^P01 Side/ })).toBeVisible();
  });

  test("switches the drawing between 2D, 3D and the cutting plan", async ({ page }) => {
    const view = page.getByRole("radiogroup", { name: "Drawing view" });
    await view.getByRole("radio", { name: "3D" }).click();
    await expect(page.getByRole("img", { name: /^3D view/ })).toBeVisible();
    await view.getByRole("radio", { name: "Sheets" }).click();
    await expect(page.getByRole("region", { name: /^Cutting plan, \d+ sheets/ })).toBeVisible({ timeout: 30_000 });
    await view.getByRole("radio", { name: "2D" }).click();
    await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
  });

  test("the warnings notice shows the flagged parts", async ({ page }) => {
    const notices = page.getByRole("region", { name: "Notices" });
    await notices.getByRole("button", { name: /^\d+ warnings?$/ }).click();
    const details = page.getByRole("complementary", { name: "Project details" });
    await expect(details).toContainText(/2 of \d+ lines/);
    await notices.getByRole("button", { name: "Hide" }).click();
    await expect(notices.getByRole("button", { name: /warnings?$/ })).toBeHidden();
  });
});
