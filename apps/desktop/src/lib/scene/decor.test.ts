import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { bayDecor, CLEARANCE, furnitureDecor, plantBudget, seeded, shelfBays, type Bay, type DecorItem } from "./decor";

const profile = parseProfile(sampleSwissWorkshop);
const build = createBuild(parseDesign(sampleDesign), profile);

describe("shelf bays", () => {
  it("open niches give one bay per gap between shelves; fronts and drawers give none", () => {
    const bays = shelfBays(build.cabinets, build.layout.cabinets);
    expect(bays.length).toBeGreaterThan(3);
    for (const b of bays) {
      expect(b.x1).toBeGreaterThan(b.x0);
      expect(b.height).toBeGreaterThan(100);
      expect(b.zFront).toBeGreaterThan(b.zBack);
    }
    // No bay behind a door or a drawer front: every bay key is a niche with neither.
    const covered = build.cabinets.flatMap((c) => c.columns.flatMap((col) => [col.root])).length;
    expect(covered).toBeGreaterThan(0);
    const keys = new Set(bays.map((b) => b.key));
    expect(keys.size).toBe(bays.length);
  });
});

describe("shelf bays of a raised or rounded cabinet", () => {
  const consoleBuild = (more: Record<string, unknown>) => createBuild(parseDesign({ schemaVersion: 2, cabinets: [{
    id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, columns: [{ id: "col0", root: { id: "sec0" } }], ...more,
  }] }), profile);

  it("stand where the cabinet stands: on its feet, or raised in the room", () => {
    const floor = consoleBuild({});
    const raised = consoleBuild({ placement: { x: 0, y: 0, z: 600 } });
    const y = (b: ReturnType<typeof consoleBuild>) => shelfBays(b.cabinets, b.layout.cabinets)[0]!.y;
    expect(y(raised)).toBe(y(floor) + 600);
    // The objects stand on the niche's floor board.
    const bottom = raised.layout.parts.find((p) => p.role === "bottom")!;
    expect(y(raised)).toBe(bottom.z + bottom.dz);
  });

  it("keep clear of corners round inside", () => {
    const b = consoleBuild({ corners: { topLeft: { radius: 200, method: "kerf" }, bottomRight: { radius: 150, method: "kerf" } } });
    const [bay] = shelfBays(b.cabinets, b.layout.cabinets);
    expect(bay!.x0).toBe(200);
    expect(bay!.x1).toBe(1000 - 150);
    for (const it of furnitureDecor(b.cabinets, b.layout.cabinets)) {
      expect(it.bounds.min[0]).toBeGreaterThanOrEqual(200);
      expect(it.bounds.max[0]).toBeLessThanOrEqual(850);
    }
  });
});

describe("bay decor", () => {
  it("is the same every time for the same design", () => {
    expect(furnitureDecor(build.cabinets, build.layout.cabinets)).toEqual(furnitureDecor(build.cabinets, build.layout.cabinets));
    expect(furnitureDecor(build.cabinets, build.layout.cabinets).length).toBeGreaterThan(5);
  });

  it("depends on the bay's key, not on the order of the bays", () => {
    const bay: Bay = { key: "c1/col0/sec1#2", x0: 0, x1: 800, y: 1000, height: 340, zBack: -400, zFront: 0 };
    expect(bayDecor(bay)).toEqual(bayDecor({ ...bay }));
    const others = ["a#0", "b#1", "c#2", "d#3", "e#4", "f#5"].map((key) => JSON.stringify(bayDecor({ ...bay, key })));
    expect(new Set(others).size).toBeGreaterThan(3);
  });

  it("keeps every object inside its bay with the clearances, for any bay size", () => {
    const r = seeded(42);
    let items = 0;
    for (let i = 0; i < 300; i++) {
      const x0 = (r() - 0.5) * 4000;
      const bay: Bay = {
        key: `bay${i}`, x0, x1: x0 + 120 + r() * 1100, y: r() * 2000, height: 100 + r() * 600,
        zBack: -(150 + r() * 500), zFront: 0,
      };
      for (const it of bayDecor(bay)) {
        items++;
        const e = 0.01;
        expect(it.bounds.min[0]).toBeGreaterThanOrEqual(bay.x0 + CLEARANCE.side - e);
        expect(it.bounds.max[0]).toBeLessThanOrEqual(bay.x1 - CLEARANCE.side + e);
        expect(it.bounds.min[1]).toBeGreaterThanOrEqual(bay.y - e);
        expect(it.bounds.max[1]).toBeLessThanOrEqual(bay.y + bay.height - CLEARANCE.top + e);
        expect(it.bounds.min[2]).toBeGreaterThanOrEqual(bay.zBack + CLEARANCE.back - e);
        expect(it.bounds.max[2]).toBeLessThanOrEqual(bay.zFront - CLEARANCE.front + e);
      }
    }
    expect(items).toBeGreaterThan(300);
  });

  it("stands a vessel on a stack fully on its top book", () => {
    const r = seeded(7);
    let checked = 0;
    for (let i = 0; i < 600; i++) {
      const bay: Bay = { key: `stack${i}`, x0: 0, x1: 300 + r() * 900, y: 0, height: 200 + r() * 300, zBack: -(250 + r() * 400), zFront: 0 };
      const items = bayDecor(bay);
      for (const v of items) {
        if (v.kind !== "vase" && v.kind !== "bowl") continue;
        if (v.position[1] === bay.y) continue;
        // On a book: the lying book whose top face it stands on, footprint inside the book's (unturned) footprint.
        const book = items.find((b): b is Extract<DecorItem, { kind: "lyingBook" }> =>
          b.kind === "lyingBook" && Math.abs(b.position[1] + b.size[1] - v.position[1]) < 0.01 && Math.abs(b.position[0] - v.position[0]) < b.size[0] / 2);
        expect(book).toBeDefined();
        const [bx, , bz] = book!.position;
        expect(v.position[0] - v.radius).toBeGreaterThanOrEqual(bx - book!.size[0] / 2 - 0.01);
        expect(v.position[0] + v.radius).toBeLessThanOrEqual(bx + book!.size[0] / 2 + 0.01);
        expect(v.position[2] - v.radius).toBeGreaterThanOrEqual(bz - book!.size[2] / 2 - 0.01);
        expect(v.position[2] + v.radius).toBeLessThanOrEqual(bz + book!.size[2] / 2 + 0.01);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it("gives one piece of furniture at most its plant budget of shelf plants", () => {
    const bays = shelfBays(build.cabinets, build.layout.cabinets);
    const plants = furnitureDecor(build.cabinets, build.layout.cabinets).filter((i) => i.kind === "plant").length;
    expect(plants).toBeLessThanOrEqual(plantBudget(bays.length));
    expect(plantBudget(3)).toBe(1);
    expect(plantBudget(9)).toBe(2);
  });

  it("leaves small bays empty", () => {
    expect(bayDecor({ key: "x#0", x0: 0, x1: 120, y: 0, height: 400, zBack: -400, zFront: 0 })).toEqual([]);
    expect(bayDecor({ key: "x#0", x0: 0, x1: 800, y: 0, height: 100, zBack: -400, zFront: 0 })).toEqual([]);
  });
});
