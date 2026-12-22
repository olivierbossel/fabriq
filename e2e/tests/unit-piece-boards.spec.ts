import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

const drawn = (page: Page, id: string) => page.getByRole("region", { name: "2D" }).locator(`[data-source^="@unit/${id}"]`);
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const pieces = (page: Page) => editor(page).getByRole("group", { name: "Pieces of the unit" });
const bar = (page: Page) => page.getByRole("group", { name: "Piece", exact: true });
const pane = (page: Page, name: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name }).click();
/** The editor's parts list lines of a role. */
const lines = (page: Page, role: string) => page.getByRole("row", { name: new RegExp(`^P\\d+ ${role}`) });

async function board(page: Page, option: RegExp) {
  await editor(page).getByRole("combobox", { name: "Board", exact: true }).click();
  await page.getByRole("option", { name: option }).click();
}

test.describe("The panel of the pieces of the unit", () => {
  test.beforeEach(async ({ app, page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await app.openSample();
  });

  test("a white filler under oak fronts, from its side panel; undo, redo, kept after a reload, then as the fronts again", async ({ app, page }) => {
    await pieces(page).getByRole("button", { name: "Add a filler" }).click();
    await expect(editor(page).getByRole("heading", { name: "Filler" })).toBeVisible();
    await expect(editor(page).getByRole("combobox", { name: "Board", exact: true })).toHaveText(/^As the fronts/);
    await board(page, /^Premium white/);
    await pane(page, "Parts");
    await expect(lines(page, "Filler")).toContainText("W1000");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(lines(page, "Filler")).toContainText("H1145");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(lines(page, "Filler")).toContainText("W1000");

    await app.save();
    await page.reload();
    await pane(page, "Parts");
    await expect(lines(page, "Filler")).toContainText("W1000");

    await drawn(page, "filler").first().click();
    await expect(editor(page).getByRole("heading", { name: "Filler" })).toBeVisible();
    await board(page, /^As the fronts/);
    await expect(lines(page, "Filler")).toContainText("H1145");
  });

  test("the plinth front in oak from the piece bar; the rear plinth board stays on the carcass board", async ({ page }) => {
    await drawn(page, "plinth-").first().click();
    await expect(bar(page)).toContainText("Plinth");
    await bar(page).getByRole("button", { name: "Panel…" }).click();
    const dialog = page.getByRole("dialog", { name: /^Panel · Plinth front/ });
    await dialog.getByRole("radio", { name: /Bardolino oak/ }).click();
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(editor(page).getByRole("combobox", { name: "Board", exact: true })).toHaveText("Bardolino oak");
    await pane(page, "Parts");
    await expect(lines(page, "Plinth").filter({ hasText: "W1000" })).toHaveCount(1);
    await expect(lines(page, "Plinth").filter({ hasText: "H1145" })).toHaveCount(1);
  });
});
