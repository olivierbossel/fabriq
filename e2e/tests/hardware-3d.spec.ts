import { expect, test } from "./fixtures";

type Page = import("@playwright/test").Page;

/** One cabinet with these elements inside, open or with a front. */
async function openWardrobe(page: Page, elements: object[], front?: object, more: object = {}) {
  await page.evaluate(([inside, front, more]) => {
    const data = JSON.parse(localStorage.getItem("timbr.projects")!);
    for (const p of data.projects) {
      const design = JSON.parse(p.designJson);
      design.meubles[0].cabinets = [{ id: "c1", width: 1000, height: 1200, depth: 500, columns: [{ id: "a", root: { id: "n", elements: inside, ...(front ? { front } : {}) } }], ...more }];
      delete design.meubles[0].trims;
      p.designJson = JSON.stringify(design);
    }
    localStorage.setItem("timbr.projects", JSON.stringify(data));
  }, [elements, front, more] as const);
  await page.reload();
  await expect(page.getByRole("img", { name: /^3D view of 1 cabinet/ })).toBeVisible();
}

/** How many points of the 3D view have the blue of a selected piece. */
async function blue(page: Page) {
  const png = (await page.getByRole("img", { name: /^3D view of/ }).screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    c.drawImage(image, 0, 0);
    const px = c.getImageData(0, 0, image.width, image.height).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 2]! - px[i]! > 70) n++;
    return n;
  }, png);
}

const RAIL = { id: "r", type: "rail", at: 900 };
const HOLE = { id: "h", type: "cutout", panel: "back", shape: "rect", width: 400, height: 300, u: 480, v: 450 };

test("a clothes rail is in the 3D view: pointed at and selected in 2D it lights up there, deleted it goes, undo brings it back", async ({ app, page }) => {
  await app.openSample();
  await openWardrobe(page, [RAIL]);
  const rail = page.locator('[data-source$="/r"]').first();
  await expect.poll(() => blue(page)).toBeLessThan(20);
  // A level line has no height: Playwright takes it for hidden, so the mouse goes to its middle.
  const onRail = async () => {
    const b = (await rail.evaluate((g) => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
    await page.mouse.move(b.x, b.y);
    return b;
  };
  const clickRail = async () => { const b = await onRail(); await page.mouse.click(b.x, b.y); };
  await onRail();
  await expect.poll(() => blue(page)).toBeGreaterThan(100);
  await clickRail();
  await page.mouse.move(2, 2);
  await expect.poll(() => blue(page)).toBeGreaterThan(100);
  await page.screenshot({ path: test.info().outputPath("rail.png") });

  await page.keyboard.press("Delete");
  await expect(page.locator('[data-source$="/r"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rail).toHaveCount(1);
  await clickRail();
  await page.mouse.move(2, 2);
  await expect.poll(() => blue(page)).toBeGreaterThan(100);
});

test("a hole in the back is open in the 3D view, in Design and in the render scene, and Build keeps its 3D view", async ({ app, page }) => {
  await app.openSample();
  const view = page.getByRole("img", { name: /^3D view of/ });
  /** Colour of the middle of the view, seen from the front. */
  const middle = async () => {
    const png = (await view.screenshot()).toString("base64");
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      c.drawImage(image, 0, 0);
      return [...c.getImageData(Math.round(image.width / 2), Math.round(image.height / 2), 1, 1).data.slice(0, 3)].join();
    }, png);
  };
  const front = async () => {
    await page.keyboard.press("Alt+1");
    let last = "";
    await expect.poll(async () => { const now = await middle(); const still = now === last; last = now; return still; }, { intervals: [500] }).toBe(true);
    return last;
  };
  /** Points of the render scene that are not the grey of the wall: the back panel is brown (hardboard). */
  const brown = async () => {
    await app.step("Render");
    const canvas = page.getByRole("main").locator("canvas").first();
    await expect(canvas).toBeVisible();
    const count = async () => {
      const png = (await canvas.screenshot()).toString("base64");
      return page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        c.drawImage(image, 0, 0);
        const px = c.getImageData(0, 0, image.width, image.height).data;
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i]! - px[i + 2]! > 15) n++;
        return n;
      }, png);
    };
    // Loaded (textures, light) once the count stays the same.
    let last = -1e9;
    await expect.poll(async () => { const now = await count(); const still = now > 0 && Math.abs(now - last) < 200; last = now; return still; }, { intervals: [1500] }).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`render-${last}.png`) });
    await app.step("Design");
    return last;
  };
  const hardboard = { materials: { back: { boardId: "HDF-3" } } };
  await openWardrobe(page, [], undefined, hardboard);
  const closed = await front();
  const closedRender = await brown();
  await openWardrobe(page, [HOLE], undefined, hardboard);
  const open = await front();
  expect(open).not.toBe(closed);
  await page.screenshot({ path: test.info().outputPath("hole.png") });

  expect(closedRender - await brown()).toBeGreaterThan(2000);

  await app.step("Build");
  await page.getByRole("radio", { name: "3D", exact: true }).click();
  await expect(view).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("build.png") });
});

