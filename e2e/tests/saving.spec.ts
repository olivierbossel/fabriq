import type { Page } from "@playwright/test";
import { expect, SAMPLE, test } from "./fixtures";

const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const save = (page: Page) => page.getByRole("main").getByRole("button", { name: "Save", exact: true });
const saved = (page: Page) => page.getByRole("main").getByRole("button", { name: "Saved", exact: true });
const high = (mm: number) => new RegExp(`2400 by ${mm} millimetres`);

/** Types a height for the cabinets; `enter`: the field's change is taken. */
async function height(page: Page, mm: number, enter = true) {
  const editor = page.getByRole("complementary", { name: "Editor" });
  const field = editor.getByRole("textbox", { name: "Height" });
  if (!(await field.isVisible())) await editor.getByRole("button", { name: /^Dimensions / }).click();
  await field.fill(String(mm));
  if (enter) await field.press("Enter");
}

async function discard(page: Page, answer: "Discard" | "Cancel") {
  const ask = page.getByRole("alertdialog", { name: "Discard the changes?" });
  await ask.getByRole("button", { name: answer }).click();
  await expect(ask).toBeHidden();
}

test.describe("Saving a project", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("the Save button shows there are changes; saved, they are there after a reload", async ({ page }) => {
    await expect(saved(page)).toHaveAttribute("aria-disabled", "true");
    await height(page, 2100);
    await expect(save(page)).toBeVisible();
    await save(page).click();
    await expect(saved(page)).toBeVisible();
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();
    await expect(page.getByText("Unsaved changes recovered")).toHaveCount(0);
  });

  test("⌘S also takes the field being typed in; everything undone leaves nothing to save", async ({ page }) => {
    await height(page, 2100, false);
    await page.keyboard.press("ControlOrMeta+s");
    await expect(saved(page)).toBeVisible();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await height(page, 2200);
    await page.waitForTimeout(1200); // kept as a draft
    await expect(save(page)).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();
  });

  test("left without saving, the changes are recovered, marked in the list, and can be discarded", async ({ app, page }) => {
    await height(page, 2100);
    await page.waitForTimeout(1200);
    await page.reload();
    const notices = page.getByRole("region", { name: "Notices" });
    await expect(notices.getByText("Unsaved changes recovered")).toBeVisible();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await page.screenshot({ path: test.info().outputPath("recovered.png") });
    await app.command("Projects");
    const row = page.getByRole("row").filter({ hasText: SAMPLE });
    await expect(row).toContainText("Unsaved");
    await page.keyboard.press("Escape");

    await notices.getByRole("button", { name: "Discard" }).click();
    await discard(page, "Cancel");
    await expect(save(page)).toBeVisible();
    await notices.getByRole("button", { name: "Discard" }).click();
    await discard(page, "Discard");
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await expect(saved(page)).toBeVisible();
    await expect(notices.getByText("Unsaved changes recovered")).toHaveCount(0);
    await app.command("Projects");
    await expect(row).not.toContainText("Unsaved");
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
  });

  test("changes of the scene count too; File › Discard changes puts all of it back", async ({ app, page }) => {
    await app.step("Scene");
    const type = page.getByRole("radiogroup", { name: "Room type" });
    await type.getByRole("radio", { name: "Kitchen" }).click();
    await expect(save(page)).toBeVisible();
    await app.step("Design");
    await height(page, 2100);
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: "Discard changes…" }).click();
    await discard(page, "Discard");
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await app.step("Scene");
    await expect(type.getByRole("radio", { name: "Kitchen" })).not.toBeChecked();
    await expect(saved(page)).toBeVisible();
    await page.getByRole("button", { name: "File", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Discard changes…" })).toBeDisabled();
  });
});
