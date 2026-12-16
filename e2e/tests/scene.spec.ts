import { expect, SAMPLE, test, type App } from "./fixtures";

const settingsOf = (app: App) => app.page.getByRole("complementary", { name: "Scene settings" });

test.describe("Scene step", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
    await app.step("Scene");
    // Its keys work once the step has loaded.
    await expect(settingsOf(app).getByRole("tab", { name: "Room" })).toBeVisible();
  });

  test("sets up the room, and keeps it after a reload", async ({ app, page }) => {
    const settings = settingsOf(app);
    await expect(settings.getByRole("heading", { name: "Scene", exact: true })).toBeVisible();
    const roomType = settings.getByRole("radiogroup", { name: "Room type" });
    await roomType.getByRole("radio", { name: "Kitchen" }).click();
    await expect(roomType.getByRole("radio", { name: "Kitchen" })).toBeChecked();

    const walls = settings.getByRole("radiogroup", { name: "Walls" });
    await walls.getByRole("radio").nth(2).click();
    await expect(walls.getByRole("radio").nth(2)).toBeChecked();

    const window = settings.getByRole("switch", { name: "Window" });
    await window.click();
    await expect(window).toHaveAttribute("aria-checked", "false");

    // Leaving the step writes the last change.
    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Scene");
    await expect(roomType.getByRole("radio", { name: "Kitchen" })).toBeChecked();
    await expect(window).toHaveAttribute("aria-checked", "false");
  });

  test("comes before Render, by key too; the room is set here and the light there", async ({ app, page }) => {
    await expect(page.getByRole("radiogroup", { name: "Steps" }).getByRole("radio")).toHaveText(["Drawing", "Design", "Scene", "Render", "Build"]);
    await expect(settingsOf(app).getByRole("tab", { name: "Light" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Renders" })).toHaveCount(0);
    await page.keyboard.press("m");
    await expect(settingsOf(app).getByRole("tabpanel", { name: "Units" })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+4");
    await expect(page.getByRole("complementary", { name: "Render settings" })).toBeVisible();
    await page.keyboard.press("ControlOrMeta+3");
    // Back on the tab it was left on.
    await expect(settingsOf(app).getByRole("tabpanel", { name: "Units" })).toBeVisible();
  });

  test("chooses the objects: hidden, removed, added, turned, placed automatically again, kept after a reload", async ({ app, page }) => {
    const settings = settingsOf(app);
    await page.keyboard.press("b");
    const list = settings.getByRole("list", { name: "In the room" });
    await expect(list.getByRole("button", { name: "Sofa", exact: true })).toBeVisible();
    await expect(settings.getByText("Placed automatically")).toBeVisible();

    await list.getByRole("button", { name: "Hide Plant" }).click();
    await expect(list.getByRole("button", { name: "Show Plant" })).toBeVisible();
    await list.getByRole("button", { name: "Remove Sofa" }).click();
    await expect(list.getByRole("button", { name: "Sofa", exact: true })).toHaveCount(0);
    await settings.getByRole("button", { name: "Add an object" }).click();
    await page.getByRole("menuitem", { name: "Stool" }).click();

    // The one added is chosen: its sizes show, and its keys act on it.
    const stool = settings.getByRole("region", { name: "Stool" });
    const turn = stool.getByRole("textbox", { name: "Turn" });
    const before = await turn.inputValue();
    await stool.getByRole("button", { name: "Turn 90°" }).click();
    await expect(turn).not.toHaveValue(before);

    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Scene");
    await settings.getByRole("tab", { name: "Objects" }).click();
    await expect(list.getByRole("button", { name: "Stool", exact: true })).toBeVisible();
    await expect(list.getByRole("button", { name: "Show Plant" })).toBeVisible();

    await list.getByRole("button", { name: "Stool", exact: true }).click();
    await page.keyboard.press("Delete");
    await expect(list.getByRole("button", { name: "Stool", exact: true })).toHaveCount(0);
    await settings.getByRole("button", { name: "Place automatically" }).click();
    await expect(list.getByRole("button", { name: "Sofa", exact: true })).toBeVisible();
    await expect(list.getByRole("button", { name: "Hide Plant" })).toBeVisible();
  });

  test("one switch hides every object, in Scene and in Render", async ({ app, page }) => {
    await page.keyboard.press("b");
    const all = settingsOf(app).getByRole("switch", { name: "Objects" });
    await expect(all).toBeChecked();
    await page.keyboard.press("d");
    await expect(all).not.toBeChecked();
    // Those on the furniture too.
    await page.keyboard.press("m");
    await expect(settingsOf(app).getByRole("switch", { name: "Shelf styling" })).toBeDisabled();
    await app.step("Render");
    const tool = page.getByRole("toolbar", { name: "Scene" }).getByRole("button", { name: "Objects" });
    await expect(tool).toHaveAttribute("aria-pressed", "false");
    await tool.click();
    await app.step("Scene");
    await expect(settingsOf(app).getByRole("switch", { name: "Shelf styling" })).toBeEnabled();
  });
});
