import { describe, expect, it } from "vitest";
import { deriveParts, hingeCount, parseProfile, selectSlide, type AnyDesignInput, type PartLine } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const noBackPlinth = profileWith((p) => { p.construction.back.type = "none"; p.construction.base = { type: "plinth", height: 80 }; });
const one = (cab: Record<string, unknown>): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...cab } as never] });
const byRole = (parts: PartLine[], role: string) => parts.filter((p) => p.role === role);
const qty = (parts: PartLine[], role: string) => byRole(parts, role).reduce((s, p) => s + p.quantity, 0);

describe("carcass", () => {
  it("600x800x560 with plinth and no back", () => {
    const r = deriveParts(one({ width: 600, height: 800, depth: 560, columns: [{ sections: [{ kind: "open" }] }] }), noBackPlinth);
    const sides = byRole(r.parts, "side");
    expect(qty(r.parts, "side")).toBe(2);
    for (const s of sides) expect([s.length, s.width, s.thickness]).toEqual([720, 560, 19]);
    for (const role of ["top", "bottom"]) {
      const [p] = byRole(r.parts, role);
      expect([p!.length, p!.width, p!.thickness, p!.quantity]).toEqual([562, 560, 19, 1]);
    }
    // The plinth front; behind it, a foot in each corner.
    expect(qty(r.parts, "plinth")).toBe(1);
    expect(r.hardware.filter((h) => h.kind === "foot").reduce((s, h) => s + h.quantity, 0)).toBe(4);
    expect(byRole(r.parts, "back")).toEqual([]);
  });

  it("inset back enlarges by the groove and shortens inner parts", () => {
    const p = profileWith((x) => { x.construction.base = { type: "none", height: 0 }; });
    const r = deriveParts(one({ width: 1000, height: 800, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 1 }] }, { sections: [{ kind: "open" }, { kind: "open" }] }] }), p);
    const [back] = byRole(r.parts, "back");
    expect([back!.length, back!.width, back!.thickness]).toEqual([1000 - 38 + 16, 800 - 38 + 16, 3]);
    // inner depth = 400 - 10 (inset from rear) - 3 (back)
    expect(byRole(r.parts, "upright")[0]!.width).toBe(387);
    expect(byRole(r.parts, "fixed_shelf")[0]!.width).toBe(387);
    expect(byRole(r.parts, "adjustable_shelf")[0]!.width).toBe(367);
    expect(byRole(r.parts, "side")[0]!.width).toBe(400);
    expect(byRole(r.parts, "side")[0]!.operations.grooves).toBe(1);
  });

  it("overlay back covers the rear and reduces side depth", () => {
    const p = profileWith((x) => { x.construction.back.type = "overlay"; x.construction.base = { type: "none", height: 0 }; });
    const r = deriveParts(one({ width: 600, height: 800, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }), p);
    const [back] = byRole(r.parts, "back");
    expect([back!.length, back!.width]).toEqual([600, 800]);
    expect(byRole(r.parts, "side")[0]!.width).toBe(397);
    expect(byRole(r.parts, "top")[0]!.width).toBe(397);
  });

  it("feet base lists feet and no plinth", () => {
    const p = profileWith((x) => { x.construction.base = { type: "feet", height: 100 }; x.construction.footId = "foot-adj"; });
    const r = deriveParts(one({ width: 1200, height: 800, depth: 400, columns: [{ sections: [{ kind: "open" }] }, { sections: [{ kind: "open" }] }] }), p);
    expect(byRole(r.parts, "plinth")).toEqual([]);
    expect(r.hardware.find((h) => h.kind === "foot")?.quantity).toBe(6);
    expect(byRole(r.parts, "side")[0]!.length).toBe(700);
  });
});

describe("fronts and drawers", () => {
  const p = profileWith((x) => { x.construction.back.type = "none"; x.construction.base = { type: "none", height: 0 }; });

  it("single door over a 600x720 carcass is 597x717", () => {
    // over the whole carcass (its sides, top and bottom are outer boards), less half the gap at each edge
    const r = deriveParts(one({ width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }] }), p);
    const [door] = byRole(r.parts, "door");
    expect([door!.width, door!.length, door!.quantity]).toEqual([597, 717, 1]);
    expect(door!.edges).toEqual({ length1: "ABS-W1000-2", length2: "ABS-W1000-2", width1: "ABS-W1000-2", width2: "ABS-W1000-2" });
  });

  it("double door splits into two leaves separated by the gap", () => {
    const r = deriveParts(one({ width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "double" }] }] }), p);
    const [door] = byRole(r.parts, "door");
    expect([door!.width, door!.quantity]).toEqual([297, 2]); // (597 - 3) / 2
  });

  it("selects the longest slide that fits: 540 depth, 10 clearance -> 500", () => {
    const prof = parseProfile(p);
    expect(selectSlide(prof, 530)?.slideLength).toBe(500);
    const r = deriveParts(one({ width: 600, height: 720, depth: 540, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] }), p);
    expect(r.hardware.find((h) => h.kind === "slide")).toMatchObject({ hardwareId: "slide-500", quantity: 3 });
    const fronts = byRole(r.parts, "drawer_front");
    expect(fronts).toHaveLength(1);
    // (720 - 3 - 2 × 3) / 3
    expect([fronts[0]!.length, fronts[0]!.width, fronts[0]!.quantity]).toEqual([597, 237, 3]);
    expect(qty(r.parts, "drawer_side")).toBe(6);
    expect(byRole(r.parts, "drawer_side")[0]!.length).toBe(500);
    expect(qty(r.parts, "drawer_bottom")).toBe(3);
  });
});

describe("hardware", () => {
  it("1700 mm leaf gets 4 hinges", () => {
    expect(hingeCount(parseProfile(profileWith()), 1700)).toBe(4);
  });

  it("lists hinges, pins, connectors and handles", () => {
    const p = profileWith((x) => { x.construction.back.type = "none"; x.construction.base = { type: "none", height: 0 }; });
    const r = deriveParts(one({ width: 600, height: 1738, depth: 560, columns: [{ sections: [{ kind: "door", door: "right", shelves: 3 }] }] }), p);
    const q = Object.fromEntries(r.hardware.map((h) => [h.kind, h.quantity]));
    // opening 1738 - 2x19 = 1700, leaf 1700 + 19 - 3 = 1716 -> 4 hinges
    expect(q).toEqual({ hinge: 4, shelf_pin: 12, connector: 8, handle: 1 });
  });
});

describe("merging and determinism", () => {
  const design = one({ width: 800, height: 2000, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 4 }] }] });

  it("4 identical adjustable shelves merge to one line of quantity 4", () => {
    const r = deriveParts(design, profileWith());
    const shelves = byRole(r.parts, "adjustable_shelf");
    expect(shelves).toHaveLength(1);
    expect(shelves[0]!.quantity).toBe(4);
    expect(shelves[0]!.sources).toHaveLength(4);
  });

  it("derives the same result twice", () => {
    expect(deriveParts(design, profileWith())).toEqual(deriveParts(design, profileWith()));
  });

  it("numbers lines P01.. in cabinet, role, size order", () => {
    const r = deriveParts(design, profileWith());
    expect(r.parts.map((p) => p.id)).toEqual(r.parts.map((_, i) => `P${String(i + 1).padStart(2, "0")}`));
    expect(r.parts[0]!.role).toBe("side");
  });
});
