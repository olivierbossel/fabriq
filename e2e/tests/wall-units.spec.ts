import { expect, test } from "./fixtures";

type Cabinet = { id: string; placement?: { x: number } };

test("a wall unit stays over its base unit when a cabinet is added before them; undo", async ({ app, page }) => {
  await app.openSample();
  // A tall unit, then a base unit with a wall unit over it.
  await page.evaluate(() => {
    const box = (id: string, height: number, front?: object) => ({ id, width: 600, height, depth: 400, columns: [{ id: "col0", root: { id: "sec0", ...(front ? { front } : {}) } }] });
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [box("tall", 2000), box("base", 800), { ...box("wall", 600, { kind: "lift_up" }), placement: { x: 600, y: 0, z: 1400 } }];
      delete design.meubles[0].trims;
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByRole("img", { name: /^3D view of 3 cabinets/ })).toBeVisible();
  const wallX = async () => {
    const data = await app.storage("timbr.projects") as { projects: { designJson: string }[] };
    return (JSON.parse(data.projects[0]!.designJson).meubles[0].cabinets as Cabinet[]).find((c) => c.id === "wall")?.placement?.x;
  };
  expect(await wallX()).toBe(600);
  await page.keyboard.press("ControlOrMeta+d");
  await expect(page.getByRole("img", { name: /^3D view of 4 cabinets/ })).toBeVisible();
  await expect.poll(wallX).toBe(1200);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(wallX).toBe(600);
});

test.describe("cabinets in the same place", () => {
  type Saved = { projects: { designJson: string }[] };
  /** Two tall units, base units and wall units at these places, the first inside the tall one when under 600. */
  const open = async (app: import("./fixtures").App, page: import("@playwright/test").Page, walls: number[], bases = 2) => {
    await app.openSample();
    await page.evaluate(([at, n]) => {
      const box = (id: string, name: string, height: number, front?: object) => ({ id, name, width: 600, height, depth: 400, columns: [{ id: "col0", root: { id: "sec0", ...(front ? { front } : {}) } }] });
      const data = JSON.parse(localStorage.getItem("timbr.projects")!);
      for (const p of data.projects) {
        const design = JSON.parse(p.designJson);
        design.meubles[0].cabinets = [box("tall", "Column", 2200, { kind: "lift_up" }), ...Array.from({ length: n as number }, (_, i) => box(`base${i}`, `Base ${i + 1}`, 800)),
          ...(at as number[]).map((x, i) => ({ ...box(`wall${i}`, `Wall ${i + 1}`, 600, { kind: "lift_up" }), placement: { x, y: 0, z: 1400 } }))];
        delete design.meubles[0].trims;
        p.designJson = JSON.stringify(design);
      }
      localStorage.setItem("timbr.projects", JSON.stringify(data));
    }, [walls, bases] as const);
    await page.reload();
    await expect(page.getByRole("img", { name: /^3D view of/ })).toBeVisible();
  };
  const places = async (app: import("./fixtures").App) => {
    const data = await app.storage("timbr.projects") as Saved;
    return (JSON.parse(data.projects[0]!.designJson).meubles[0].cabinets as Cabinet[]).filter((c) => c.placement).map((c) => c.placement!.x);
  };

  test("an old project says which ones, outlines them, and moves them to a free place; undo, kept after a reload", async ({ app, page }) => {
    await open(app, page, [0]);
    const notice = page.getByRole("group", { name: "Two cabinets in the same place" });
    await expect(notice).toContainText("Wall 1 is inside Column");
    await expect(page.locator("[data-clash]")).toHaveCount(2);
    await page.screenshot({ path: test.info().outputPath("notice.png") });
    await notice.getByRole("button", { name: "Move to a free place" }).click();
    await expect(notice).toHaveCount(0);
    await expect(page.locator("[data-clash]")).toHaveCount(0);
    await expect.poll(() => places(app)).toEqual([600]);
    await page.getByRole("button", { name: "Undo" }).first().click();
    await expect(notice).toBeVisible();
    await notice.getByRole("button", { name: "Move to a free place" }).click();
    await app.save();
    await page.reload();
    await expect(page.getByRole("img", { name: /^3D view of/ })).toBeVisible();
    await expect(notice).toHaveCount(0);
    expect(await places(app)).toEqual([600]);
  });

  test("without a free place, each button fixes it; undo, kept after a reload", async ({ app, page }) => {
    // Two wall units inside two tall ones; the second tall one is empty.
    await open(app, page, [0, 600], 0);
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem("timbr.projects")!);
      for (const p of data.projects) {
        const design = JSON.parse(p.designJson);
        design.meubles[0].cabinets.splice(1, 0, { id: "empty", name: "Spare", width: 1200, height: 2200, depth: 400, columns: [{ id: "col0", root: { id: "sec0" } }] });
        p.designJson = JSON.stringify(design);
      }
      localStorage.setItem("timbr.projects", JSON.stringify(data));
    });
    await page.reload();
    const notice = page.getByRole("group", { name: "Two cabinets in the same place" });
    await expect(notice).toContainText("No free place at this height");
    await expect(notice.getByRole("button")).toHaveCount(4);
    await page.screenshot({ path: test.info().outputPath("fixes.png") });
    const undo = page.getByRole("button", { name: "Undo" }).first();
    const fix = (name: RegExp) => notice.getByRole("button", { name }).click();

    // Pointed at or reached by key, a button lights every cabinet it is about, in the plan and in 3D.
    const pointed = async () => (await page.locator("[data-pointed]").evaluateAll((list) => list.map((e) => e.getAttribute("data-pointed")))).sort();
    const model = page.getByRole("img", { name: /^3D view of/ });
    const picture = async () => (await model.screenshot()).toString("base64");
    await page.mouse.move(2, 2);
    await page.waitForTimeout(500);
    const rest = await picture();
    await notice.getByRole("button", { name: /^Lower Spare/ }).hover();
    await expect.poll(pointed).toEqual(["empty", "wall0", "wall1"]);
    await expect.poll(async () => (await picture()) === rest).toBe(false);
    await page.screenshot({ path: test.info().outputPath("pointed.png") });
    await notice.getByRole("button", { name: /^Delete/ }).hover();
    await expect.poll(pointed).toEqual(["wall0", "wall1"]);
    await page.mouse.move(2, 2);
    await expect.poll(pointed).toEqual([]);
    await notice.getByRole("button", { name: /right end/ }).focus();
    await expect.poll(pointed).toEqual(["wall0", "wall1"]);
    await notice.getByText("Wall 1 is inside Column").hover();
    await expect.poll(pointed).toEqual(["tall", "wall0"]);

    await fix(/^Add 2 base units/);
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole("img", { name: /^3D view of 6 cabinets/ })).toBeVisible();
    await undo.click();
    await fix(/right end/);
    await expect(notice).toHaveCount(0);
    await expect.poll(() => places(app)).toEqual([1800, 2400]);
    await undo.click();
    await fix(/^Delete Wall 1, Wall 2/);
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole("img", { name: /^3D view of 2 cabinets/ })).toBeVisible();
    await undo.click();
    await fix(/^Lower Spare/);
    await expect(notice).toHaveCount(0);
    await expect(page.locator("[data-clash]")).toHaveCount(0);
    // The second one is over it already and stays; the first goes beside it.
    await expect.poll(() => places(app)).toEqual([1200, 600]);
    await app.save();
    await page.reload();
    await expect(page.getByRole("img", { name: /^3D view of 4 cabinets/ })).toBeVisible();
    await expect(notice).toHaveCount(0);
    expect(await places(app)).toEqual([1200, 600]);
  });

  test("a base unit made tall sends the wall unit over it to a free place, with a message to undo", async ({ app, page }) => {
    await open(app, page, [600]);
    await page.getByRole("complementary").getByRole("combobox", { name: "Cabinet" }).click();
    await page.getByRole("option", { name: /Base 1/ }).click();
    await page.getByRole("button", { name: /^Dimensions/ }).first().click();
    await page.getByRole("textbox", { name: "Height" }).fill("2200");
    await page.keyboard.press("Enter");
    const message = page.locator("[data-sonner-toast]").filter({ hasText: "Wall 1 moved to a free place" });
    await expect(message).toBeVisible();
    await expect.poll(() => places(app)).toEqual([1200]);
    await message.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => places(app)).toEqual([600]);
  });

  test("a wall unit is moved along the wall by its field and by dragging, never into another cabinet; Escape puts it back", async ({ app, page }) => {
    await open(app, page, [600], 4);
    await page.getByRole("complementary").getByRole("combobox", { name: "Cabinet" }).click();
    await page.getByRole("option", { name: /Wall 1/ }).click();
    await page.getByRole("button", { name: /^Dimensions/ }).first().click();
    const left = page.getByRole("textbox", { name: "From left" });
    await left.fill("900");
    await page.keyboard.press("Enter");
    await expect.poll(() => places(app)).toEqual([900]);
    await left.fill("100");
    await page.keyboard.press("Enter");
    await expect(left).toHaveValue("600");
    await expect.poll(() => places(app)).toEqual([600]);

    // Dragged by one cabinet's width, a little off: it lines up.
    const wall = page.locator('[data-cabinet="wall0"]');
    const box = (await wall.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + box.width / 2, y, { steps: 4 });
    await page.mouse.move(x + box.width + 4, y, { steps: 4 });
    await page.mouse.up();
    await expect(left).toHaveValue("1200");
    await expect.poll(() => places(app)).toEqual([1200]);
    // The whole unit is still shown: the drag did not open the cabinet.
    await expect(wall).toBeVisible();

    await page.mouse.move(x + box.width, y);
    await page.mouse.down();
    await page.mouse.move(x + 2 * box.width, y, { steps: 4 });
    await expect(left).not.toHaveValue("1200");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(left).toHaveValue("1200");
    expect(await places(app)).toEqual([1200]);
  });
});
