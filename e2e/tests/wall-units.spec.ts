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
