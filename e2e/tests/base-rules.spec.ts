import { expect, test } from "./fixtures";

test.describe("Groups of rules and the Base rules", () => {
  test("adds the Base rules for a size system, groups them, and follows a change of system", async ({ app, page }) => {
    await app.launch();
    let profile = await app.overlayTab("Profile");
    const section = (name: string) => profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: new RegExp(`^${name}`) });
    await section("Drawing rules").click();
    await profile.getByRole("button", { name: "Add starter rules", exact: true }).first().click();

    // The sample workshop has no size system or one: choose EURO either way.
    await profile.getByRole("button", { name: "Add the Base rules…" }).click();
    let dialog = page.getByRole("dialog", { name: "Base rules" });
    await dialog.getByRole("radio", { name: /^EURO/ }).click();
    await expect(dialog.getByText("The gap between the worktop and the wall units is 450 mm, when no written size gives it.")).toBeVisible();
    await dialog.getByRole("checkbox", { name: /^Add: A dishwasher in a tall unit/ }).click();
    await dialog.getByRole("button", { name: "Add 18 rules" }).click();

    const base = profile.getByRole("region", { name: "Base", exact: true });
    await expect(base.getByRole("listitem")).toHaveCount(18);
    await expect(base.getByText("18 of 18 on")).toBeVisible();
    await expect(base.getByText("Cuisine Suisse manual, 2-03").first()).toBeVisible();

    // The whole group off and on.
    await base.getByRole("switch", { name: "Use the rules of Base" }).click();
    await expect(base.getByText("0 of 18 on")).toBeVisible();
    await base.getByRole("switch", { name: "Use the rules of Base" }).click();

    // A group of the workshop's own, with a starter rule moved into it, then removed and brought back.
    await profile.getByRole("button", { name: "Add a group" }).click();
    await page.keyboard.type("Offices");
    await profile.getByRole("button", { name: "Move to · r1", exact: true }).click();
    await page.getByRole("menuitemradio", { name: "Offices" }).click();
    const offices = profile.getByRole("region", { name: "Offices", exact: true });
    await expect(offices.getByRole("listitem")).toHaveCount(1);
    await offices.getByRole("button", { name: "Remove the group · Offices" }).click();
    await expect(offices).toHaveCount(0);
    await expect(profile.getByRole("textbox", { name: "Rule r1", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(offices.getByRole("listitem")).toHaveCount(1);

    // The values are there, in a group of their own.
    await section("Values").click();
    await expect(profile.getByRole("region", { name: "Base", exact: true }).getByText("{wall_gap}").or(profile.locator('input[value="wall_gap"]'))).toBeVisible();

    // Another system: the dialog brings rules and values up to date, and all is kept after a reload.
    await section("Drawing rules").click();
    await profile.getByRole("button", { name: "Update the Base rules…" }).click();
    dialog = page.getByRole("dialog", { name: "Base rules" });
    await dialog.getByRole("radio", { name: /^SMS \(/ }).click();
    await expect(dialog.getByRole("region", { name: "Rules removed: not for this system" }).getByRole("listitem")).toHaveCount(2);
    await dialog.getByRole("button", { name: "Update", exact: true }).click();
    await expect(base.getByRole("textbox", { name: /^Rule r/ })).toHaveCount(21);
    await page.waitForTimeout(2000);
    await page.reload();
    profile = await app.overlayTab("Profile");
    await section("Drawing rules").click();
    await expect(profile.getByRole("region", { name: "Base", exact: true }).getByRole("listitem")).toHaveCount(21);
  });
});
