import type { Page } from "@playwright/test";
import { App, expect, SAMPLE, test } from "./fixtures";
import { choose, withDisk, type Disk } from "./disk.fake";
import { placed, withFolders } from "./folders.fake";

const FILE = `/usb/${SAMPLE}.timbr`;
const elevation = (page: Page) => page.getByRole("img", { name: /^Front elevation, / });
const high = (mm: number) => new RegExp(`2400 by ${mm} millimetres`);
const saveButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Save", exact: true });
const bar = (page: Page) => page.getByRole("region", { name: "Outside the workspace" });
const badge = (page: Page) => page.getByRole("main").getByRole("button", { name: "Outside the workspace" });
const same = (page: Page) => page.getByRole("dialog", { name: `${SAMPLE} is also in the workspace` });
const rows = (page: Page) => page.getByRole("row").filter({ hasText: SAMPLE });

async function height(page: Page, mm: number) {
  const editor = page.getByRole("complementary", { name: "Editor" });
  const field = editor.getByRole("combobox", { name: "Height" });
  if (!(await field.isVisible())) await editor.getByRole("button", { name: /^Dimensions / }).click();
  await field.fill(String(mm));
  await field.press("Enter");
  await expect(elevation(page)).toHaveAccessibleName(high(mm));
}

/** File › an item, whatever the file is called. */
async function file(page: Page, item: string) {
  await page.getByRole("button", { name: /^File(: |$)/ }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/** Saves the open project of the workspace in a file outside, from the explanation on. */
async function saveOutside(page: Page, path: string) {
  await choose(page, path);
  await file(page, "Save outside the workspace…");
  await page.getByRole("alertdialog", { name: "Save outside the workspace?" }).getByRole("button", { name: "Choose a place…" }).click();
}

async function openFile(page: Page, path = FILE) {
  await choose(page, path);
  await page.keyboard.press("ControlOrMeta+o");
}

/** The sample at 2000 in the workspace, and at 2100 in a file outside, which is not in the list any more. */
async function fileAside(app: App, page: Page): Promise<Disk> {
  const disk = await withDisk(page);
  await app.openSample();
  await saveOutside(page, "/usb/");
  await expect(bar(page)).toBeVisible();
  await height(page, 2100);
  await app.save();
  await app.command("Projects");
  await rows(page).filter({ hasText: "Outside" }).getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(rows(page)).toHaveCount(1);
  expect([...disk.keys()]).toEqual([FILE]);
  return disk;
}

test.describe("Projects outside the workspace", () => {
  test("saved elsewhere: explained first, a notice with the path, a badge, Save in that file; the workspace's stays as last saved", async ({ app, page }) => {
    const disk = await withDisk(page);
    await app.openSample();
    await height(page, 2100);
    await choose(page, "/usb/");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    const ask = page.getByRole("alertdialog", { name: "Save outside the workspace?" });
    await expect(ask).toContainText("your colleagues don’t see");
    await ask.getByRole("button", { name: "Cancel" }).click();
    expect(disk.size).toBe(0);
    await expect(bar(page)).toHaveCount(0);

    await saveOutside(page, "/usb/");
    await expect(bar(page)).toContainText(FILE);
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("outside.png") });
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    const first = disk.get(FILE)!.data;
    await height(page, 2200);
    await page.waitForTimeout(1000);
    expect(disk.get(FILE)!.data).toBe(first);
    await app.save();
    expect(disk.get(FILE)!.data).not.toBe(first);

    // Folded to a badge, and shown again.
    await bar(page).getByRole("button", { name: "Fold to a badge" }).click();
    await expect(bar(page)).toHaveCount(0);
    await badge(page).click();
    await expect(bar(page)).toBeVisible();

    await page.reload();
    await expect(bar(page)).toContainText(FILE);
    await expect(elevation(page)).toHaveAccessibleName(high(2200));
    await app.command("Projects");
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).filter({ hasText: "Outside" })).toHaveCount(1);
    await page.screenshot({ path: test.info().outputPath("list.png") });
    await rows(page).filter({ hasNotText: "Outside" }).getByRole("button", { name: `Open ${SAMPLE}` }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2000));
    await expect(bar(page)).toHaveCount(0);
  });

  test("a place in the workspace's own folder is refused, another one can be chosen", async ({ app, page }) => {
    const disk = await withDisk(page);
    await withFolders(page, {});
    await placed(page);
    await app.openSample();
    await saveOutside(page, "/Users/anna/Fabriq/projects/mine.timbr");
    const refused = page.getByRole("alertdialog", { name: "This place is in the workspace’s folder" });
    await expect(refused).toBeVisible();
    expect(disk.size).toBe(0);
    await choose(page, "/usb/");
    await refused.getByRole("button", { name: "Choose a place…" }).click();
    await expect(bar(page)).toContainText(FILE);
    expect([...disk.keys()]).toEqual([FILE]);
  });

  test("a file changed elsewhere since it was opened is replaced only when told to", async ({ app, page }) => {
    const disk = await withDisk(page);
    await app.openSample();
    await saveOutside(page, "/usb/");
    await height(page, 2100);
    const theirs = disk.get(FILE)!.data;
    disk.set(FILE, { data: theirs, at: 90_000 });
    await saveButton(page).click();
    const ask = page.getByRole("alertdialog", { name: `${SAMPLE}.timbr was changed elsewhere` });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await expect(saveButton(page)).toBeVisible();
    expect(disk.get(FILE)!.data).toBe(theirs);
    await page.keyboard.press("ControlOrMeta+s");
    await ask.getByRole("button", { name: "Replace" }).click();
    await expect(page.getByRole("main").getByRole("button", { name: "Saved", exact: true })).toBeVisible();
    expect(disk.get(FILE)!.data).not.toBe(theirs);
  });

  test("a file whose project is in the workspace: asks; cancelled, opened separately, then the project updated and saved or discarded", async ({ app, page }) => {
    const disk = await fileAside(app, page);
    const before = disk.get(FILE)!.data;
    await openFile(page);
    await expect(same(page)).toBeVisible();
    await expect(same(page).getByRole("definition")).toHaveCount(2);
    await page.waitForTimeout(300);
    await page.screenshot({ path: test.info().outputPath("same.png") });
    await same(page).getByRole("button", { name: "Cancel" }).click();
    await expect(rows(page)).toHaveCount(1);

    await openFile(page);
    await same(page).getByRole("button", { name: "Open the file separately" }).click();
    await expect(bar(page)).toContainText(FILE);
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await app.command("Projects");
    await expect(rows(page)).toHaveCount(2);
    await rows(page).filter({ hasText: "Outside" }).getByRole("button", { name: `Actions for ${SAMPLE}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(rows(page)).toHaveCount(1);

    // Updated, it has the file's content to save; discarded, what was there.
    await openFile(page);
    await same(page).getByRole("button", { name: "Update the workspace project" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(bar(page)).toHaveCount(0);
    await expect(saveButton(page)).toBeVisible();
    await expect(page.getByText("Unsaved changes recovered")).toHaveCount(0);
    await file(page, "Discard changes…");
    await page.getByRole("alertdialog", { name: "Discard the changes?" }).getByRole("button", { name: "Discard" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2000));

    await openFile(page);
    await same(page).getByRole("button", { name: "Update the workspace project" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await app.save();
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(bar(page)).toHaveCount(0);
    expect(disk.get(FILE)!.data).toBe(before);
  });

  test("added to the workspace: as a new project under another name, or into the one that is there; kept after a reload", async ({ app, page }) => {
    const disk = await withDisk(page);
    await app.openSample();
    await saveOutside(page, "/usb/");
    await height(page, 2100);
    await app.save();
    const before = disk.get(FILE)!.data;
    await bar(page).getByRole("button", { name: "Add to the workspace" }).click();
    await same(page).getByRole("button", { name: "Add as a new project" }).click();
    const naming = page.getByRole("dialog", { name: "Add to the workspace" });
    await expect(naming.getByRole("textbox", { name: "Name" })).toHaveValue(`${SAMPLE} 2`);
    await naming.getByRole("textbox", { name: "Name" }).fill(SAMPLE.toUpperCase());
    await expect(naming.getByRole("alert")).toHaveText("A project with this name already exists.");
    await naming.getByRole("textbox", { name: "Name" }).fill("Wall unit, high");
    await naming.getByRole("button", { name: "Add to the workspace" }).last().click();
    await expect(page.getByRole("heading", { level: 1, name: "Wall unit, high" })).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
    await page.reload();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(bar(page)).toHaveCount(0);
    expect(disk.get(FILE)!.data).toBe(before);

    // The other answer: the project it was made from takes its content.
    await openFile(page);
    await same(page).getByRole("button", { name: "Open the file separately" }).click();
    await bar(page).getByRole("button", { name: "Add to the workspace" }).click();
    await same(page).getByRole("button", { name: "Update the workspace project" }).click();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(bar(page)).toHaveCount(0);
    await app.save();
    await app.command("Projects");
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByRole("row").filter({ hasText: "Outside" })).toHaveCount(0);
  });

  test("a project whose file is gone can be added to the workspace", async ({ app, page }) => {
    const disk = await withDisk(page);
    await app.openSample();
    await saveOutside(page, "/usb/");
    await height(page, 2100);
    await app.save();
    disk.clear();
    await page.reload();
    await expect(page.getByRole("region", { name: "File not found" })).toBeVisible();
    await page.getByRole("button", { name: "Add to the workspace" }).click();
    await same(page).getByRole("button", { name: "Update the workspace project" }).click();
    await expect(elevation(page)).toHaveAccessibleName(high(2100));
    await expect(bar(page)).toHaveCount(0);
  });

  test("a file of the workspace's own folder opens its project", async ({ app, page }) => {
    const shared = new Map<string, string>();
    await withDisk(page);
    await withFolders(page, {}, shared);
    await placed(page);
    await app.launch();
    const own = () => [...shared.keys()].find((k) => k.endsWith(`${SAMPLE}.timbr`));
    await expect.poll(own, { timeout: 30_000 }).toBeTruthy();
    await openFile(page, `/Users/anna/Fabriq/${own()!.replace(/^home\//, "")}`);
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
    await app.command("Projects");
    await expect(rows(page)).toHaveCount(1);
  });

  test("while a colleague has the project open, it cannot be updated from a file; the outside one is never sent", async ({ app, page, browser }) => {
    const shared = new Map<string, string>();
    await withFolders(page, {}, shared);
    await placed(page);
    const disk = await fileAside(app, page);

    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL!, viewport: { width: 1440, height: 900 }, locale: "en-US" });
    const marc = await context.newPage();
    await withFolders(marc, {}, shared, "Marc");
    await withDisk(marc, disk);
    await placed(marc);
    // Without the sample project of a first launch: the one of the workspace only.
    await marc.addInitScript(() => localStorage.getItem("timbr.projects") ?? localStorage.setItem("timbr.projects", JSON.stringify({ schemaVersion: 1, seeded: true, projects: [], quotes: [] })));
    const other = new App(marc);
    await expect.poll(() => [...shared.keys()].some((k) => k.endsWith(`${SAMPLE}.timbr`)), { timeout: 30_000 }).toBe(true);
    await other.openSample();
    await expect.poll(() => [...shared.keys()].some((k) => /locks\/[^n].*\.json$/.test(k)), { timeout: 30_000 }).toBe(true);

    await openFile(page);
    await expect(same(page)).toContainText("Marc has it open: it cannot be updated now.");
    await expect(same(page).getByRole("button", { name: "Update the workspace project" })).toBeDisabled();
    await same(page).getByRole("button", { name: "Open the file separately" }).click();
    await expect(bar(page)).toBeVisible();
    await height(page, 2200);
    await app.save();
    await page.waitForTimeout(6000);
    expect([...shared.keys()].filter((k) => k.endsWith(".timbr"))).toHaveLength(1);
    await context.close();
  });
});
