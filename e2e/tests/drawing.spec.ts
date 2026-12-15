import { expect, test } from "./fixtures";

/** A small white PNG standing in for a scanned drawing (no AI model reads it in these tests). */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAF0lEQVR4nGP8//8/A27AhEduVHpUGgsAAPJHBA6/tMs8AAAAAElFTkSuQmCC",
  "base64",
);

test.describe("Drawing step and drawing conversion", () => {
  test("a unit without a drawing offers to choose one", async ({ app, page }) => {
    await app.openSample();
    await app.step("Drawing");
    const region = page.getByRole("region", { name: "Drawing" });
    await expect(region.getByRole("heading", { name: "No drawing for Wall unit" })).toBeVisible();
    await expect(region.getByRole("button", { name: "Choose a file…" })).toBeVisible();
  });

  test("a chosen drawing opens the conversion, which asks for an AI model when none is set", async ({ app, page }) => {
    await app.openSample();
    await app.step("Drawing");
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose a file…" }).click();
    await (await choosing).setFiles({ name: "kitchen-plan.png", mimeType: "image/png", buffer: PNG });

    const conversion = page.getByRole("dialog", { name: /kitchen-plan\.png/ });
    await expect(conversion).toBeVisible();
    await expect(conversion.getByRole("heading", { name: "Drawing intake needs an AI model that reads images" })).toBeVisible();
    await expect(conversion.getByText("No model chosen.")).toBeVisible();
    await expect(conversion.getByRole("button", { name: /^Validate/ })).toHaveAttribute("aria-disabled", "true");

    // Discard closes at once while there is no version.
    await conversion.getByRole("button", { name: /^Discard/ }).click();
    await expect(conversion).toBeHidden();
  });

  test("Open AI models from the conversion goes to Settings › AI models", async ({ app, page }) => {
    await app.openSample();
    const choosing = page.waitForEvent("filechooser");
    await app.command("Convert a drawing");
    await (await choosing).setFiles({ name: "plan.png", mimeType: "image/png", buffer: PNG });
    const conversion = page.getByRole("dialog", { name: /plan\.png/ });
    await conversion.getByRole("button", { name: "Open AI models" }).click();
    await expect(page.getByRole("tabpanel", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("Drawing intake").first()).toBeVisible();
  });

  test("a file that is not a drawing is refused", async ({ app, page }) => {
    await app.openSample();
    await app.step("Drawing");
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose a file…" }).click();
    await (await choosing).setFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
    await expect(page.getByText(/notes\.txt is not a drawing/)).toBeVisible();
  });
});
