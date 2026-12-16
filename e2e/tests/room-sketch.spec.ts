import type { Page } from "@playwright/test";
import { expect, SAMPLE, test, type App } from "./fixtures";

const settingsOf = (app: App) => app.page.getByRole("complementary", { name: "Scene settings" });
const planOf = (app: App) => app.page.getByRole("dialog", { name: "Room plan" });
const sketchOf = (app: App) => app.page.getByRole("dialog", { name: "Sketch · room.png" });

/** A room drawn from above, 1000 × 800: 4.2 × 3.1 m, a window on the right, a door below, the unit along the top wall. */
async function sketchImage(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 800;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1000, 800);
    g.lineWidth = 5;
    g.strokeRect(100, 100, 800, 590);
    g.lineWidth = 2;
    g.strokeRect(250, 100, 460, 85);
    g.beginPath();
    g.moveTo(250, 100); g.lineTo(710, 185); g.moveTo(710, 100); g.lineTo(250, 185);
    g.moveTo(892, 250); g.lineTo(892, 520); g.moveTo(908, 250); g.lineTo(908, 520);
    g.moveTo(300, 690); g.lineTo(300, 530); g.moveTo(300, 530); g.arc(300, 690, 160, -Math.PI / 2, 0);
    g.stroke();
    g.font = "28px sans-serif";
    g.fillStyle = "#000";
    g.fillText("4200", 460, 70);
    g.fillText("3100", 925, 400);
    return c.toDataURL("image/png");
  });
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

const reading = (length: number) => ({
  notes: ["The height of the window is not written."], roomType: "living", ceiling: 2450,
  walls: [
    { id: "w1", from: [100, 101], to: [900, 98], length }, { id: "w2", from: [900, 98], to: [902, 690], length: 3100 },
    { id: "w3", from: [902, 690], to: [99, 688] }, { id: "w4", from: [99, 688], to: [100, 101] },
  ],
  openings: [{ kind: "window", wall: "w2", from: [900, 250], to: [900, 520], width: 1400 }, { kind: "door", wall: "w3", from: [300, 690], to: [460, 690], width: 830, hinge: "from", swing: "in" }],
  furniture: [{ box: [250, 100, 710, 185], wall: "w1", width: 2400, depth: 440 }], obstacles: [], slopes: [], dimensions: [],
});

/** A fake AI: answers in turn (null: a failure), and keeps what was sent. */
async function fakeAi(page: Page, answers: unknown[]): Promise<string[]> {
  const sent: string[] = [];
  await page.route("http://ai.test/**", async (route) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    sent.push(route.request().postData() ?? "");
    const answer = answers[sent.length - 1] ?? null;
    if (answer === null) return route.fulfill({ status: 500, headers: cors, body: "busy" });
    return route.fulfill({ status: 200, headers: cors, json: { choices: [{ message: { content: JSON.stringify(answer) } }] } });
  });
  await page.addInitScript(() => {
    const ok = { ok: true };
    localStorage.setItem("timbr.settings.ai", JSON.stringify({
      version: 1,
      providers: [{ id: "p1", kind: "ollama", name: "Test", baseUrl: "http://ai.test/v1", checks: { m: { checkedAt: "2026-01-01", results: { text: ok, vision: ok, json: ok } } } }],
      routes: { drawing_intake: { providerId: "p1", model: "m" } },
    }));
  });
  return sent;
}

async function openScene(app: App) {
  await app.openSample();
  await app.step("Scene");
  await expect(settingsOf(app).getByRole("tab", { name: "Room" })).toBeVisible();
}

async function choose(app: App) {
  const buffer = await sketchImage(app.page);
  const choosing = app.page.waitForEvent("filechooser");
  await settingsOf(app).getByRole("button", { name: "Read a sketch…" }).click();
  await (await choosing).setFiles({ name: "room.png", mimeType: "image/png", buffer });
}

