import type { Page } from "@playwright/test";
import { expect, SAMPLE, test } from "./fixtures";

const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const save = (page: Page) => page.getByRole("main").getByRole("button", { name: "Save", exact: true });
const saved = (page: Page) => page.getByRole("main").getByRole("button", { name: "Saved", exact: true });
const high = (mm: number) => new RegExp(`2400 by ${mm} millimetres`);

/** Types a height for the cabinets; `enter`: the field's change is taken. */
async function height(page: Page, mm: number, enter = true) {
  const editor = page.getByRole("complementary", { name: "Editor" });
  const field = editor.getByRole("combobox", { name: "Height" });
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
    // The last thing at the right of the top bar.
    const [box, search] = [(await save(page).boundingBox())!, (await page.getByRole("button", { name: "Search and commands" }).boundingBox())!];
    expect(box.x).toBeGreaterThan(search.x + search.width);
    expect(box.x + box.width).toBeGreaterThan(page.viewportSize()!.width - 40);
    await save(page).click();
    await expect(saved(page)).toBeVisible();
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();
    await expect(page.getByText("Unsaved changes recovered")).toHaveCount(0);
  });

  test("⌘S also takes the field being typed in; everything undone leaves nothing to save", async ({ app, page }) => {
    await height(page, 2100, false);
    await page.keyboard.press("ControlOrMeta+s");
    // "Saved" is also what the button says before the key is taken: the stored project tells when it is done.
    await expect.poll(async () => {
      const doc = (await app.storage("timbr.projects")) as { projects: { designJson: string }[]; saved?: Record<string, unknown> };
      return doc.projects[0]!.designJson.includes("2100") && Object.keys(doc.saved ?? {}).length === 0;
    }).toBe(true);
    await expect(saved(page)).toBeVisible();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await height(page, 2200);
    await page.waitForTimeout(1200); // kept as a draft
    await expect(save(page)).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();
  });

  test("left without saving, the changes are recovered without a notice, marked in the list, and can be discarded", async ({ app, page }) => {
    await height(page, 2100);
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(save(page)).toBeVisible();
    await expect(page.getByText("Unsaved changes recovered")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Notices" })).toHaveCount(0);
    await app.command("Projects");
    const row = page.getByRole("row").filter({ hasText: SAMPLE });
    await expect(row).toContainText("Unsaved");
    await page.keyboard.press("Escape");

    const discardChanges = async () => {
      await page.getByRole("button", { name: "File", exact: true }).click();
      await page.getByRole("menuitem", { name: "Discard changes…" }).click();
    };
    await discardChanges();
    await discard(page, "Cancel");
    await expect(save(page)).toBeVisible();
    await discardChanges();
    await discard(page, "Discard");
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await expect(saved(page)).toBeVisible();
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

const leaving = (page: Page) => page.getByRole("alertdialog", { name: `Save the changes to ${SAMPLE}?` });
const answer = (page: Page, name: "Save" | "Don’t save" | "Cancel") => leaving(page).getByRole("button", { name, exact: true }).click();
/** As the window's close button and Quit in the desktop app. */
const closeWindow = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event("timbr:close-requested")));

test.describe("Leaving a project with unsaved changes", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("closing it asks: cancel stays, save keeps the changes, don't save goes back", async ({ app, page }) => {
    await height(page, 2100);
    await app.command("Close project");
    await expect(leaving(page).getByRole("button", { name: "Save", exact: true })).toBeFocused();
    await expect(page.getByPlaceholder("Search")).toHaveCount(0); // the palette is gone
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("leaving.png") });
    await answer(page, "Cancel");
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await app.command("Close project");
    await page.keyboard.press("Enter");
    await expect(app.panels).toBeVisible();
    await app.openProject();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();

    await height(page, 2200);
    await app.command("Close project");
    await answer(page, "Don’t save");
    await expect(page.getByRole("row").filter({ hasText: SAMPLE })).not.toContainText("Unsaved");
    await app.openProject();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    // Nothing to save: nothing is asked.
    await app.command("Close project");
    await expect(app.panels).toBeVisible();
    await expect(leaving(page)).toHaveCount(0);
  });

  test("opening or making another project asks too", async ({ app, page }) => {
    await app.command("Projects");
    await app.createProject("Garage");
    await app.command("Projects");
    await app.openProject();
    await height(page, 2100);
    await app.command("Projects");
    await page.getByRole("button", { name: "Open Garage", exact: true }).click();
    await answer(page, "Cancel");
    await page.getByRole("button", { name: `Open ${SAMPLE}`, exact: true }).click(); // the one that is open
    await expect(leaving(page)).toHaveCount(0);
    await expect(save(page)).toBeVisible();
    await app.command("Projects");
    await page.getByRole("button", { name: "Open Garage", exact: true }).click();
    await answer(page, "Save");
    await expect(page.getByRole("heading", { level: 1, name: "Garage" })).toBeVisible();
    await app.command("Projects");
    await app.openProject();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));

    await height(page, 2200);
    await app.command("New project");
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog.getByRole("textbox", { name: "Name" }).fill("Attic");
    await dialog.getByRole("button", { name: "Create project" }).click();
    await answer(page, "Don’t save");
    await expect(page.getByRole("heading", { level: 1, name: "Attic" })).toBeVisible();
  });

  test("closing the window asks, also in focus mode; saved, it closes", async ({ app, page }) => {
    await height(page, 2100);
    await app.command("Focus mode");
    await closeWindow(page);
    await answer(page, "Cancel");
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await closeWindow(page);
    await answer(page, "Save");
    await expect(page).toHaveURL("about:blank");
    await page.goto("/");
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(saved(page)).toBeVisible();
    await closeWindow(page); // nothing to save
    await expect(page).toHaveURL("about:blank");
  });

  test("deleting the open project asks nothing more", async ({ app, page }) => {
    await height(page, 2100);
    await app.command("Projects");
    await page.getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("No project yet.")).toBeVisible();
    await expect(leaving(page)).toHaveCount(0);
  });
});
