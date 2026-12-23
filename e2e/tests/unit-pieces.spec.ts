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

    const left = editor(page).getByRole("textbox", { name: "Left", exact: true });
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
    await expect(editor(page).getByRole("textbox", { name: "Left", exact: true })).toHaveValue("50");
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

test.describe("Filler", () => {
  const add = (page: Page) => pieces(page).getByRole("button", { name: "Add a filler" });

  test("is put on the free side of the cabinet, sized, kept after a reload and deleted", async ({ app, page }) => {
    await twoCabinets(app);
    // The copy, at the right end, is selected.
    await add(page).click();
    await expect(editor(page).getByRole("heading", { name: "Filler" })).toBeVisible();
    await expect(editor(page).getByRole("combobox", { name: "Beside" })).toHaveText(/^2 · /);
    await expect(editor(page).getByRole("radio", { name: "Right" })).toBeChecked();
    const width = editor(page).getByRole("textbox", { name: "Width" });
    await expect(width).toHaveValue("50");
    const [piece, whole] = [(await drawn(page, "filler").boundingBox())!, (await page.getByRole("img", { name: /^Front view of the whole furniture/ }).boundingBox())!];
    expect(piece.x).toBeGreaterThan(whole.x + whole.width / 2);
    await width.fill("80");
    await width.press("Enter");
    await saved(app, /filler.*width\W+80\W/);

    await page.reload();
    await drawn(page, "filler").click();
    await expect(width).toHaveValue("80");
    await page.keyboard.press("Delete");
    await expect(drawn(page, "filler")).toHaveCount(0);
    await undo(page);
    await expect(drawn(page, "filler")).toHaveCount(1);
  });

  test("by key, and none between two cabinets", async ({ app, page }) => {
    await twoCabinets(app);
    await page.keyboard.press("Shift+I");
    await expect(drawn(page, "filler")).toHaveCount(1);
    await undo(page);
    await expect(drawn(page, "filler")).toHaveCount(0);

    await page.keyboard.press("ControlOrMeta+d"); // a third one: the second is between two
    await expect(page.getByRole("img", { name: /^3D view of 3 cabinets/ })).toBeVisible();
    await editor(page).getByRole("combobox", { name: "Cabinet" }).click();
    await page.getByRole("option", { name: /^2 · / }).click();
    await expect(add(page)).toHaveAttribute("aria-disabled", "true");
    await add(page).hover();
    await expect(page.getByRole("tooltip")).toHaveText("This cabinet has a neighbour on each side");
    await page.keyboard.press("Shift+I");
    await expect(drawn(page, "filler")).toHaveCount(0);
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

test.describe("Boards of a cabinet", () => {
  const board = (page: Page, id: string) => page.getByRole("region", { name: "2D" }).locator(`[data-source="c1/${id}"]`);

  test("a side is deleted from the keyboard, with a warning, kept after a reload and put back", async ({ app, page }) => {
    await app.openSample();
    await board(page, "sideL").click();
    await page.keyboard.press("Delete");
    await expect(board(page, "sideL")).toHaveCount(0);
    const removed = editor(page).getByRole("group", { name: "Removed boards" });
    await expect(removed.getByText("Left side")).toBeVisible();
    await expect(removed.getByRole("status")).toHaveText(/does not hold together/);
    await saved(app, /removed\W+sideL/);
    await page.reload();
    await expect(board(page, "bottom")).toBeVisible();
    await expect(board(page, "sideL")).toHaveCount(0);
    await removed.getByRole("button", { name: "Put back: Left side" }).click();
    await expect(board(page, "sideL")).toHaveCount(1);
    await expect(removed).toHaveCount(0);
  });

  test("the bottom is deleted from the bar over the 3D view; undo brings it back", async ({ app, page }) => {
    await app.openSample();
    // Its left end (past the corner's radius handle): a drawer front covers the middle.
    await board(page, "bottom").click({ position: { x: 40, y: 2 } });
    await page.getByRole("group", { name: "Piece" }).getByRole("button", { name: "Delete this piece" }).click();
    await expect(board(page, "bottom")).toHaveCount(0);
    await undo(page);
    await expect(board(page, "bottom")).toHaveCount(1);
  });

  test("an upright is deleted: its two columns become one", async ({ app, page }) => {
    await app.openSample();
    await expect(board(page, "upright2")).toHaveCount(1);
    await board(page, "upright1").click({ position: { x: 1, y: 8 } });
    await editor(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(board(page, "upright2")).toHaveCount(0);
    await expect(board(page, "upright1")).toHaveCount(1);
    await undo(page);
    await expect(board(page, "upright2")).toHaveCount(1);
  });
});

test("a cabinet is deleted from its menu or the keyboard; the last one stays", async ({ app, page }) => {
  await twoCabinets(app);
  const view = page.getByRole("img", { name: /^3D view of 2 cabinets/ });
  // With the whole unit shown, Delete does not touch the cabinets.
  await page.keyboard.press("Delete");
  await expect(view).toBeVisible();
  await editor(page).getByRole("button", { name: "Delete the cabinet" }).click();
  await expect(view).toBeHidden();
  const last = editor(page).getByRole("button", { name: "Delete the cabinet" });
  await expect(last).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Delete");
  await expect(page.getByRole("region", { name: "2D" }).locator('[data-source="c1/sideL"]')).toHaveCount(1);
  await undo(page);
  await expect(view).toBeVisible();
  // Shown alone, the Delete key removes it.
  await page.keyboard.press("]");
  await page.keyboard.press("Delete");
  await expect(view).toBeHidden();
});
