import { expect, keepMessages, SAMPLE, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const button = (page: Page, name: "Undo" | "Redo" | "History") => page.getByRole("group", { name: "History" }).getByRole("button", { name, exact: true });
const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const high = (mm: number) => new RegExp(`by ${mm} millimetres`);
/** The lines of the history, the newest first. */
const lines = (page: Page) => page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "History" }) }).getByRole("group", { name: "History" }).getByRole("button");
const line = (page: Page, name: string | RegExp) => lines(page).filter({ hasText: name });
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const heightField = (page: Page) => editor(page).getByRole("combobox", { name: "Height", exact: true });
async function height(page: Page, mm: number) {
  if (!(await heightField(page).isVisible())) await editor(page).getByRole("button", { name: /^Dimensions / }).click();
  await heightField(page).fill(String(mm));
  await heightField(page).press("Enter");
  await expect(elevation(page)).toHaveAccessibleName(high(mm));
}
const roomType = (page: Page, name: string) => page.getByRole("radiogroup", { name: "Room type" }).getByRole("radio", { name });

test.describe("History of a project", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("each step has its own: undoing in one leaves the others as they are", async ({ app, page }) => {
    await height(page, 2100);
    await app.step("Scene");
    await expect(button(page, "Undo")).toBeDisabled();
    await roomType(page, "Kitchen").click();
    const window = page.getByRole("switch", { name: "Window" });
    await window.click();
    await app.step("Render");
    await expect(button(page, "Undo")).toBeDisabled();
    const light = page.getByRole("radiogroup", { name: "Environment" }).getByRole("radio");
    const before = await light.evaluateAll((all) => all.findIndex((x) => x.getAttribute("aria-checked") === "true"));
    await light.nth(before === 0 ? 1 : 0).click();

    await app.step("Scene");
    await button(page, "Undo").click();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(roomType(page, "Kitchen")).not.toBeChecked();
    await expect(button(page, "Undo")).toBeDisabled();
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(roomType(page, "Kitchen")).toBeChecked();

    await app.step("Render");
    await expect(light.nth(before)).not.toBeChecked();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(light.nth(before)).toBeChecked();

    await app.step("Design");
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await button(page, "Undo").click();
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await app.step("Drawing");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("the list names the changes and goes back to any of them, by mouse and by key", async ({ page }) => {
    await height(page, 2100);
    await height(page, 2200);
    await height(page, 2300);
    await button(page, "History").click();
    await expect(lines(page)).toHaveCount(4);
    await expect(lines(page).first()).toContainText("Height: 2300 mm");
    await expect(lines(page).first()).toHaveAttribute("aria-current", "true");
    await line(page, "Height: 2100 mm").click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(line(page, "Height: 2100 mm")).toHaveAttribute("aria-current", "true");
    await expect(line(page, "Height: 2300 mm")).toContainText("undone");
    // Undo and redo go on while the list is open.
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(elevation(page)).toHaveAccessibleName(high(2200));
    await page.keyboard.press("Escape");
    await expect(lines(page)).toHaveCount(0);

    await page.keyboard.press("ControlOrMeta+Alt+z");
    await expect(line(page, "Height: 2200 mm")).toBeFocused();
    await page.keyboard.press("End");
    await expect(line(page, "Start")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await page.keyboard.press("Escape");
    // A new change takes the place of what was undone.
    await height(page, 2400);
    await expect(button(page, "Redo")).toBeDisabled();
    await button(page, "History").click();
    await expect(lines(page)).toHaveCount(2);
  });

  test("a line pointed at lights its element in the views", async ({ page }) => {
    await page.getByRole("button", { name: "Add cabinet" }).click();
    await page.getByRole("dialog", { name: "Add cabinet" }).getByRole("button", { name: "Bookcase" }).click();
    const front = page.locator('[role="img"][aria-label^="Front view of the whole furniture"]');
    await expect(front).toBeVisible();
    await button(page, "History").click();
    await line(page, /added/).hover();
    await expect(front.locator("[data-pointed]")).toHaveCount(1);
    await line(page, "Start").hover();
    await expect(front.locator("[data-pointed]")).toHaveCount(0);
    await page.keyboard.press("ArrowUp");
    await expect(front.locator("[data-pointed]")).toHaveCount(1);
  });

  test("is kept when the project is saved, closed and opened again; everything undone leaves nothing to save", async ({ app, page }) => {
    await height(page, 2100);
    await app.save();
    await height(page, 2200);
    await app.save();
    await app.command("Close project");
    await app.openProject();
    await expect(elevation(page)).toHaveAccessibleName(high(2200));
    await button(page, "Undo").click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await button(page, "Redo").click();
    await expect(elevation(page)).toHaveAccessibleName(high(2200));
    await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
    await button(page, "Undo").click();
    await button(page, "Undo").click();
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    // The app started again: nothing left of it.
    await app.save();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await expect(button(page, "Undo")).toBeDisabled();
    await expect(button(page, "Redo")).toBeDisabled();
  });

  test("is forgotten when the changes are discarded", async ({ app, page }) => {
    await height(page, 2100);
    await app.step("Scene");
    await roomType(page, "Kitchen").click();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: "Discard changes…" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Discard", exact: true }).click();
    await expect(roomType(page, "Kitchen")).not.toBeChecked();
    await expect(button(page, "Undo")).toBeDisabled();
    await app.step("Design");
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("in a field the key takes back what is typed, then the change once it is applied", async ({ page }) => {
    await height(page, 2100);
    await heightField(page).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("25");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(elevation(page)).toHaveAccessibleName(high(2100)); // the text only
    await page.keyboard.press("Escape");
    await height(page, 2200);
    await heightField(page).focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(heightField(page)).toHaveValue("2100");
  });

  test("a slider is one change", async ({ app, page }) => {
    // The presses come within a second of each other, however long each takes to draw: the app reads a stopped clock.
    await page.clock.setFixedTime(new Date());
    await page.reload(); // it takes its clock as it loads
    await app.step("Render");
    const slider = page.getByRole("slider", { name: "Rotation" });
    const start = await slider.getAttribute("aria-valuenow");
    await slider.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
    await expect(slider).not.toHaveAttribute("aria-valuenow", start!);
    await button(page, "Undo").click();
    await expect(slider).toHaveAttribute("aria-valuenow", start!);
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("the Undo of a message takes back its own change, and goes when that is no longer possible", async ({ app, page }) => {
    await keepMessages(page);
    const message = page.locator("[data-sonner-toast]").filter({ hasText: /deleted/ });
    const remove = async () => {
      await app.command("Delete unit");
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
      await expect(message).toBeVisible();
    };
    const switcher = page.getByRole("button", { name: /^Unit: / });
    await page.getByRole("button", { name: "Add unit" }).click();
    await expect(switcher).toBeVisible();
    await app.step("Scene");
    await remove();
    await expect(switcher).toHaveCount(0);
    // Something else was changed since: the message still takes back the unit, and only it.
    await roomType(page, "Kitchen").click();
    await message.getByRole("button", { name: "Undo" }).click();
    await expect(switcher).toBeVisible();
    await expect(roomType(page, "Kitchen")).toBeChecked();

    await app.step("Design");
    await expect(message).toHaveCount(0);
    await remove();
    await height(page, 2100);
    await expect(message).toHaveCount(0);
  });
});

test.describe("History of the profile", () => {
  test("undoes across its sections and opens the one changed; typing is one change", async ({ app, page }) => {
    await app.launch();
    const profile = await app.overlayTab("Profile");
    await profile.getByRole("row", { name: "Select saw" }).click();
    const name = profile.getByRole("textbox", { name: "Name" });
    const before = await name.inputValue();
    await name.focus();
    await page.keyboard.type("F45 ");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    const rows = profile.getByRole("table", { name: "Boards" }).getByRole("row", { name: /^Select / });
    const count = await rows.count();
    await profile.getByRole("group", { name: "Boards" }).getByRole("button", { name: "Add", exact: true }).click();
    await expect(rows).toHaveCount(count + 1);
    await page.waitForTimeout(2000); // put in use: the history goes on

    await button(page, "Undo").click();
    await expect(rows).toHaveCount(count);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(profile.getByRole("row", { name: "Select saw" })).toContainText(before);
    await expect(profile.getByRole("row", { name: "Select saw" })).not.toContainText("F45");
    await expect(button(page, "Undo")).toBeDisabled();

    await button(page, "History").click();
    await line(page, /Machines · .*F45.* changed/).click();
    await expect(profile.getByRole("row", { name: "Select saw" })).toContainText("F45");
    await page.keyboard.press("Escape");
    // Kept while the app runs, also once the panel was closed.
    await app.overlayTab("Projects");
    await app.overlayTab("Profile");
    await expect(button(page, "Redo")).toBeEnabled();
    await page.waitForTimeout(2000);
    await page.reload();
    await app.overlayTab("Profile");
    await expect(profile.getByRole("row", { name: "Select saw" })).toContainText("F45");
    await expect(button(page, "Undo")).toBeDisabled();
  });
});
