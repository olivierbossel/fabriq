import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

/** The pieces of the unit drawn in the 2D view (a worktop, a plinth front…), by the id they start with. */
const drawn = (page: Page, id: string) => page.getByRole("region", { name: "2D" }).locator(`[data-source^="@unit/${id}"]`);
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const pieces = (page: Page) => editor(page).getByRole("group", { name: "Pieces of the unit" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo" }).click();

/** The sample cabinet and a copy beside it, the whole unit shown. */
async function twoCabinets(app: App) {
  const { page } = app;
  await app.openSample();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Front view of the whole furniture/ })).toBeVisible();
}

/** Waits until the project is stored with what `text` finds in it. */
const saved = (app: App, text: RegExp) => expect.poll(async () => text.test(JSON.stringify(await app.storage("timbr.projects")))).toBe(true);

async function choose(page: Page, field: string, option: RegExp) {
  await editor(page).getByRole("combobox", { name: field, exact: true }).click();
  await page.getByRole("option", { name: option }).click();
}

test.describe("Worktop", () => {
  test.beforeEach(async ({ app }) => twoCabinets(app));

  test("is added over the run, edited, kept after a reload and deleted from the keyboard", async ({ app, page }) => {
    await pieces(page).getByRole("button", { name: "Add a worktop" }).click();
    await expect(editor(page).getByRole("heading", { name: "Worktop" })).toBeVisible();
    await expect(editor(page).getByText("Over 2 cabinets")).toBeVisible();
    await expect(drawn(page, "worktop")).toHaveCount(1);

    const left = editor(page).getByRole("textbox", { name: "Left" });
    await left.fill("50");
    await left.press("Enter");
    await expect(editor(page).getByText(/4[’',  ]?850/)).toBeVisible();
    const thickness = editor(page).getByRole("textbox", { name: "Thickness" });
    await thickness.fill("60");
    await thickness.press("Enter");
    await saved(app, /worktop.*thickness\W+60\W/);

    await page.reload();
    await expect(drawn(page, "worktop")).toHaveCount(1);
    // A click on it in the front view selects it, and Delete removes it.
    await drawn(page, "worktop").click();
    await expect(editor(page).getByRole("textbox", { name: "Thickness" })).toHaveValue("60");
    await expect(editor(page).getByRole("textbox", { name: "Left" })).toHaveValue("50");
    await page.keyboard.press("Delete");
    await expect(drawn(page, "worktop")).toHaveCount(0);
    await undo(page);
    await expect(drawn(page, "worktop")).toHaveCount(1);
  });

  test("is made shorter, cut in two, joined again and deleted", async ({ page }) => {
    await page.keyboard.press("Shift+W");
    await expect(editor(page).getByText("Over 2 cabinets")).toBeVisible();
    await choose(page, "To", /^1 · /);
    await expect(editor(page).getByText("Over 1 cabinet")).toBeVisible();
    await undo(page);
    await choose(page, "Cut after", /^1 · /);
    await expect(drawn(page, "worktop")).toHaveCount(2);
    await editor(page).getByRole("button", { name: "Join with the next one" }).click();
    await expect(drawn(page, "worktop")).toHaveCount(1);
    await editor(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(drawn(page, "worktop")).toHaveCount(0);
    await expect(pieces(page).getByRole("button", { name: "Add a worktop" })).toBeVisible();
  });

  test("takes a board of its own", async ({ page }) => {
    await page.keyboard.press("Shift+W");
    const board = editor(page).getByRole("combobox", { name: "Board" });
    await expect(board).toHaveText(/^As the fronts/);
    await board.click();
    const option = page.getByRole("option").nth(1);
    const name = (await option.innerText()).trim();
    await option.click();
    await expect(board).toHaveText(name);
  });
});

test.describe("Plinth front", () => {
  test.beforeEach(async ({ app, page }) => {
    await twoCabinets(app);
    await pieces(page).getByRole("button", { name: "Plinth front", exact: true }).click();
    await expect(editor(page).getByText("Under 2 cabinets")).toBeVisible();
  });

  test("is cut in two, joined again and made shorter, kept after a reload", async ({ app, page }) => {
    await choose(page, "Cut after", /^1 · /);
    await expect(drawn(page, "plinth-")).toHaveCount(2);
    await editor(page).getByRole("button", { name: "Join with the next one" }).click();
    await expect(drawn(page, "plinth-")).toHaveCount(1);
    await choose(page, "From", /^2 · /);
    await expect(editor(page).getByText("Under 1 cabinet")).toBeVisible();
    await saved(app, /front\W+false/);
    await page.reload();
    await expect(drawn(page, "plinth-")).toHaveCount(1);
    await drawn(page, "plinth-").click();
    await expect(editor(page).getByText("Under 1 cabinet")).toBeVisible();
  });

  test("asks what the cabinets stand on when it is deleted, and is put back", async ({ page }) => {
    const total = page.getByRole("region", { name: "2D" }).getByText(/^2[’',  ]?000$/);
    const dialog = page.getByRole("dialog", { name: "Delete the plinth front" });
    await page.keyboard.press("Delete");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(drawn(page, "plinth-")).toHaveCount(1);

    // The height stays.
    await editor(page).getByRole("button", { name: "Delete", exact: true }).click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(drawn(page, "plinth-")).toHaveCount(0);
    await expect(total.first()).toBeVisible();
    await pieces(page).getByRole("button", { name: "Add a plinth front" }).click();
    await expect(drawn(page, "plinth-")).toHaveCount(1);

    // Down to the floor: the unit gets lower.
    await page.keyboard.press("Delete");
    await dialog.getByRole("radio", { name: "Down to the floor" }).click();
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(drawn(page, "plinth-")).toHaveCount(0);
    await expect(total).toHaveCount(0);
    await expect(pieces(page).getByRole("button", { name: /plinth/i })).toHaveCount(0);
    await undo(page);
    await expect(drawn(page, "plinth-")).toHaveCount(1);
    await expect(total.first()).toBeVisible();
  });
});
