import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** The sample's main board: two sheets with a recut, a third one without. */
const board = (page: Page) => page.getByRole("region", { name: /^Cutting plan, \d+ sheets/ }).getByRole("region", { name: /^W1000 ST9 · Premium white/ }).locator("header");
const sawing = (page: Page) => page.getByRole("button", { name: /^Sawing/ });
const option = (page: Page, group: string, name: string | RegExp) => page.getByRole("menu").getByRole("group", { name: group }).getByRole("menuitemradio", { name, exact: true });
async function choose(page: Page, group: "Maximum recuts" | "Priority", name: string | RegExp) {
  await sawing(page).click();
  await option(page, group, name).click();
  // The menu stays open, to see the plan change behind it.
  await expect(option(page, group, name)).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

test.describe("How the sheets are cut", () => {
  test.slow(); // the sheets are optimised in a worker: slow when every test runs at once

  test("a project's own recut limit and priority: what they change, undo, kept after a reload, back to the workshop's", async ({ app, page }) => {
    await app.openSample();
    await app.step("Build");
    const sheets = page.getByRole("radiogroup", { name: "Drawing view" }).getByRole("radio", { name: "Sheets" });
    await sheets.click();
    // The workshop's limit, 1 recut: what the sample needs with it, to compare with.
    await expect(board(page)).toContainText(/\d+ sheets( \(\+\d+ sheets? because of the recut limit\))? · \d+ cuts · 1 recut ·/, { timeout: 60_000 });
    const workshop = (await board(page).textContent())!;
    const count = (text: string) => Number(/(\d+) sheets/.exec(text)![1]);

    await choose(page, "Maximum recuts", "No recut");
    await expect(board(page)).toContainText(/\d+ sheets \(\+\d+ sheets? because of the recut limit\) · \d+ cuts · \d+\s%/);
    await expect(sawing(page)).toHaveAccessibleName("Sawing · No recut");
    const none = (await board(page).textContent())!;
    // Without any recut, another plan, which costs sheets.
    expect(none).not.toBe(workshop);

    await page.keyboard.press("ControlOrMeta+z");
    await expect(board(page)).toHaveText(workshop);
    await expect(sawing(page)).toHaveAccessibleName("Sawing");
    await expect(page.getByRole("button", { name: "Redo", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(board(page)).toHaveText(none);

    // By keyboard too.
    await sawing(page).focus();
    await page.keyboard.press("Enter");
    await option(page, "Priority", "Simpler sawing").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(sawing(page)).toHaveAccessibleName("Sawing · No recut · Simpler sawing");

    await app.save();
    await page.reload();
    await sheets.click();
    await expect(sawing(page)).toHaveAccessibleName("Sawing · No recut · Simpler sawing");
    await expect(board(page)).toContainText(`${count(none)} sheets`, { timeout: 60_000 });

    await choose(page, "Maximum recuts", "Workshop default · 1 recut");
    await choose(page, "Priority", "Workshop default · Less waste");
    await expect(sawing(page)).toHaveAccessibleName("Sawing");
    await expect(board(page)).toHaveText(workshop);
  });

  test("the workshop's defaults on its saw, followed by a project", async ({ app, page }) => {
    await app.openSample();
    const profile = await app.overlayTabFromProject("Profile");
    await profile.getByRole("row", { name: "Select saw" }).click();
    await expect(profile.getByRole("combobox", { name: "Maximum recuts" })).toHaveText("1 recut");
    await profile.getByRole("combobox", { name: "Maximum recuts" }).click();
    await page.getByRole("option", { name: "No recut" }).click();
    await profile.getByRole("combobox", { name: "Priority" }).click();
    await page.getByRole("option", { name: "Simpler sawing" }).click();
    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    await app.step("Build");
    await page.getByRole("radiogroup", { name: "Drawing view" }).getByRole("radio", { name: "Sheets" }).click();
    await expect(board(page)).toContainText("3 sheets", { timeout: 60_000 });
    await sawing(page).click();
    await expect(option(page, "Maximum recuts", "Workshop default · No recut")).toBeChecked();
    await expect(option(page, "Priority", "Workshop default · Simpler sawing")).toBeChecked();
  });
});