test("a clothes rail right-clicked in the 3D view is deleted from its menu", async ({ app, page }) => {
  await app.openSample();
  await openWardrobe(page, [{ ...RAIL, at: 560 }]);
  await page.keyboard.press("Alt+1");
  await page.waitForTimeout(1000);
  const box = (await page.getByRole("img", { name: /^3D view of 1 cabinet/ }).boundingBox())!;
  const menu = page.getByRole("menu", { name: /^Rail/ });
  // The rail is thin: the middle of the cabinet from top to bottom, until it is under the pointer.
  for (let dy = -60; dy <= 60 && !(await menu.isVisible()); dy += 4) {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + dy, { button: "right" });
    await expect(page.getByRole("menu")).toHaveCount(1);
  }
  await menu.getByRole("menuitem", { name: /^Delete/ }).click();
  await expect(page.locator('[data-source$="/r"]')).toHaveCount(0);
});

test("Hide fronts takes away every kind of front, lift-up doors and fixed panels included, and brings them back", async ({ app, page }) => {
  await app.openSample();
  const view = page.getByRole("img", { name: /^3D view of/ });
  const middle = async () => page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    c.drawImage(image, 0, 0);
    return [...c.getImageData(Math.round(image.width / 2), Math.round(image.height / 2), 1, 1).data.slice(0, 3)].join();
  }, (await view.screenshot()).toString("base64"));
  /** The same once the camera and the light have settled. */
  const settled = async () => {
    let last = "";
    await expect.poll(async () => { const now = await middle(); const still = now === last; last = now; return still; }, { intervals: [600] }).toBe(true);
    return last;
  };
  for (const kind of ["hinged_left", "lift_up", "drop_down", "panel"]) {
    await openWardrobe(page, [], { kind });
    await page.getByRole("tab", { name: "Fronts", exact: true }).click(); // closed, which Interior opens
    await page.keyboard.press("Alt+1"); // seen from the front
    const hide = page.getByRole("button", { name: "Hide fronts" });
    const closed = await settled();
    await hide.click();
    await expect.poll(middle, { message: `${kind} hidden` }).not.toBe(closed);
    await page.screenshot({ path: test.info().outputPath(`${kind}.png`) });
    await hide.click();
    await expect.poll(middle, { message: `${kind} shown again` }).toBe(closed);
  }
});