test.describe("Room read from a sketch", () => {
  test("reads the sketch, corrects it, changes a wall, uses the room and keeps the sketch", async ({ app, page }) => {
    const sent = await fakeAi(page, [reading(4000), reading(4200)]);
    await openScene(app);
    await choose(app);
    // Nothing is sent before Read.
    await expect(sketchOf(app).getByRole("img", { name: /room\.png/ })).toBeVisible();
    await sketchOf(app).getByRole("textbox", { name: "Instruction" }).fill("The ceiling is low");
    expect(sent).toEqual([]);
    await page.keyboard.press("ControlOrMeta+Enter");

    const plan = planOf(app);
    await expect(plan.getByRole("button", { name: "Wall 1, 4000 mm" })).toBeVisible();
    expect(sent[0]).toContain("The ceiling is low");
    await expect(plan.getByRole("button", { name: "Wall 2, 3100 mm" })).toBeVisible();
    await expect(plan.getByRole("button", { name: "Window 1" })).toBeVisible();
    await expect(plan.getByRole("button", { name: "Door 1" })).toBeVisible();
    // The box with a cross is the project's unit.
    await expect(plan.getByRole("button", { name: "Wall unit", exact: true })).toBeVisible();
    await expect(plan.getByRole("region", { name: "To check" })).toContainText("The height of the window is not written.");
    await expect(plan.getByRole("region", { name: "Sketch" }).getByRole("img", { name: /room\.png/ })).toBeVisible();

    await plan.getByRole("textbox", { name: "Correction" }).fill("The top wall is 4200");
    await page.keyboard.press("Enter");
    await expect(plan.getByRole("button", { name: "Wall 1, 4200 mm" })).toBeVisible();
    expect(sent[1]).toContain("The top wall is 4200");
    await expect(plan.getByRole("textbox", { name: "Correction" })).toHaveValue("");

    // By hand too, with undo.
    await plan.getByRole("group", { name: /^The plan/ }).getByRole("button", { name: /^Wall 2, / }).press("Enter");
    await plan.getByRole("textbox", { name: "Length" }).fill("3500");
    await page.keyboard.press("Enter");
    await expect(plan.getByRole("button", { name: "Wall 2, 3500 mm" })).toBeVisible();
    await plan.getByRole("button", { name: "Undo" }).click();
    await expect(plan.getByRole("button", { name: "Wall 2, 3100 mm" })).toBeVisible();

    await plan.getByRole("button", { name: "Use this room" }).click();
    await expect(plan).toBeHidden();
    await expect(settingsOf(app)).toContainText("4200 × 3100 × 2450 mm");

    await app.step("Design");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
    await app.step("Scene");
    await settingsOf(app).getByRole("button", { name: "Edit plan" }).click();
    await expect(plan.getByRole("region", { name: "Sketch" }).getByRole("img", { name: /room\.png/ })).toBeVisible();
    // The sketch is the room's, never the unit's drawing.
    await page.keyboard.press("Escape");
    await app.step("Drawing");
    await expect(page.getByRole("heading", { name: "No drawing for Wall unit" })).toBeVisible();
  });

  test("a failed reading can be tried again or drawn by hand, and leaving keeps the scene", async ({ app, page }) => {
    await fakeAi(page, [null, reading(4200)]);
    await openScene(app);
    await choose(app);
    await sketchOf(app).getByRole("button", { name: "Read the sketch" }).click();
    await expect(sketchOf(app).getByRole("alert")).toContainText("The sketch could not be read.");
    await sketchOf(app).getByRole("button", { name: "Read again" }).click();
    await expect(planOf(app).getByRole("button", { name: "Wall 1, 4200 mm" })).toBeVisible();
    // A room just read is not lost without asking.
    await page.keyboard.press("Escape");
    await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
    await expect(planOf(app)).toBeHidden();
    await expect(settingsOf(app).getByRole("button", { name: "Draw a plan" })).toBeVisible();

    await choose(app);
    await sketchOf(app).getByRole("button", { name: "Draw it by hand" }).click();
    await expect(planOf(app).getByRole("button", { name: /^Wall \d, / })).toHaveCount(4);
  });

  test("a drawing dropped on Scene is the room, elsewhere a piece of furniture; without an AI model it says so", async ({ app, page }) => {
    await openScene(app);
    const base64 = (await sketchImage(page)).toString("base64");
    const drag = (type: "dragover" | "drop") => page.evaluate(([type, base64]) => {
      const data = new DataTransfer();
      data.items.add(new File([Uint8Array.from(atob(base64!), (c) => c.charCodeAt(0))], "room.png", { type: "image/png" }));
      document.body.dispatchEvent(new DragEvent(type!, { bubbles: true, cancelable: true, dataTransfer: data }));
    }, [type, base64]);
    await drag("dragover");
    await expect(page.getByText("Drop the room's sketch")).toBeVisible();
    await drag("drop");
    await expect(page.getByText("Drop the room's sketch")).toBeHidden();
    await expect(sketchOf(app).getByRole("heading", { name: "Drawing intake needs an AI model that reads images" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sketchOf(app)).toBeHidden();

    await app.step("Design");
    await drag("dragover");
    await expect(page.getByText("Drop to convert to 3D")).toBeVisible();
    await drag("drop");
    await expect(page.getByRole("dialog", { name: /room\.png/ }).getByRole("button", { name: /^Validate/ })).toBeVisible();
  });
});
