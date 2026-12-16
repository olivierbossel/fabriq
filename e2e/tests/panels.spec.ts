import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/** A profile from before the generic panels: the sample's own boards only. */
async function withoutGeneric(page: Page) {
  await page.evaluate(() => {
    const doc = JSON.parse(localStorage.getItem("timbr.profiles")!);
    for (const v of doc.versions) {
      const p = JSON.parse(v.profileJson);
      p.boards = p.boards.filter((b: { generic?: string }) => !b.generic);
      v.profileJson = JSON.stringify(p);
    }
    localStorage.setItem("timbr.profiles", JSON.stringify(doc));
  });
  await page.reload();
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Generic panels" });
/** Opens the panel choice of the cabinet's fronts in Design. */
async function frontPanels(page: Page) {
  await page.getByRole("complementary", { name: "Editor" }).getByRole("button", { name: /^Colours/ }).click();
  await page.getByRole("group", { name: "Fronts" }).getByRole("button", { name: /Change panel/ }).click();
  return page.getByRole("dialog", { name: /^Panel · Fronts/ });
}

test.describe("Generic panels", () => {
  test("a new workspace has them in its profile", async ({ app }) => {
    await app.launch();
    const profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    await expect(profile.getByRole("row", { name: "Select MEL-19" })).toContainText("Melamine chipboard");
    await expect(profile.getByRole("row", { name: "Select PLY-18" })).toContainText("2500 × 1250");
  });

  test("added from the profile: cancel, some, then the rest, never twice, kept after a reload", async ({ app, page }) => {
    await app.launch();
    await withoutGeneric(page);
    let profile = await app.overlayTab("Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    const rows = profile.getByRole("table", { name: "Boards" }).getByRole("row", { name: /^Select / });
    const own = await rows.count();
    const add = profile.getByRole("button", { name: "Add generic panels…" });

    await add.click();
    await expect(dialog(page).getByRole("checkbox", { name: /^HDF 3 mm · In your list/ })).toBeDisabled();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(rows).toHaveCount(own);

    await add.click();
    await dialog(page).getByRole("button", { name: "Select none" }).click();
    await expect(dialog(page).getByRole("button", { name: "Add 0 panels" })).toBeDisabled();
    await dialog(page).getByRole("checkbox", { name: "Plywood 18 mm" }).click();
    await dialog(page).getByRole("button", { name: "Add 1 panel" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(rows).toHaveCount(own + 1);
    await expect(profile.getByRole("row", { name: "Select PLY-18" })).toHaveAttribute("aria-selected", "true");

    await add.click();
    await expect(dialog(page).getByRole("checkbox", { name: /^Plywood 18 mm · In your list/ })).toBeDisabled();
    await dialog(page).getByRole("button", { name: /^Add 18 panels/ }).click();
    await expect(rows).toHaveCount(own + 19);

    await page.waitForTimeout(2000); // drafts save after 400 ms and go in use after 1.5 s
    await page.reload();
    profile = await app.overlayTab("Profile");
    await expect(profile.getByRole("row", { name: "Select MEL-19" })).toBeVisible();
    await expect(rows).toHaveCount(own + 19);
  });

  test("added from the panel choice in Design when the profile has none, then chosen", async ({ app, page }) => {
    await app.launch();
    await withoutGeneric(page);
    await app.openProject();
    const picker = await frontPanels(page);
    await picker.getByRole("button", { name: "Add generic panels…" }).click();
    await dialog(page).getByRole("button", { name: /^Add 19 panels/ }).click();
    await expect(page.getByText("19 panels added to the profile")).toBeVisible();
    const generic = picker.getByRole("radiogroup", { name: "Generic" });
    await expect(picker.getByRole("button", { name: "Add generic panels…" })).toHaveCount(0);
    await generic.getByRole("radio", { name: /^Melamine chipboard 19/ }).click();
    await picker.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("group", { name: "Fronts" })).toContainText("Melamine chipboard");
  });
});
