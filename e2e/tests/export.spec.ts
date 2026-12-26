import { inflateSync } from "node:zlib";
import { downloadBytes, downloadText, expect, test } from "./fixtures";

const SLUG = "living-room-wall-unit";

/** The lines of text written in a PDF of the app (pdf-lib: compressed streams, hexadecimal strings). */
function pdfText(bytes: Buffer): string[] {
  const out: string[] = [];
  for (let at = bytes.indexOf("stream\n"); at >= 0; at = bytes.indexOf("stream\n", at + 1)) {
    try {
      const content = inflateSync(bytes.subarray(at + 7)).toString("latin1");
      for (const m of content.matchAll(/<([0-9A-F]+)> Tj/gi)) out.push(Buffer.from(m[1]!, "hex").toString("latin1"));
    } catch {
      // Not a compressed stream (the end of one, an image).
    }
  }
  return out;
}

test.describe("Exports of the sample project", () => {
  test.beforeEach(async ({ app }) => {
    await app.openSample();
  });

  test("the Export menu offers only the workshop's formats", async ({ page }) => {
    await page.getByRole("button", { name: "Export", exact: true }).click();
    const items = page.getByRole("menu", { name: "Export" }).getByRole("menuitem");
    await expect(items).toHaveCount(5);
    await expect(page.getByRole("menuitem", { name: /MPR|CIX|DXF|glTF/ })).toHaveCount(0);
  });

  test("client sheet as PDF", async ({ app }) => {
    const file = await app.exportItem(/^Client sheet · PDF/);
    expect(file.suggestedFilename()).toBe(`${SLUG}-client-sheet.pdf`);
    const bytes = await downloadBytes(file);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(bytes);
    for (const caption of ["Front view, dimensions in mm", "Section through Wall unit", "Top view"]) expect(text).toContain(caption);
  });

  test("cut list as CSV, with the semicolon and point of the settings", async ({ app }) => {
    const file = await app.exportItem("Cut list · CSV");
    expect(file.suggestedFilename()).toBe(`${SLUG}-cut-list.csv`);
    const csv = await downloadText(file);
    expect(csv).toContain("Part;Role;Cabinet;Board;");
    expect(csv).toMatch(/^P01;Side;c1 · Wall unit;W1000-19;Premium white;19\.0;1920\.0;420\.0;2;/m);
  });

  test("cut list as Excel", async ({ app }) => {
    const file = await app.exportItem("Cut list · Excel");
    expect(file.suggestedFilename()).toBe(`${SLUG}-cut-list.xlsx`);
    expect((await downloadBytes(file)).subarray(0, 2).toString()).toBe("PK");
  });

  test("3D model as STEP: one solid per piece", async ({ app }) => {
    const file = await app.exportItem("3D model · STEP");
    expect(file.suggestedFilename()).toBe(`${SLUG}-3d-model.step`);
    const step = await downloadText(file);
    expect(step.startsWith("ISO-10303-21;")).toBe(true);
    expect(step).toContain("AUTOMOTIVE_DESIGN"); // AP214
    expect(step.match(/MANIFOLD_SOLID_BREP\(/g)?.length).toBe(41);
    expect(step).not.toContain("NEXT_ASSEMBLY_USAGE_OCCURRENCE");
  });

  test("cutting plan as PDF", async ({ app, page }) => {
    test.slow(); // the sheets are optimised in a worker: slow when every test runs at once
    await page.getByRole("button", { name: "Export", exact: true }).click();
    // Enabled once the sheets are optimised.
    const item = page.getByRole("menuitem", { name: "Cutting plan · PDF" });
    await expect(item).toBeEnabled({ timeout: 90_000 });
    const downloading = page.waitForEvent("download");
    await item.click();
    const file = await downloading;
    void app;
    expect(file.suggestedFilename()).toBe(`${SLUG}-cutting-plan.pdf`);
    expect((await downloadBytes(file)).subarray(0, 5).toString()).toBe("%PDF-");
  });

  test("the CSV follows the comma settings", async ({ app, page }) => {
    const settings = await app.overlayTabFromProject("Settings");
    await settings.getByRole("radiogroup", { name: "Separator" }).getByRole("radio", { name: /Comma/ }).click();
    await settings.getByRole("radiogroup", { name: "Decimal mark" }).getByRole("radio", { name: /Comma/ }).click();
    await page.keyboard.press("Escape");
    const csv = await downloadText(await app.exportItem("Cut list · CSV"));
    expect(csv).toMatch(/^P01,Side,c1 · Wall unit,W1000-19,Premium white,"19,0","1920,0","420,0",2,/m);
  });
});
