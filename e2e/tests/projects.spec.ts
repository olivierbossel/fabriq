import { downloadBytes, expect, SAMPLE, test } from "./fixtures";

test.describe("Projects", () => {
  test("first launch shows the Projects panel with the sample project", async ({ app, page }) => {
    await app.launch();
    await expect(page.getByRole("tab", { name: "Projects" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: `Open ${SAMPLE}` })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(SAMPLE) })).toContainText("Sample project");
  });

  test("opening the sample project lands on Design", async ({ app, page }) => {
    await app.openSample();
    await expect(app.panels).toBeHidden();
    await expect(page.getByRole("radio", { name: "Design" })).toBeChecked();
    await expect(page.getByRole("img", { name: /^Front elevation, 2400 by 2000 millimetres/ })).toBeVisible();
  });

  test("creates a project, which is listed and kept after a reload", async ({ app, page }) => {
    await app.launch();
    await app.createProject("Kitchen Rossi", "Famille Rossi");
    await expect(page.getByRole("heading", { level: 1, name: "Kitchen Rossi" })).toBeVisible();

    await expect.poll(async () => JSON.stringify(await app.storage("timbr.projects"))).toContain("Kitchen Rossi");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Kitchen Rossi" })).toBeVisible(); // reopened
    await app.command("Projects");
    await expect(app.panels.getByRole("button", { name: "Open Kitchen Rossi" })).toBeVisible();
    await expect(app.panels.getByRole("row").filter({ hasText: "Kitchen Rossi" })).toContainText("Famille Rossi");
    await expect(page.getByRole("button", { name: `Open ${SAMPLE}` })).toBeVisible();
  });

  test("a project needs a name", async ({ app, page }) => {
    await app.launch();
    await page.getByRole("button", { name: "New project" }).first().click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(dialog).toBeVisible();
  });

  test("a name is given once: refused when creating and renaming, whatever the capitals, with the way to that project", async ({ app, page }) => {
    await app.launch();
    await page.getByRole("button", { name: "New project" }).first().click();
    const creating = page.getByRole("dialog", { name: "New project" });
    await creating.getByRole("textbox", { name: "Name" }).fill(`  ${SAMPLE.toUpperCase()} `);
    await expect(creating.getByRole("alert")).toHaveText("A project with this name already exists.");
    await expect(creating.getByRole("button", { name: "Create project" })).toBeDisabled();
    await creating.getByRole("textbox", { name: "Name" }).fill("Garage");
    await expect(creating.getByRole("alert")).toHaveCount(0);
    await creating.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Garage" })).toBeVisible();

    await app.command("Projects");
    await page.getByRole("button", { name: "Actions for Garage" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const editing = page.getByRole("dialog", { name: "Edit project" });
    await expect(editing.getByRole("alert")).toHaveCount(0); // its own name
    await editing.getByRole("textbox", { name: "Name" }).fill(SAMPLE);
    await expect(editing.getByRole("button", { name: "Save" })).toBeDisabled();
    await editing.getByRole("button", { name: "Open it" }).click();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
  });

  test("duplicates get a name of their own", async ({ app, page }) => {
    await app.launch();
    for (const name of [`${SAMPLE} (copy)`, `${SAMPLE} (copy 2)`]) {
      await page.getByRole("button", { name: `Actions for ${SAMPLE}`, exact: true }).click();
      await page.getByRole("menuitem", { name: "Duplicate" }).click();
      await expect(page.getByRole("button", { name: `Open ${name}`, exact: true })).toBeVisible();
      await expect(page.getByRole("menu")).toHaveCount(0); // closed, so that the next click opens it
    }
    await expect(page.getByText("Same name")).toHaveCount(0);
  });

  test("edits a project's name and customer from its row", async ({ app, page }) => {
    await app.launch();
    await page.getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Name" }).fill("Wall unit Meier");
    await dialog.getByRole("textbox", { name: "Customer" }).fill("Meier AG");
    await dialog.getByRole("button", { name: /Save|Done|Apply/ }).click();
    await expect(page.getByRole("row", { name: /Wall unit Meier/ })).toContainText("Meier AG");
  });

  test("duplicates and deletes a project", async ({ app, page }) => {
    await app.launch();
    await page.getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    const rows = page.getByRole("button", { name: /^Open / });
    await expect(rows).toHaveCount(2);

    const copy = (await rows.allInnerTexts()).find((t) => t !== SAMPLE)!;
    await page.getByRole("button", { name: `Actions for ${copy}` }).click();
    await page.getByRole("menu", { name: `Actions for ${copy}` }).getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Delete/ }).click();
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole("button", { name: `Open ${SAMPLE}` })).toBeVisible();
  });

  test("downloads the project as a .timbr file and opens it again", async ({ app, page }) => {
    await app.openSample();
    const downloading = page.waitForEvent("download");
    await app.command("Download");
    const file = await downloading;
    expect(file.suggestedFilename()).toMatch(/\.timbr$/);
    const bytes = await downloadBytes(file);
    expect(bytes.subarray(0, 2).toString()).toBe("PK"); // a zip archive

    // Open… in the browser preview asks for a file.
    await app.command("Projects");
    const choosing = page.waitForEvent("filechooser");
    await app.panels.getByRole("button", { name: "Open…" }).click();
    await (await choosing).setFiles({ name: file.suggestedFilename(), mimeType: "application/zip", buffer: bytes });
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Steps" })).toBeVisible();
  });

  test("closes the project back to the Projects panel", async ({ app, page }) => {
    await app.openSample();
    await app.command("Close project");
    await expect(app.panels).toBeVisible();
    await expect(page.getByRole("tab", { name: "Projects" })).toHaveAttribute("aria-selected", "true");
  });

  test("the project title menu reopens the Projects list", async ({ app, page }) => {
    await app.openSample();
    await page.getByRole("heading", { level: 1 }).getByRole("button").click();
    await expect(page.getByRole("menu").or(app.panels)).toBeVisible();
  });
});
