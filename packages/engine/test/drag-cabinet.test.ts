import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { cabinetOverlaps, cabinetYs, dragCabinet, frontEdges, parseDesign, parseProfile, sampleSwissWorkshop } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, more: object = {}) =>
  ({ id, width, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const at = (d: Design) => { const e = frontEdges(d); return Object.fromEntries(d.cabinets.map((c, k) => [c.id, e[k]!.left])); };
const z = (d: Design, id: string) => d.cabinets.find((c) => c.id === id)!.placement?.z ?? 0;
const T = { tolerance: 40 };

describe("a cabinet dragged by hand", () => {
  it("closes a gap: its side goes against the other's, and says so", () => {
    const d = design(cab("b1", 600, 870), cab("b2", 600, 870, { placement: { x: 750, y: 0 } }));
    const r = dragCabinet(d, profile, "b2", { x: -120 }, T);
    expect(at(r.design)).toEqual({ b1: 0, b2: 600 });
    expect(r.snaps).toEqual([{ axis: "x", at: 600, with: "b1", kind: "touch" }]);
    // Without snapping it goes where it is put.
    expect(at(dragCabinet(d, profile, "b2", { x: -120 }, { ...T, free: true }).design)).toEqual({ b1: 0, b2: 630 });
  });

  it("is separated from the row: the others stay where they are, on the floor", () => {
    const d = design(cab("b1", 600, 870), cab("b2", 600, 870), cab("b3", 600, 870));
    const r = dragCabinet(d, profile, "b2", { x: 0, y: 300 }, T);
    expect(at(r.design)).toEqual({ b1: 0, b2: 600, b3: 1200 });
    expect(cabinetYs(r.design).get("b2")).toBe(300);
    expect(cabinetYs(r.design).get("b3")).toBe(0);
    for (const id of ["b1", "b2", "b3"]) expect(z(r.design, id)).toBe(0);
    // Out of the row and back: it opens a gap after b1, b3 does not follow.
    const away = dragCabinet(d, profile, "b2", { x: 0, y: 700 }, T).design;
    const right = dragCabinet(away, profile, "b2", { x: 1500 }, T).design;
    expect(at(right)).toMatchObject({ b1: 0, b3: 1200 });
  });

  it("stops against a cabinet in its way, nothing is pushed; past it, it goes on", () => {
    const d = design(cab("b1", 600, 870), cab("b2", 600, 870), cab("b3", 600, 870, { placement: { x: 1500, y: 0 } }));
    const r = dragCabinet(d, profile, "b2", { x: 500 }, T);
    expect(at(r.design)).toEqual({ b1: 0, b2: 900, b3: 1500 });
    expect(r.stopped).toEqual(["b3"]);
    expect(r.snaps).toEqual([{ axis: "x", at: 1500, with: "b3", kind: "touch" }]);
    // Far enough, free on the other side.
    expect(at(dragCabinet(d, profile, "b2", { x: 1600 }, T).design)).toEqual({ b1: 0, b2: 2200, b3: 1500 });
    expect(cabinetOverlaps(r.design, profile)).toEqual([]);
  });

  it("puts its front in line with another's, within the tolerance only", () => {
    const d = design(cab("b1", 600, 870), cab("b2", 600, 870, { placement: { x: 900, y: 30 } }));
    const r = dragCabinet(d, profile, "b2", { x: 0, y: -20 }, T);
    expect(cabinetYs(r.design).get("b2")).toBe(0);
    expect(r.snaps).toContainEqual({ axis: "y", at: 0, with: "b1", kind: "align" });
    expect(cabinetYs(dragCabinet(d, profile, "b2", { y: -20 }, { tolerance: 5 }).design).get("b2")).toBe(10);
  });

  it("hangs a wall unit level with the next one, its side in line with the base unit's below", () => {
    const d = design(cab("b1", 600, 870), cab("b2", 800, 870),
      cab("w1", 600, 700, { depth: 350, placement: { x: 0, y: 0, z: 1400 } }), cab("w2", 500, 700, { depth: 350, placement: { x: 1000, y: 0, z: 1500 } }));
    const r = dragCabinet(d, profile, "w2", { x: -110, z: -80 }, T);
    expect(z(r.design, "w2")).toBe(1400);
    expect(r.snaps).toContainEqual({ axis: "z", at: 1400, with: "w1", kind: "level" });
    // Its right side on b2's right side (1400).
    expect(at(r.design).w2).toBe(900);
    expect(r.snaps).toContainEqual({ axis: "x", at: 1400, with: "b2", kind: "align" });
    // A wall unit does not move front to back, nor below the floor.
    expect(cabinetYs(dragCabinet(d, profile, "w2", { y: 200 }, T).design).get("w2")).toBe(0);
    expect(z(dragCabinet(d, profile, "w1", { x: 3000, z: -5000 }, T).design, "w1")).toBe(0);
  });

  it("moves a turned corner cabinet with its turn, its side against the row's end", () => {
    const d = design(cab("b1", 1000, 870), cab("c", 900, 870, { placement: { x: 1700, y: 0, rotation: 90 } }));
    const r = dragCabinet(d, profile, "c", { x: -125 }, T);
    const c = r.design.cabinets.find((x) => x.id === "c")!;
    expect(c.placement!.rotation).toBe(90);
    // Turned a quarter, it stands to the left of its corner, as deep as it is: its left side on b1's right side.
    expect(c.placement!.x).toBe(1560);
    expect(r.snaps.some((s) => s.axis === "x" && s.with === "b1" && s.kind === "touch")).toBe(true);
  });
});

describe("the row after a cabinet placed back in it", () => {
  it("does not go back into the cabinets already there", () => {
    // b2 behind b1, narrower: b3 still comes after b1.
    const d = design(cab("b1", 600, 870), cab("b2", 300, 870, { placement: { x: 0, y: 600 } }), cab("b3", 600, 870));
    expect(at(d)).toEqual({ b1: 0, b2: 0, b3: 600 });
    expect(cabinetOverlaps(d, profile)).toEqual([]);
  });
});
