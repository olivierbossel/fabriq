import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const section = (profile: Locator, name: string) => profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: new RegExp(`^${name}`) });
const group = (profile: Locator, name: string) => profile.getByRole("region", { name, exact: true });

/** Writes a rule with "Add rule", whose field has the focus. */
async function write(profile: Locator, page: Page, text: string) {
  await profile.getByRole("button", { name: "Add rule", exact: true }).click();
  await page.keyboard.type(text);
}

async function openPack(profile: Locator, page: Page) {
  await profile.getByRole("button", { name: "Add predefined rules…" }).click();
  await page.getByRole("menuitem", { name: /^Swiss kitchens/ }).click();
  return page.getByRole("dialog", { name: "Swiss kitchens" });
}

test.describe("Groups of rules and the predefined rules", () => {
  test("adds the Swiss kitchens pack in its own group, and follows a change of size system", async ({ app, page }) => {
    await app.launch();
    let profile = await app.overlayTab("Profile");
    // A value with the key of one of the pack's: it keeps its number.
    await section(profile, "Values").click();
    await profile.getByRole("button", { name: "Add value", exact: true }).click();
    await page.keyboard.type("Wall gap");
    await profile.locator('input[value="wall_gap"]').waitFor();
    const mine = group(profile, "Your values").getByRole("textbox", { name: "Value", exact: true });
    await mine.fill("500");
    await mine.blur();
    await section(profile, "Drawing rules").click();
    await expect(profile.getByRole("button", { name: /starter rules/ })).toHaveCount(0);
    await write(profile, page, "Doors are inset.");
    // Every rule is in a group: the first ones in General.
    await expect(group(profile, "General").getByRole("listitem")).toHaveCount(1);

    let dialog = await openPack(profile, page);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(group(profile, "Swiss kitchens")).toHaveCount(0);
    dialog = await openPack(profile, page);
    await dialog.getByRole("radio", { name: /^EURO/ }).click();
    await expect(dialog.getByRole("radio", { name: "New group “Swiss kitchens”" })).toBeChecked();
    await dialog.getByRole("checkbox", { name: /^Add: A dishwasher in a tall unit/ }).click();
    await page.screenshot({ path: test.info().outputPath("pack.png") });
    await dialog.getByRole("button", { name: "Add 18 rules" }).click();

    const pack = group(profile, "Swiss kitchens");
    await expect(pack.getByRole("listitem")).toHaveCount(18);
    await expect(pack.getByText("18 of 18 on")).toBeVisible();
    await expect(pack.getByText("Cuisine Suisse manual, 2-03").first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("groups.png") });

    // The whole group off and on.
    await pack.getByRole("switch", { name: "Use the rules of Swiss kitchens" }).click();
    await expect(pack.getByText("0 of 18 on")).toBeVisible();
    await pack.getByRole("switch", { name: "Use the rules of Swiss kitchens" }).click();

    // The values the rules use came too, in a group of their own; the one already there once only.
    await section(profile, "Values").click();
    await expect(group(profile, "Swiss kitchens").locator('input[value="worktop_overhang"]')).toBeVisible();
    await expect(profile.locator('input[value="wall_gap"]')).toHaveCount(1);
    await expect(group(profile, "Swiss kitchens").locator('input[value="wall_gap"]')).toHaveCount(0);
    await expect(mine).toHaveValue("500");

    // Another system: the dialog brings rules and values up to date, and all is kept after a reload.
    await section(profile, "Drawing rules").click();
    dialog = await openPack(profile, page);
    await dialog.getByRole("radio", { name: /^SMS \(/ }).click();
    await expect(dialog.getByRole("region", { name: "Rules removed: not for this system" }).getByRole("listitem")).toHaveCount(2);
    await dialog.getByRole("button", { name: "Update", exact: true }).click();
    await expect(pack.getByRole("textbox", { name: /^Rule r/ })).toHaveCount(21);
    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(group(profile, "Swiss kitchens").getByRole("listitem")).toHaveCount(21);
  });

  test("shows one group, adds the pack to it, and moves the rules of a removed group", async ({ app, page }) => {
    await app.launch();
    let profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await write(profile, page, "Doors are inset.");
    await profile.getByRole("button", { name: "Add a group" }).click();
    await page.keyboard.type("Offices");
    const offices = group(profile, "Offices");
    const general = group(profile, "General");

    const shown = profile.getByRole("combobox", { name: "Group", exact: true });
    await shown.click();
    await page.getByRole("option", { name: "Offices" }).click();
    await expect(general).toHaveCount(0);
    // A new rule goes to the group shown.
    await write(profile, page, "Desks have a cable slot.");
    await expect(offices.getByRole("listitem")).toHaveCount(1);

    const dialog = await openPack(profile, page);
    await dialog.getByRole("radio", { name: /^EURO/ }).click();
    await dialog.getByRole("radio", { name: "The current group" }).click();
    await expect(dialog.getByRole("combobox", { name: "Group for the rules" })).toHaveText("Offices");
    await dialog.getByRole("button", { name: "Add 19 rules" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(20);

    // The group shown is kept after a reload.
    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section(profile, "Drawing rules").click();
    await expect(offices.getByRole("listitem")).toHaveCount(20);
    await expect(general).toHaveCount(0);
    await shown.click();
    await page.getByRole("option", { name: "All groups" }).click();
    await expect(general.getByRole("listitem")).toHaveCount(1);
    await expect(group(profile, "Swiss kitchens")).toHaveCount(0);

    // Move a rule, then remove the group: its rules stay, in General; undo brings the group back.
    await general.getByRole("button", { name: /^Move to · r/ }).click();
    await page.getByRole("menuitemradio", { name: "Offices" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(21);
    await offices.getByRole("button", { name: "Remove the group · Offices" }).click();
    await expect(offices).toHaveCount(0);
    await expect(general.getByRole("listitem")).toHaveCount(21);
    // The only group left keeps its rules.
    await expect(general.getByRole("button", { name: "Remove the group · General" })).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(21);
  });
});
