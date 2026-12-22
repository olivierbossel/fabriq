import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const view2d = (page: Page) => page.getByRole("region", { name: "2D" });
const shown = (page: Page) => view2d(page).getByRole("combobox", { name: "Cabinet" });
const bar = (page: Page) => page.getByRole("group", { name: "Piece", exact: true });
const choice = (page: Page, name: string) => editor(page).getByRole("radio", { name, exact: true });
const worktop = (page: Page) => view2d(page).locator('[data-source^="@unit/worktop"]');

/**
 * The sample cabinet (420 deep) and a copy beside it, under one worktop.
 * The worktop runs from the frontmost front to the deepest back: its width shows how the two stand in depth.
 */
async function twoUnderAWorktop(app: App) {
  const { page } = app;
  await app.openSample();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
  await page.keyboard.press("Shift+W");
  await expect(editor(page).getByText("Over 2 cabinets")).toBeVisible();
}

/** The width of the worktop, as the bar of the selected piece shows it. */
async function worktopWidth(page: Page) {
  await worktop(page).first().click();
  await expect(bar(page)).toContainText("Worktop");
  return Number(/× ([\d’' .,]+)/.exec(await bar(page).innerText())![1]!.replace(/[^\d.]/g, ""));
}

/** Selects the second cabinet and opens its dimensions. */
async function second(page: Page) {
  await shown(page).click();
  await page.getByRole("option", { name: /^2 · / }).click();
  // Back from the worktop chosen to read its width, or from the dimensions: the panel of the cabinet shown.
  const back = editor(page).getByRole("button", { name: "Back", exact: true });
  const dimensions = editor(page).getByRole("button", { name: /^Dimensions / });
  await expect(async () => {
    if (await back.isVisible()) await back.click();
    await expect(dimensions).toBeVisible({ timeout: 1000 });
  }).toPass();
  await editor(page).getByRole("button", { name: /^Dimensions / }).click();
}

async function depth(page: Page, mm: number) {
  const field = editor(page).getByRole("combobox", { name: "Depth", exact: true });
  await field.fill(String(mm));
  await field.press("Enter");
}

test.describe("Position in depth", () => {
  test.beforeEach(async ({ app }) => twoUnderAWorktop(app));

  test("set back, back flush through a depth change, front flush; undo, redo, kept after a reload", async ({ app, page }) => {
    const flush = await worktopWidth(page);
    await second(page);
    await depth(page, 300);
    await expect(choice(page, "Front flush")).toHaveAttribute("aria-checked", "true");
    expect(await worktopWidth(page)).toBe(flush);

    // Set back by 200: its back 80 mm behind the other one's.
    await second(page);
    await choice(page, "Set back").click();
    const by = editor(page).getByRole("combobox", { name: "Set back by" }).or(editor(page).getByRole("textbox", { name: "Set back by" })).first();
    await by.fill("200");
    await by.press("Enter");
    await expect.poll(() => worktopWidth(page)).toBe(flush + 80);

    // Back flush: against the wall, and still there when it gets deeper.
    await second(page);
    await choice(page, "Back flush").click();
    await expect(choice(page, "Back flush")).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => worktopWidth(page)).toBe(flush);
    await second(page);
    await depth(page, 350);
    await expect(choice(page, "Back flush")).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => worktopWidth(page)).toBe(flush);

    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => worktopWidth(page)).toBe(flush + 80);
    await page.getByRole("button", { name: "Redo" }).click();
    await expect.poll(() => worktopWidth(page)).toBe(flush);

    await app.save();
    await page.reload();
    await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
    await second(page);
    await expect(choice(page, "Back flush")).toHaveAttribute("aria-checked", "true");

    // Front flush: its front on the line again, its back well in front of the other one's.
    await choice(page, "Front flush").click();
    await expect(choice(page, "Front flush")).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => worktopWidth(page)).toBe(flush);
  });

  test("every floor cabinet back flush from the right-click menu", async ({ page }) => {
    const flush = await worktopWidth(page);
    await second(page);
    await depth(page, 300);
    await expect.poll(() => worktopWidth(page)).toBe(flush);
    const box = (await view2d(page).locator("[data-opening]").first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
    await page.getByRole("menuitem", { name: /^Cabinet / }).press("ArrowRight");
    const line = page.getByRole("menuitem", { name: "Position in depth", exact: true });
    await line.hover();
    await line.press("ArrowRight");
    await page.getByRole("menuitem", { name: "Every floor cabinet back flush" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    // Both backs against the wall: the worktop is as deep, and the second one says so.
    await expect.poll(() => worktopWidth(page)).toBe(flush);
    await second(page);
    await expect(choice(page, "Back flush")).toHaveAttribute("aria-checked", "true");
  });
});
