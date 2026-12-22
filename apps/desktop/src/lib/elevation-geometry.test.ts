import { deriveParts, machineParts, parseProfile, sampleSwissWorkshop, templateDesign, toCabinet, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import { elevationGeometry } from "./elevation-geometry";

describe("elevation geometry", () => {
  const cab = deriveParts(sampleDesign, sampleSwissWorkshop).cabinets[0]!;
  const g = elevationGeometry(cab, 3);

  it("has the carcass, the fixed and adjustable shelves and every front of the sample", () => {
    expect(g.carcass.map((r) => r.source)).toEqual(["c1/sideL", "c1/sideR", "c1/top", "c1/bottom", "c1/upright1", "c1/upright2"]);
    // The plinth front is a piece of the unit: the cabinet's share of it, named after it.
    expect(g.unit.map((r) => r.source)).toEqual(["@unit/plinth-c1"]);
    expect(g.inner).toHaveLength(3);
    expect(g.shelves).toHaveLength(2 * 3 + 2);
    expect(g.fronts.filter((f) => f.kind === "door")).toHaveLength(4);
    expect(g.fronts.filter((f) => f.kind === "drawer")).toHaveLength(3);
    expect(g.openings).toHaveLength(6);
  });

  it("keeps the door gap between fronts and points the swing of doors at their handle", () => {
    const [l, r] = g.fronts.filter((f) => f.source.startsWith("c1/col0/sec0/door"));
    expect(r!.x - (l!.x + l!.w)).toBeCloseTo(3);
    // The left leaf is hinged on the left, its handle on the right; the right leaf the other way round.
    expect(l!.swing!.map((p) => p[0])).toEqual([l!.x, l!.x + l!.w, l!.x]);
    expect(r!.swing!.map((p) => p[0])).toEqual([r!.x + r!.w, r!.x, r!.x + r!.w]);
    for (const f of [l!, r!]) expect(Math.abs(f.handle!.x1 - f.swing![1]![0])).toBeLessThan(f.w / 2);
    const drawers = g.fronts.filter((f) => f.kind === "drawer");
    expect(drawers[1]!.z - (drawers[0]!.z + drawers[0]!.h)).toBeCloseTo(3);
  });

  it("draws version 2 elements where the engine puts them: flaps, panels, glass, nested compartments, cut-outs", () => {
    const d = templateDesign("tv_unit");
    d.cabinets[0]!.columns[0]!.root.front = { kind: "lift_up" };
    d.cabinets[0]!.columns[2]!.root = { id: "sec0", split: { along: "width", children: [{ id: "a", front: { kind: "panel" } }, { id: "b" }] } };
    const r = deriveParts(d, sampleSwissWorkshop);
    const v = elevationGeometry(r.cabinets[0]!);
    expect(v.fronts.map((f) => [f.kind, f.source])).toEqual([["flap", "c1/col0/sec0/flap"], ["panel", "c1/col2/a/panel"]]);
    expect(v.fronts[0]!.swing![1]![1]).toBeCloseTo(v.fronts[0]!.z); // lifts up: it opens at the bottom
    expect(v.fronts.every((f) => !f.handle)).toBe(true); // push to open, and a fixed panel
    expect(v.inner.map((x) => x.source)).toEqual(["c1/col2/a/right"]);
    expect(v.shelves.map((x) => [x.kind, x.source])).toEqual([["shelf", "c1/col0/sec0/shelf0"], ["glass", "c1/col1/sec0/shelf0"]]);
    expect(v.cutouts).toEqual([expect.objectContaining({ source: "c1/col1/sec0/cutout0", shape: "round", w: 60 })]);
    expect(v.openings.map((o) => [o.path, o.column, o.section])).toEqual([["c1/col0/sec0", 0, 0], ["c1/col1/sec0", 1, 0], ["c1/col2/a", 2, 0], ["c1/col2/b", 2, 0]]);
    // Feet: no plinth front.
    expect(v.unit.map((x) => x.source)).not.toContain("@unit/plinth-c1");
  });
});

describe("elevation geometry of columns of their own size", () => {
  it("draws a lower column's own top, bottom and the step upright from the base", () => {
    const d = structuredClone(sampleDesign);
    const cabinet = d.cabinets[0]!;
    cabinet.columns[2]!.height = cabinet.height - 400;
    const cab = deriveParts(d, sampleSwissWorkshop).cabinets[0]!;
    const g = elevationGeometry(cab);
    const src = g.carcass.map((r) => r.source);
    expect(src).toContain("c1/top0");
    expect(src).toContain("c1/top2");
    expect(src).not.toContain("c1/top");
    const right = g.carcass.find((r) => r.source === "c1/sideR")!;
    const left = g.carcass.find((r) => r.source === "c1/sideL")!;
    expect(left.h - right.h).toBeCloseTo(400);
    const step = g.carcass.find((r) => r.source === "c1/upright2")!;
    expect(step.z).toBeCloseTo(cab.baseHeight);
    expect(step.z + step.h).toBeCloseTo(cabinet.height);
    const t2 = g.carcass.find((r) => r.source === "c1/top2")!;
    expect(t2.z + t2.h).toBeCloseTo(cabinet.height - 400);
  });
});

describe("elevation geometry: handles", () => {
  /** The middle of each front's drilled handle holes, in the cabinet's frame (x, z). */
  const drilledCentres = (design: Design) => {
    const profile = parseProfile(sampleSwissWorkshop);
    const out = new Map<string, [number, number]>();
    const all = new Map<string, Array<[number, number, number]>>();
    for (const pm of machineParts(deriveParts(design, profile), profile).pieces) {
      for (const o of pm.operations) if (o.kind === "bore" && o.purpose === "handle") all.set(pm.piece.source, [...(all.get(pm.piece.source) ?? []), toCabinet(pm.frame, [o.x, o.y, o.z])]);
    }
    for (const [s, at] of all) out.set(s, [at.reduce((a, p) => a + p[0], 0) / at.length, at.reduce((a, p) => a + p[2], 0) / at.length]);
    return out;
  };

  it("draws every handle over its drilled holes (doors, flaps and drawers)", () => {
    for (const design of [sampleDesign, templateDesign("sideboard"), templateDesign("wardrobe"), { ...templateDesign("sideboard"), defaults: { handle: { kind: "model" as const, position: "top" as const, style: "knob" as const } } }]) {
      const cab = deriveParts(design, sampleSwissWorkshop).cabinets[0]!;
      const drilled = drilledCentres(design);
      const fronts = elevationGeometry(cab).fronts.filter((f) => f.handle);
      expect(fronts.length).toBeGreaterThan(0);
      for (const f of fronts) {
        const at = drilled.get(f.source);
        expect(at, f.source).toBeDefined();
        expect(Math.abs((f.handle!.x1 + f.handle!.x2) / 2 - at![0]), f.source).toBeLessThanOrEqual(0.2);
        expect(Math.abs((f.handle!.z1 + f.handle!.z2) / 2 - at![1]), f.source).toBeLessThanOrEqual(0.2);
      }
    }
  });
});

describe("elevation geometry: the feet behind the plinth front", () => {
  const cabinetOn = (base: object) => {
    const d = { schemaVersion: 2, cabinets: [{ id: "a", width: 1200, height: 870, depth: 560, base, columns: [{ id: "col0", root: { id: "sec0" } }] }] };
    return deriveParts(d, sampleSwissWorkshop).cabinets[0]!;
  };

  it("draws each place across the width once, from the floor to the cabinet's bottom", () => {
    const c = cabinetOn({ kind: "plinth", height: 100 });
    const g = elevationGeometry(c);
    const xs = [...new Set(c.plinthFeet!.at.map((f) => f.x))];
    expect(g.feet).toHaveLength(xs.length);
    expect(g.feet.map((f) => f.x + f.w / 2)).toEqual(xs);
    expect(g.feet.every((f) => f.h === 100)).toBe(true);
  });

  it("draws none without a plinth, or with a rear plinth board", () => {
    expect(elevationGeometry(cabinetOn({ kind: "none" })).feet).toEqual([]);
    const perCabinet = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" as const } } };
    const c = deriveParts({ schemaVersion: 2, cabinets: [{ id: "a", width: 600, height: 870, depth: 560, base: { kind: "plinth", height: 100 }, columns: [{ id: "col0", root: { id: "sec0" } }] }] }, perCabinet).cabinets[0]!;
    expect(elevationGeometry(c).feet).toEqual([]);
  });
});
