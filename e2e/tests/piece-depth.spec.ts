import { expect, test, type App } from "./fixtures";

type Page = import("@playwright/test").Page;

const region = (page: Page) => page.getByRole("region", { name: "2D" });
const drawn = (page: Page, id: string) => region(page).locator(`[data-source^="@unit/${id}"]`);
const editor = (page: Page) => page.getByRole("complementary", { name: "Editor" });
const choice = (page: Page, name: string) => editor(page).getByRole("group", { name: "Position in depth" }).getByRole("radio", { name, exact: true });
const by = (page: Page) => editor(page).getByRole("textbox", { name: "Set back by" });
const pane = (page: Page, name: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name }).click();
/** The editor's parts list line of a role. */
const line = (page: Page, role: string) => page.getByRole("row", { name: new RegExp(`^P\\d+ ${role}`) }).first();

/** Two base units with doors on a 100 mm plinth, a fascia over them and a filler at their right. */
async function unit(app: App) {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 1000 });
  await app.openSample();
  await page.evaluate(() => {
    const box = (id: string) => ({ id, width: 600, height: 870, depth: 560, base: { kind: "plinth", height: 100, setback: 40 }, columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" } } }] });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [box("a"), box("b")];
      design.meubles[0].trims = [{ id: "fascia", kind: "fascia", from: "a", to: "b", height: 120 }, { id: "filler", kind: "filler", cabinet: "b", side: "right", width: 50 }];
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(drawn(page, "plinth-")).toHaveCount(1);
}

test.describe("The place of the pieces of the unit in depth", () => {
  test.beforeEach(async ({ app }) => unit(app));

  test("a plinth front with the fronts is cut lower by the gap between doors; undo, redo, kept after a reload, then set back", async ({ app, page }) => {
    await drawn(page, "plinth-").click();
    await expect(choice(page, "Set back")).toBeChecked();
    await expect(by(page)).toHaveValue("40");
    await pane(page, "Parts");
    await expect(line(page, "Plinth")).toContainText("100");
    await choice(page, "With the fronts").click();
    await expect(line(page, "Plinth")).toContainText("97");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(line(page, "Plinth")).toContainText("100");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(line(page, "Plinth")).toContainText("97");

    await app.save();
    await page.reload();
    await drawn(page, "plinth-").click();
    await expect(choice(page, "With the fronts")).toBeChecked();
    // The height asked for is not the height cut.
    await expect(editor(page).getByRole("textbox", { name: "Height" })).toHaveValue("100");
    await choice(page, "Set back").click();
    await by(page).fill("60");
    await by(page).press("Enter");
    await pane(page, "Parts");
    await expect(line(page, "Plinth")).toContainText("100");
    await expect(by(page)).toHaveValue("60");
  });

  test("a fascia and a filler, from the right-click menu", async ({ page }) => {
    const put = async (id: string, name: string) => {
      await drawn(page, id).click({ button: "right" });
      const sub = page.getByRole("menuitem", { name: "Position in depth", exact: true });
      await sub.hover();
      await sub.press("ArrowRight");
      await page.getByRole("menu").last().getByText(name, { exact: true }).click();
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(choice(page, name)).toBeChecked();
    };
    await put("fascia", "With the fronts");
    await pane(page, "Parts");
    await expect(line(page, "Fascia")).toContainText("117");
    await put("filler", "With the carcass");
    await put("filler", "Set back");
    await expect(by(page)).toHaveValue("30");
  });

  test("by the handle in 3D: dragged forward it snaps to the fronts, Escape puts it back, one undo step; by key; kept after a reload", async ({ app, page }) => {
    await drawn(page, "plinth-").click();
    const handle = page.getByRole("slider", { name: "Depth position of Plinth front" });
    const depth = async () => Number(await handle.getAttribute("aria-valuenow"));
    await expect(handle).toHaveAttribute("aria-valuenow", "40");
    /** Presses the handle and pulls it down the screen, towards the viewer, until `done`. */
    const pull = async (done: () => Promise<boolean>) => {
      const b = (await handle.boundingBox())!;
      const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let k = 1; k <= 150; k++) {
        await page.mouse.move(x, y + k);
        if (await done()) return;
      }
      throw new Error(`never met, at ${await depth()}`);
    };
    await pull(async () => (await depth()) < 35);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(handle).toHaveAttribute("aria-valuenow", "40");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

    await pull(async () => (await handle.getAttribute("aria-valuetext")) === "With the fronts");
    await expect(page.locator("[data-live]").getByText("With the fronts")).toBeVisible();
    await page.mouse.up();
    await expect(choice(page, "With the fronts")).toBeChecked();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(handle).toHaveAttribute("aria-valuenow", "40");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

    await handle.focus();
    await page.keyboard.press("ArrowUp");
    await expect(handle).toHaveAttribute("aria-valuenow", "41");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(by(page)).toHaveValue("31");
    await app.save();
    await page.reload();
    await drawn(page, "plinth-").click();
    await expect(handle).toHaveAttribute("aria-valuenow", "31");
    await page.screenshot({ path: process.env.SHOT ?? test.info().outputPath("grip.png") });
  });
});