for (const kind of ["fold_down", "pull_out"]) {
  test(`a ${kind} clothes rail opens and closes in the 3D view with Open fronts and with a click, and by its name in Scene`, async ({ app, page }) => {
    await app.openSample();
    await openWardrobe(page, [{ ...RAIL, kind }]);
    const view = page.getByRole("img", { name: /^3D view of 1 cabinet/ });
    await page.locator('[data-source$="/r"]').first().click({ force: true });
    await page.mouse.move(2, 2);
    await page.keyboard.press("Alt+4"); // from the corner: both ways of opening show
    /** Where the rail, selected so in blue, is in the 3D view: its middle, and a point well inside its thickest piece. */
    const where = async () => page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      c.drawImage(image, 0, 0);
      const px = c.getImageData(0, 0, image.width, image.height).data;
      const points: [number, number][] = [];
      for (let i = 0; i < px.length; i += 4) if (px[i + 2]! - px[i]! > 70) points.push([(i / 4) % image.width, Math.floor(i / 4 / image.width)]);
      if (!points.length) return null;
      const x = points.reduce((n, p) => n + p[0], 0) / points.length, y = points.reduce((n, p) => n + p[1], 0) / points.length;
      const lit = new Set(points.map((p) => p.join()));
      const around = ([px, py]: [number, number]) => { let n = 0; for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) if (lit.has(`${px + dx},${py + dy}`)) n++; return n; };
      const inside = points.reduce((a, b) => (around(b) > around(a) ? b : a));
      return { x: Math.round(x), y: Math.round(y), inside };
    }, (await view.screenshot()).toString("base64"));
    const settled = async () => {
      let last: Awaited<ReturnType<typeof where>> = null;
      await expect.poll(async () => { const now = await where(); const still = !!now && now.x === last?.x && now.y === last?.y; last = now; return still; }, { intervals: [600] }).toBe(true);
      return last!;
    };
    const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const clickRail = async () => {
      const b = (await view.boundingBox())!;
      const at = (await settled()).inside;
      await page.mouse.click(b.x + at[0], b.y + at[1]);
      await page.mouse.move(2, 2);
    };

    // Interior shows the fronts open, the rail with them.
    const open = await settled();
    await page.screenshot({ path: test.info().outputPath("open.png") });
    await clickRail();
    const closed = await settled();
    await page.screenshot({ path: test.info().outputPath("closed.png") });
    expect(apart(open, closed)).toBeGreaterThan(20);
    await clickRail();
    expect(apart(await settled(), open)).toBeLessThan(6);

    await page.getByRole("button", { name: "Open fronts" }).click();
    expect(apart(await settled(), open)).toBeGreaterThan(20);

    // In Scene, behind a pair of doors: switched on by its name it opens them with it, and a door shut takes it in.
    await openWardrobe(page, [{ ...RAIL, kind }], { kind: "double" });
    await app.step("Scene");
    await page.getByRole("tab", { name: "Units" }).click();
    await page.getByRole("radiogroup", { name: "Fronts" }).getByRole("radio", { name: "Custom" }).click();
    const rail = page.getByRole("switch", { name: "Rail 1" });
    const door = page.getByRole("switch", { name: "Left door" });
    await rail.click();
    await expect(rail).toBeChecked();
    await expect(door).toBeChecked();
    await expect(page.getByText("For rail")).toHaveCount(2);
    await page.waitForTimeout(1500); // the doors, then the rail
    await page.screenshot({ path: test.info().outputPath("scene.png") });
    await door.click();
    await expect(rail).not.toBeChecked();
  });
}

test("a clothes rail clicked in Scene opens", async ({ app, page }) => {
  await app.openSample();
  await openWardrobe(page, [{ ...RAIL, kind: "fold_down" }]);
  await app.step("Scene");
  await page.getByRole("tab", { name: "Units" }).click();
  await page.getByRole("radiogroup", { name: "Fronts" }).getByRole("radio", { name: "Custom" }).click();
  await page.getByRole("radio", { name: "Front", exact: true }).click();
  await page.waitForTimeout(1500);
  const rail = page.getByRole("switch", { name: "Rail 1" });
  await expect(rail).not.toBeChecked();
  const box = (await page.getByRole("main").locator("canvas").first().boundingBox())!;
  // The bar is thin: down the middle of the view until it is under the pointer (the pull rod hangs in the middle).
  for (let y = 0.2; y < 0.8 && !(await rail.isChecked()); y += 0.01) {
    await page.mouse.click(box.x + box.width / 2 + 25, box.y + box.height * y);
    await page.waitForTimeout(60);
  }
  await page.screenshot({ path: test.info().outputPath("clicked.png") });
  await expect(rail).toBeChecked();
});
