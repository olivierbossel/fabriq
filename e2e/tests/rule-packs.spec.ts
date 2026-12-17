import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { expect, keepMessages, test } from "./fixtures";

const section = (profile: Locator, name: string) => profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: new RegExp(`^${name}`) });
const group = (profile: Locator, name: string) => profile.getByRole("region", { name, exact: true });

/** Writes a rule with "Add rule", whose field has the focus. */
async function write(profile: Locator, page: Page, text: string) {
  await profile.getByRole("button", { name: "Add rule", exact: true }).click();
  await page.keyboard.type(text);
}

async function openPack(profile: Locator, page: Page) {
  await profile.getByRole("button", { name: "Rule packs…" }).click();
  await page.getByRole("menuitem", { name: /^Swiss kitchens/ }).click();
  return page.getByRole("dialog", { name: "Swiss kitchens" });
}

async function applyPack(profile: Locator, page: Page, system: RegExp) {
  const dialog = await openPack(profile, page);
  await dialog.getByRole("radio", { name: system }).click();
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  return group(profile, "Swiss kitchens");
}

/** Rewrites the profile in use in the browser's store, as another version of the application would have left it. */
const rewrite = (page: Page, f: string) => page.evaluate((source) => {
  const doc = JSON.parse(localStorage.getItem("timbr.profiles")!) as { versions: Array<{ profileJson: string }>; drafts: Record<string, unknown> };
  const change = new Function("p", source) as (p: unknown) => void;
  doc.drafts = {};
  for (const v of doc.versions) {
    const p = JSON.parse(v.profileJson) as unknown;
    change(p);
    v.profileJson = JSON.stringify(p);
  }
  localStorage.setItem("timbr.profiles", JSON.stringify(doc));
}, f);

/** Opens the app on a workspace that applies no pack and has no size system. */
async function launchBare(app: { launch: () => Promise<unknown> }, page: Page) {
  await app.launch();
  await rewrite(page, "p.intakePacks = []; delete p.dimensionSystem;");
  await page.reload();
}

