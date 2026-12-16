import { expect, test } from "./fixtures";

/** A small white PNG standing in for a scanned drawing (no AI model reads it in these tests). */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAAAAAA6mKC9AAAAD0lEQVR4nGP4jwYYRrYAAID5/wEokJxdAAAAAElFTkSuQmCC",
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

  test("a chosen drawing waits for the instructions, and sends them with the reading", async ({ app, page }) => {
    const sent: string[] = [];
    let fail = true;
    await page.route("http://ai.test/**", async (route) => {
      sent.push(route.request().postData() ?? "");
      const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      if (route.request().method() === "OPTIONS") {
        sent.pop();
        return route.fulfill({ status: 204, headers: cors });
      }
      if (fail) return route.fulfill({ status: 500, headers: cors, body: "busy" });
      const design = { schemaVersion: 1, cabinets: [{ id: "c1", name: "Sideboard", width: 1200, height: 900, depth: 450, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] }] };
      return route.fulfill({ status: 200, headers: cors, json: { choices: [{ message: { content: JSON.stringify({ design, notes: [], uncertain: [] }) } }] } });
    });
    await page.addInitScript(() => {
      const ok = { ok: true };
      localStorage.setItem("timbr.settings.ai", JSON.stringify({
        version: 1,
        providers: [{ id: "p1", kind: "ollama", name: "Test", baseUrl: "http://ai.test/v1", checks: { m: { checkedAt: "2026-01-01", results: { text: ok, vision: ok, json: ok } } } }],
        routes: { drawing_intake: { providerId: "p1", model: "m" } },
      }));
    });
    await app.openSample();
    await app.step("Drawing");
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose a file…" }).click();
    await (await choosing).setFiles({ name: "sketch.png", mimeType: "image/png", buffer: PNG });

    const conversion = page.getByRole("dialog", { name: /sketch\.png/ });
    const field = conversion.getByRole("textbox", { name: "Instructions for the reading" });
    const read = conversion.getByRole("button", { name: "Read the drawing" });
    await expect(field).toBeFocused();
    await expect(read).toBeEnabled();
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);

    // Enter is a new line; ⌘↵ / Ctrl+↵ reads, from inside the field too.
    await field.pressSequentially("oak fronts");
    await page.keyboard.press("Enter");
    await field.pressSequentially("one shelf");
    expect(sent).toEqual([]);
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(conversion.getByRole("alert")).toBeVisible();
    await expect(field).toHaveValue("oak fronts\none shelf");
    expect(sent.at(-1)).toContain("oak fronts");

    fail = false;
    await conversion.getByRole("button", { name: "Read again" }).click();
    const versions = conversion.getByRole("list", { name: "Versions" });
    await expect(versions.getByText("v1", { exact: true })).toBeVisible();
    await expect(versions.getByText("oak fronts")).toBeVisible();
    await expect(conversion.getByRole("textbox", { name: "Feedback" })).toHaveValue("");
    await expect(conversion.getByRole("button", { name: /^Validate/ })).not.toHaveAttribute("aria-disabled", "true");
  });
});
