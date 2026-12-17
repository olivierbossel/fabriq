import { expect, test } from "./fixtures";
import { connectShare, placed, withFolders } from "./folders.fake";

type Page = import("@playwright/test").Page;

const toggle = (page: Page) => page.getByRole("button", { name: "Textures", exact: true });
const drawing = (page: Page) => page.getByRole("img", { name: /^Front (elevation, |view of the whole furniture)/ });
/** The doors of the drawing, with what they are filled with and the way their grain is seen. */
const doors = (page: Page, filled: string) => drawing(page).locator(`g[data-source*="/door"] [data-fill="${filled}"]`);
const picker = (page: Page) => page.getByRole("dialog", { name: /^Choose texture/ });
const show = (page: Page, what: "3D" | "Parts") => page.getByRole("radiogroup", { name: "Preview" }).getByRole("radio", { name: what }).click();
const line = (page: Page, role: string) => page.getByRole("row", { name: new RegExp(`^P\\d+ ${role}`) }).first();

async function dressDoors(page: Page, texture: string) {
  await show(page, "Parts");
  await line(page, "Door").getByRole("button", { name: /^Texture of these pieces/ }).click();
  await picker(page).getByRole("radio", { name: texture }).click();
  await picker(page).getByRole("button", { name: "Apply" }).click();
  await expect(picker(page)).toBeHidden();
}

test.describe("Textures on the drawings", () => {
  test("in Design: grain lines, a texture, its direction turned and undone, off again", async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("tab", { name: "Fronts" }).click();
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(drawing(page).locator("[data-fill]")).toHaveCount(0);

    // A board with a grain and no image: lines along it, and an arrow.
    await toggle(page).click();
    await expect(doors(page, "lines").first()).toHaveAttribute("data-grain", "vertical");
    await expect(drawing(page).locator('g[data-source*="/door"] [data-arrow="vertical"]').first()).toBeAttached();
    // A plain board has neither.
    await expect(drawing(page).locator('[data-source$="/sideL"]')).toHaveAttribute("data-fill", "plain");

    await dressDoors(page, "Oak veneer");
    await expect(doors(page, "texture").first()).toHaveAttribute("data-grain", "vertical");

    await line(page, "Door").getByRole("button", { name: /^Turn grain/ }).click();
    await expect(doors(page, "texture").first()).toHaveAttribute("data-grain", "horizontal");
    await expect(drawing(page).locator('g[data-source*="/door"] [data-arrow="horizontal"]').first()).toBeAttached();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(doors(page, "texture").first()).toHaveAttribute("data-grain", "vertical");

    // Back tab: the backs too.
    await page.getByRole("tab", { name: "Back" }).click();
    await expect(drawing(page).locator("[data-fill]").first()).toBeAttached();

    await page.keyboard.press("t");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(drawing(page).locator("[data-fill]")).toHaveCount(0);
  });

  test("the key leaves text fields alone; the palette and the right-click menu have it too", async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("complementary", { name: "Editor" }).getByRole("button", { name: /^Dimensions / }).click();
    await page.getByRole("textbox", { name: "Height" }).press("t");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await app.command("Textures and grain");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    const box = (await drawing(page).boundingBox())!;
    await page.mouse.click(box.x + 4, box.y + 4, { button: "right" });
    await page.getByRole("menuitem", { name: "View", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Textures and grain/ }).click();
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("the same setting in Build and on the cutting plan, kept after a reload", async ({ app, page }) => {
    await app.openSample();
    await dressDoors(page, "Walnut veneer");
    await expect(page.getByRole("img", { name: "Grain upright in the furniture" })).toHaveCount(0);
    await page.keyboard.press("t");
    await expect(line(page, "Door").getByRole("img", { name: "Grain upright in the furniture" })).toBeVisible();
    await line(page, "Door").getByRole("button", { name: /^Turn grain/ }).click();
    await expect(line(page, "Door").getByRole("img", { name: "Grain across the furniture" })).toBeVisible();
    await page.waitForTimeout(1200); // autosave runs about 700 ms after a valid change

    await page.reload();
    await app.step("Build");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(doors(page, "texture").first()).toHaveAttribute("data-grain", "horizontal");
    await page.getByRole("radio", { name: "Sheets" }).click();
    const sheets = page.getByRole("region", { name: /Walnut veneer/ });
    await expect(sheets.locator('[data-fill="texture"]').first()).toBeVisible({ timeout: 30_000 });
    await expect(sheets.locator('[data-arrow="horizontal"]').first()).toBeAttached();
    await expect(page.getByRole("region", { name: /Premium white$/ }).locator("[data-arrow]")).toHaveCount(0);

    await toggle(page).click();
    await expect(page.getByRole("region", { name: /^Cutting plan/ }).locator('[data-fill]')).toHaveCount(0);
  });

  test("a texture of the library, at its real size", async ({ app, page }) => {
    await withFolders(page, { "Egger/H1180_ST37_2800x2070mm.jpg": "#a97c50" });
    await placed(page);
    await app.launch();
    await connectShare(app, page);
    await app.overlayTab("Projects");
    await app.openProject();
    await page.getByRole("tab", { name: "Fronts" }).click();
    await show(page, "Parts");
    await line(page, "Door").getByRole("button", { name: /^Texture of these pieces/ }).click();
    await picker(page).getByRole("searchbox").fill("h1180");
    await picker(page).getByRole("radio", { name: /H1180/ }).click();
    await expect(picker(page).getByRole("textbox", { name: "Width" })).toHaveValue("2800");
    await picker(page).getByRole("button", { name: "Apply" }).click();
    await expect(picker(page)).toBeHidden();
    await toggle(page).click();
    await expect(doors(page, "texture").first()).toBeVisible();
    // At scale: the plinth is 2400 mm long on the drawing, one image 2800 mm.
    const plinth = (await drawing(page).locator('[data-source^="@unit/"]').first().boundingBox())!;
    const image = drawing(page).locator("pattern image").first();
    expect(Number(await image.getAttribute("width")) / plinth.width).toBeCloseTo(2800 / 2400, 1);
    expect(Number(await image.getAttribute("width")) / Number(await image.getAttribute("height"))).toBeCloseTo(2800 / 2070, 2);
  });
});