test.describe("Rule packs and groups of rules", () => {
  test("a new workspace applies General and Swiss kitchens, and a rule of General follows its value", async ({ app, page }) => {
    await app.launch();
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const general = group(profile, "General");
    const swiss = group(profile, "Swiss kitchens");
    await expect(general.getByText("12 of 12 on")).toBeVisible();
    await expect(swiss.getByText("21 of 21 on")).toBeVisible();
    await expect(general.getByText("Desks are 600 mm deep unless the drawing says otherwise.")).toBeVisible();
    await expect(general.getByText("Industry standard").first()).toBeVisible();
    // Its rules hold for every size system: nothing to choose, nothing to type.
    await expect(general.getByRole("button", { name: "Size system…" })).toHaveCount(0);
    await expect(general.getByRole("textbox")).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("general.png") });

    await section(profile, "Values").click();
    const desk = profile.getByRole("textbox", { name: "Desk depth" });
    await desk.fill("700");
    await desk.blur();
    await section(profile, "Drawing rules").click();
    await expect(general.getByText("Desks are 700 mm deep unless the drawing says otherwise.")).toBeVisible();

    await general.getByRole("switch", { name: "Use rule general.vertical_handles" }).click();
    await general.getByRole("button", { name: "Copy to my rules · general.desk_depth" }).click();
    await expect(general.getByText("10 of 12 on")).toBeVisible();
    await expect(group(profile, "Your rules").getByRole("textbox", { name: "Rule r1" })).toHaveValue("Desks are {desk_depth} deep unless the drawing says otherwise.");

    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(general.getByText("10 of 12 on")).toBeVisible();
    await expect(general.getByRole("switch", { name: "Use rule general.vertical_handles" })).not.toBeChecked();
    await expect(group(profile, "Your rules").getByRole("listitem")).toHaveCount(1);
  });

  test("removes General, undoes it, and applies it again without a size system", async ({ app, page }) => {
    await launchBare(app, page);
    await keepMessages(page);
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const general = group(profile, "General");
    await expect(general).toHaveCount(0);
    const open = async () => {
      await profile.getByRole("button", { name: "Rule packs…" }).click();
      await page.getByRole("menuitem", { name: /^General/ }).click();
      return page.getByRole("dialog", { name: "General" });
    };
    const dialog = await open();
    await expect(dialog.getByRole("radio")).toHaveCount(0);
    await dialog.getByRole("checkbox", { name: /^Use: Drawer fronts are equal/ }).click();
    await page.screenshot({ path: test.info().outputPath("general-dialog.png") });
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    // Without a size system, units are sized in round steps.
    await expect(general.getByText("12 of 13 on")).toBeVisible();
    await expect(general.getByText(/^Units are built in multiples of 50 mm/)).toBeVisible();

    await general.getByRole("button", { name: "Remove the pack · General" }).click();
    await expect(general).toHaveCount(0);
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
    await expect(general.getByText("12 of 13 on")).toBeVisible();

    // Removed for good: a later start does not bring it back.
    await general.getByRole("button", { name: "Remove the pack · General" }).click();
    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(profile.getByRole("button", { name: "Rule packs…" })).toBeVisible();
    await expect(general).toHaveCount(0);
  });

  test("the starter rules of an earlier version become the pack General", async ({ app, page }) => {
    await app.launch();
    await rewrite(page, `
      p.intakePacks = [{ id: "swiss", enabled: true, off: {}, values: {}, seen: 1 }];
      p.intakeRuleGroups = [{ id: "general" }];
      p.intakeRules = [
        { id: "r1", text: "Les bureaux font {desk_depth} de profondeur sauf indication contraire sur le dessin.", enabled: true, starter: true, group: "general" },
        { id: "r2", text: "Drawer fronts are equal unless drawn otherwise.", enabled: false, starter: true, group: "general" },
        { id: "r3", text: "Handles are horizontal, at the top of the doors, unless drawn otherwise.", enabled: true, starter: true, group: "general" },
        { id: "r4", text: "Doors are inset.", enabled: true, group: "general" },
      ];`);
    await page.reload();
    const profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const general = group(profile, "General");
    // On: the one that was there. Off: the one turned off, the reworded one, those deleted.
    await expect(general.getByText("1 of 12 on")).toBeVisible();
    await expect(general.getByRole("switch", { name: "Use rule general.desk_depth" })).toBeChecked();
    const mine = group(profile, "Your rules");
    await expect(mine.getByRole("listitem")).toHaveCount(2);
    await expect(mine.getByRole("textbox", { name: "Rule r3" })).toHaveValue(/^Handles are horizontal/);
    await expect(mine.getByRole("textbox", { name: "Rule r4" })).toHaveValue("Doors are inset.");
    await expect(group(profile, "Swiss kitchens").getByText("21 of 21 on")).toBeVisible();
  });

  test("applies the Swiss kitchens pack: rules to turn off but not to edit, and follows a change of size system", async ({ app, page }) => {
    await launchBare(app, page);
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await write(profile, page, "Doors are inset.");
    // Every rule is in a group: the first ones in Your rules.
    await expect(group(profile, "Your rules").getByRole("listitem")).toHaveCount(1);

    let dialog = await openPack(profile, page);
    await expect(dialog.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    const pack = group(profile, "Swiss kitchens");
    await expect(pack).toHaveCount(0);

    dialog = await openPack(profile, page);
    await dialog.getByRole("radio", { name: /^EURO/ }).click();
    await dialog.getByRole("checkbox", { name: /^Use: A dishwasher in a tall unit/ }).click();
    await page.screenshot({ path: test.info().outputPath("pack-dialog.png") });
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();

    await expect(pack.getByRole("listitem")).toHaveCount(19);
    await expect(pack.getByText("18 of 19 on")).toBeVisible();
    await expect(pack.getByRole("switch", { name: "Use rule swiss.raised_dishwasher" })).not.toBeChecked();
    await expect(pack.getByText("Cuisine Suisse manual, 2-03").first()).toBeVisible();
    // Read with its figures, with nothing to type in or delete.
    await expect(pack.getByText("The gap between the worktop and the wall units is 450 mm")).toBeVisible();
    await expect(pack.getByRole("textbox")).toHaveCount(0);
    await expect(pack.getByRole("button", { name: /^(Move to|Delete|Remove) · swiss/ })).toHaveCount(0);
    await expect(group(profile, "Your rules").getByRole("listitem")).toHaveCount(1);
    await page.screenshot({ path: test.info().outputPath("pack.png") });

    // One rule, then the whole pack, which remembers what was off.
    await pack.getByRole("switch", { name: "Use rule swiss.hood_width" }).click();
    await expect(pack.getByText("17 of 19 on")).toBeVisible();
    await pack.getByRole("switch", { name: "Use the rules of Swiss kitchens" }).click();
    await expect(pack.getByText("0 of 19 on")).toBeVisible();
    await expect(pack.getByRole("switch", { name: "Use rule swiss.wall_gap" })).toBeDisabled();
    await pack.getByRole("switch", { name: "Use the rules of Swiss kitchens" }).click();
    await expect(pack.getByText("17 of 19 on")).toBeVisible();

    await pack.getByRole("button", { name: "Size system…" }).click();
    dialog = page.getByRole("dialog", { name: "Swiss kitchens" });
    await dialog.getByRole("radio", { name: /^SMS \(/ }).click();
    await dialog.getByRole("button", { name: "Update", exact: true }).click();
    await expect(pack.getByText("19 of 21 on")).toBeVisible();
    await expect(pack.getByText("The gap between the worktop and the wall units is 478 mm")).toBeVisible();

    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(pack.getByText("19 of 21 on")).toBeVisible();
    await expect(pack.getByRole("switch", { name: "Use rule swiss.hood_width" })).not.toBeChecked();
  });

  test("a pack's value is changed and reset, apart from a value of the same name, and the rules follow it", async ({ app, page }) => {
    await launchBare(app, page);
    let profile = await app.overlayTab("Profile");
    await section(profile, "Values").click();
    await profile.getByRole("button", { name: "Add value", exact: true }).click();
    await page.keyboard.type("Wall gap");
    await profile.locator('input[value="wall_gap"]').waitFor();
    const mine = group(profile, "Your values").getByRole("textbox", { name: "Value", exact: true });
    await mine.fill("520");
    await mine.blur();
    await section(profile, "Drawing rules").click();
    const pack = await applyPack(profile, page, /^SMS \(/);
    await expect(pack.getByRole("listitem")).toHaveCount(21);

    await section(profile, "Values").click();
    const values = group(profile, "Swiss kitchens");
    const gap = values.getByRole("textbox", { name: "Worktop to wall unit gap" });
    await expect(values.getByText("{swiss.wall_gap}")).toBeVisible();
    await expect(gap).toHaveValue("478");
    await gap.fill("500");
    await gap.blur();
    await expect(values.getByText("Modified · standard 478 mm")).toBeVisible();
    await expect(mine).toHaveValue("520");
    // A list of widths is a text.
    const widths = values.getByRole("textbox", { name: "Base unit widths" });
    await widths.fill("400, 600 mm");
    await page.keyboard.press("Enter");
    await page.screenshot({ path: test.info().outputPath("pack-values.png") });

    await section(profile, "Drawing rules").click();
    await expect(pack.getByText("the wall units is 500 mm")).toBeVisible();
    await expect(pack.getByText("the nearest of 400, 600 mm")).toBeVisible();

    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Values").click();
    await expect(gap).toHaveValue("500");
    await values.getByRole("button", { name: "Reset · swiss.wall_gap" }).click();
    await expect(gap).toHaveValue("478");
    await expect(widths).toHaveValue("400, 600 mm");
  });

  test("copies a rule to word it differently, removes the pack leaving its figures, and undoes it", async ({ app, page }) => {
    await launchBare(app, page);
    await keepMessages(page);
    const profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const pack = await applyPack(profile, page, /^SMS \(/);
    const general = group(profile, "Your rules");
    await pack.getByRole("button", { name: "Copy to my rules · swiss.wall_gap" }).click();
    await expect(pack.getByRole("switch", { name: "Use rule swiss.wall_gap" })).not.toBeChecked();
    const copy = general.getByRole("textbox", { name: /^Rule r/ });
    await expect(copy).toHaveValue(/\{swiss\.wall_gap\}/);
    await copy.fill("Leave {swiss.wall_gap} over the worktop.");
    await expect(general.getByText("Leave 478 mm over the worktop.")).toBeVisible();

    await pack.getByRole("button", { name: "Remove the pack · Swiss kitchens" }).click();
    await expect(pack).toHaveCount(0);
    await expect(copy).toHaveValue("Leave 478 mm over the worktop.");
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
    await expect(pack.getByText("20 of 21 on")).toBeVisible();
    await expect(copy).toHaveValue("Leave {swiss.wall_gap} over the worktop.");

    // The pack goes with the rules file, as applied.
    await page.waitForTimeout(500);
    const downloading = page.waitForEvent("download");
    await profile.getByRole("button", { name: "Export rules" }).click();
    const file = JSON.parse(await readFile(await (await downloading).path(), "utf8")) as { packs: unknown[]; rules: unknown[] };
    expect(file.packs).toEqual([{ id: "swiss", enabled: true, off: { wall_gap: true }, values: {}, seen: 1 }]);
    expect(file.rules).toHaveLength(1);
  });

  test("marks the rules an update added until they are seen", async ({ app, page }) => {
    await launchBare(app, page);
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const pack = await applyPack(profile, page, /^SMS \(/);
    await expect(pack.getByText("New", { exact: true })).toHaveCount(0);
    await page.waitForTimeout(2000);
    // As if the workspace had last looked before the rules there are now.
    await rewrite(page, "for (const x of p.intakePacks ?? []) x.seen = 0;");
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(pack.getByText("21 new")).toBeVisible();
    await expect(pack.getByText("New", { exact: true })).toHaveCount(21);
    await page.screenshot({ path: test.info().outputPath("pack-new.png") });
    await pack.getByRole("button", { name: "Mark as seen" }).click();
    await expect(pack.getByText("New", { exact: true })).toHaveCount(0);
    await expect(pack.getByText("21 of 21 on")).toBeVisible();
  });

  test("a profile that holds copies of the pack's rules becomes one that applies it", async ({ app, page }) => {
    await launchBare(app, page);
    await rewrite(page, `
      p.dimensionSystem = "sms";
      p.intakeRuleGroups = [{ id: "general" }, { id: "base" }];
      p.intakeRules = [
        { id: "r1", text: "Doors are inset.", enabled: true, group: "general" },
        { id: "r2", text: "The gap is {wall_gap}.", enabled: true, group: "base", base: "wall_gap" },
        { id: "r3", text: "Hood copy.", enabled: false, group: "base", base: "hood_width" },
        { id: "r4", text: "My tall units are {tall_unit_height} high.", enabled: true, group: "base", base: "tall_height", changed: true },
      ];
      p.intakeTokens = [
        { key: "wall_gap", label: "Gap", value: 500, unit: "mm", group: "base" },
        { key: "tall_unit_height", label: "Tall", value: 2032, unit: "mm", group: "base" },
      ];`);
    await page.reload();
    const profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    const pack = group(profile, "Swiss kitchens");
    await expect(pack).toHaveCount(1);
    await expect(pack.getByRole("listitem")).toHaveCount(21);
    // On: the copy that was there. Off: the one turned off, the reworded one, those left out.
    await expect(pack.getByText("1 of 21 on")).toBeVisible();
    await expect(pack.getByText("the wall units is 500 mm")).toBeVisible();
    await expect(group(profile, "Your rules").getByRole("textbox", { name: "Rule r4" })).toHaveValue("My tall units are {swiss.tall_unit_height} high.");
    await expect(group(profile, "Your rules").getByRole("listitem")).toHaveCount(2);
  });

  test("shows one group or the pack, and moves the rules of a removed group", async ({ app, page }) => {
    await launchBare(app, page);
    await keepMessages(page);
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await write(profile, page, "Doors are inset.");
    await profile.getByRole("button", { name: "Add a group" }).click();
    await page.keyboard.type("Offices");
    const offices = group(profile, "Offices");
    const general = group(profile, "Your rules");

    const shown = profile.getByRole("combobox", { name: "Group", exact: true });
    await shown.click();
    await page.getByRole("option", { name: "Offices" }).click();
    await expect(general).toHaveCount(0);
    // A new rule goes to the group shown.
    await write(profile, page, "Desks have a cable slot.");
    await expect(offices.getByRole("listitem")).toHaveCount(1);

    // A pack is never mixed with them: applied, it is the one shown.
    const pack = await applyPack(profile, page, /^EURO/);
    await expect(pack.getByRole("listitem")).toHaveCount(19);
    await expect(offices).toHaveCount(0);
    await expect(shown).toHaveText("Swiss kitchens");
    await shown.click();
    await page.getByRole("option", { name: "Offices" }).click();
    await expect(pack).toHaveCount(0);
    await expect(offices.getByRole("listitem")).toHaveCount(1);

    // The group shown is kept after a reload.
    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(offices.getByRole("listitem")).toHaveCount(1);
    await expect(general).toHaveCount(0);
    await shown.click();
    await page.getByRole("option", { name: "All groups" }).click();
    await expect(general.getByRole("listitem")).toHaveCount(1);
    await expect(pack.getByRole("listitem")).toHaveCount(19);

    // Move a rule, then remove the group: its rules stay, in Your rules; undo brings the group back.
    await general.getByRole("button", { name: /^Move to · r/ }).click();
    await page.getByRole("menuitemradio", { name: "Offices" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(2);
    await offices.getByRole("button", { name: "Remove the group · Offices" }).click();
    await expect(offices).toHaveCount(0);
    await expect(general.getByRole("listitem")).toHaveCount(2);
    // The only group left keeps its rules.
    await expect(general.getByRole("button", { name: "Remove the group · Your rules" })).toHaveAttribute("aria-disabled", "true");
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(2);
  });
});
