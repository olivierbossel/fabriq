import { downloadText, expect, test } from "./fixtures";

const SECTIONS = ["Machines", "Boards", "Edge bands", "Hardware", "Construction", "Drawing rules", "Values"];

test.describe("Company profile", () => {
  test.beforeEach(async ({ app }) => {
    await app.launch();
  });

  test("shows the workshop's sections only", async ({ app }) => {
    const profile = await app.overlayTab("Profile");
    const nav = profile.getByRole("complementary", { name: "Profile sections" });
    await expect(nav.getByRole("button")).toHaveCount(SECTIONS.length);
    const names = (await nav.getByRole("button").allInnerTexts()).map((t) => t.replace(/\s*\d+$/, "").trim());
    expect(names).toEqual(SECTIONS);
    for (const hidden of ["Workshop", "Machining", "Pricing", "Markets", "Versions", "Changes"]) {
      await expect(nav.getByRole("button", { name: new RegExp(`^${hidden}`) })).toHaveCount(0);
    }
  });

  test("opens every section", async ({ app }) => {
    const profile = await app.overlayTab("Profile");
    for (const section of SECTIONS) {
      await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: new RegExp(`^${section}`) }).click();
      await expect(profile.getByRole("heading", { level: 2, name: section })).toBeVisible();
    }
  });

  test("edits a machine's name, kept after a reload", async ({ app, page }) => {
    let profile = await app.overlayTab("Profile");
    await profile.getByRole("row", { name: "Select saw" }).click();
    await profile.getByRole("textbox", { name: "Name" }).fill("Format saw F45");
    await profile.getByRole("textbox", { name: "Name" }).blur();
    await expect(profile.getByRole("row", { name: "Select saw" })).toContainText("Format saw F45");

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    profile = await app.overlayTab("Profile");
    await expect(profile.getByRole("row", { name: "Select saw" })).toContainText("Format saw F45");
  });

  test("adds and removes a board", async ({ app }) => {
    const profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    const table = profile.getByRole("table", { name: "Boards" });
    const rows = table.getByRole("row", { name: /^Select / });
    const before = await rows.count();
    await profile.getByRole("group", { name: "Boards" }).getByRole("button", { name: "Add", exact: true }).click();
    await expect(rows).toHaveCount(before + 1);
    await profile.getByRole("group", { name: "Boards" }).getByRole("button", { name: "Remove" }).click();
    await expect(rows).toHaveCount(before);
  });

  test("exports the profile as JSON", async ({ app, page }) => {
    await app.overlayTab("Profile");
    const downloading = page.waitForEvent("download");
    await app.panels.getByRole("button", { name: "Export this profile as JSON" }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("profile-atelier-demo.json");
    const json = JSON.parse(await downloadText(file));
    expect(json).toMatchObject({ id: "atelier-demo" });
  });

  test("refuses a file that is not JSON", async ({ app, page }) => {
    await app.overlayTab("Profile");
    const choosing = page.waitForEvent("filechooser");
    await app.panels.getByRole("button", { name: "Import profile from a JSON file" }).click();
    await (await choosing).setFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("not json") });
    await expect(page.getByText("broken.json was not imported")).toBeVisible();
    await expect(page.getByText("The file is not JSON.")).toBeVisible();
  });
});
