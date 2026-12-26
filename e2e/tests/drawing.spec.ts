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

    // The reading from the front, from the side (its shelf pointed at) and from above, by key and by switch.
    const model = conversion.getByRole("region", { name: "Model" });
    await model.getByRole("radio", { name: "3D" }).focus();
    await page.keyboard.press("v");
    await expect(model.getByRole("img", { name: /^Front view/ })).toBeVisible();
    await page.keyboard.press("v");
    const cut = model.getByRole("img", { name: /^Section through 1 · Sideboard, 900 high/ });
    await expect(cut).toBeVisible();
    await cut.locator('[data-role="adjustable_shelf"][data-kind="cut"]').first().click({ modifiers: ["Alt"] });
    await expect(conversion.getByRole("list", { name: "Point" })).toContainText("column 1, Sideboard");
    await page.keyboard.press("v");
    await expect(model.getByRole("img", { name: /^The furniture from above, 1200 wide/ })).toBeVisible();
    await page.keyboard.press("v");
    await expect(model.getByRole("radio", { name: "3D" })).toBeChecked();
    await model.getByRole("radio", { name: "Side", exact: true }).click();
    await expect(cut).toBeVisible();
  });

  test("no two cabinets in the same place: a base unit deleted in the review, and what was read so, once in the project", async ({ app, page }) => {
    await page.route("http://ai.test/**", async (route) => {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const box = (id: string, name: string, height: number, more = {}) => ({ id, name, width: 600, height, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 1 }] }], ...more });
      const design = { schemaVersion: 1, cabinets: [box("c1", "Base", 800), box("c2", "Column", 2200), box("c3", "Wall A", 600, { placement: { x: 0, y: 0, z: 1400 } }), box("c4", "Wall B", 600, { placement: { x: 700, y: 0, z: 1400 } })] };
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
    await (await choosing).setFiles({ name: "kitchen.png", mimeType: "image/png", buffer: PNG });
    const conversion = page.getByRole("dialog", { name: /kitchen\.png/ });
    await conversion.getByRole("button", { name: "Read the drawing" }).click();
    await expect(conversion.getByRole("list", { name: "Versions" }).getByText("v1", { exact: true })).toBeVisible();

    // The base unit goes: the tall one slides under Wall A, which goes to the end. Wall B was read inside it and stays so.
    await conversion.getByRole("tab", { name: "Values" }).click();
    await conversion.getByRole("button", { name: "Remove", exact: true }).first().click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: /Wall A/ })).toContainText("put at the right end");

    await conversion.getByRole("button", { name: /^Validate/ }).click();
    const validate = page.getByRole("dialog", { name: /Validate|Keep/ }).last();
    await validate.getByRole("button", { name: /^(Validate|Create|Add|Replace|Update)/ }).last().click();
    await expect(conversion).toHaveCount(0);
    await expect(page.getByRole("img", { name: /^3D view of 3 cabinets/ })).toBeVisible();
    await expect(page.getByRole("group", { name: "Two cabinets in the same place" })).toHaveCount(0);

    // The Drawing step shows the furniture beside the drawing, from the side and from above too.
    await app.step("Drawing");
    const from = page.getByRole("radiogroup", { name: "From" });
    await expect(page.getByRole("region", { name: "Front view" })).toBeVisible();
    await from.getByRole("radio", { name: "Side", exact: true }).click();
    await expect(page.getByRole("img", { name: /^Section through 1 · Column/ })).toBeVisible();
    await from.getByRole("radio", { name: "Top", exact: true }).click();
    await expect(page.getByRole("img", { name: /^The furniture from above/ })).toBeVisible();
  });
});
