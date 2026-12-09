import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, type Design, type DesignInput } from "@timbr/engine";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sampleProject } from "../../sample-project";
import { frontMotions, HINGE_ANGLE, sceneHandles, type FrontMotion } from "./motion";
import {
  allFrontsOrder, boxOBB, customBase, shownEntries, frontList, frontRange, frontScene, openAllEntries, overlapAt, setFrontAmount, frontsMode, furnitureBoxes, MIN_ANGLE_DEG, MIN_EXTENSION, obbOverlap, openRequest, poseOBB, resolveOpenFronts, toggleFront, type OBB, type ResolvedFronts,
} from "./open-fronts";

const profile = parseProfile(sampleSwissWorkshop);
/** Fronts fully open, as stored. */
const E = (...sources: string[]) => sources.map((source) => ({ source, amount: 1 }));
const DEG = Math.PI / 180;

const build = (d: Design | DesignInput) => createBuild(parseDesign(d), profile, { nesting: false });
const sample = build(sampleProject.design);
const fullOf = (b: ReturnType<typeof build>) => frontMotions(b.cabinets, b.layout);
const angleDeg = (m: FrontMotion | undefined) => (m?.kind === "turn" ? Math.abs(m.angle) / DEG : 0);
const distance = (m: FrontMotion | undefined) => (m?.kind === "slide" ? m.distance : 0);

/** Pairs of overlapping boxes in the resolved poses: open fronts with each other and with everything still. */
function collisions(b: ReturnType<typeof build>, r: ResolvedFronts, extra: readonly OBB[] = []): string[] {
  const full = fullOf(b);
  const { fronts, still } = furnitureBoxes(b.layout, full, sceneHandles(b.cabinets, b.layout));
  const isOpen = (s: string) => {
    const m = r.motions.get(s)!;
    return m.kind === "slide" ? m.distance > 0 : m.angle !== 0;
  };
  const open = [...fronts.keys()].filter(isOpen);
  const posed = new Map(open.map((s) => [s, fronts.get(s)!.map((o) => poseOBB(o, r.motions.get(s)!))]));
  const fixed = [...still, ...extra, boxOBB([-1e5, -1000, -1e5], [1e5, 0, 1e5]), ...[...fronts].filter(([s]) => !isOpen(s)).flatMap(([, l]) => l)];
  const out: string[] = [];
  for (let i = 0; i < open.length; i++) {
    const a = posed.get(open[i]!)!;
    if (a.some((x) => fixed.some((y) => obbOverlap(x, y)))) out.push(`${open[i]} × still`);
    for (let j = i + 1; j < open.length; j++) {
      if (a.some((x) => posed.get(open[j]!)!.some((y) => obbOverlap(x, y)))) out.push(`${open[i]} × ${open[j]}`);
    }
  }
  return out;
}

describe("oriented boxes", () => {
  const unit = (c: [number, number, number]) => boxOBB([c[0] - 1, c[1] - 1, c[2] - 1], [c[0] + 1, c[1] + 1, c[2] + 1]);
  it("separates boxes apart and finds overlaps", () => {
    expect(obbOverlap(unit([0, 0, 0]), unit([1, 0, 0]), 0)).toBe(true);
    expect(obbOverlap(unit([0, 0, 0]), unit([2.5, 0, 0]), 0)).toBe(false);
    // Touching faces do not count.
    expect(obbOverlap(unit([0, 0, 0]), unit([2, 0, 0]), 0)).toBe(false);
    expect(obbOverlap(unit([0, 0, 0]), unit([1.6, 0, 0]), 0.5)).toBe(false);
  });
  it("turned boxes: a quarter turn about Y swaps X and Z", () => {
    const slab = boxOBB([0, 0, -10], [500, 100, 0]);
    const turned = poseOBB(slab, { kind: "turn", axis: "y", pivot: [0, 0, 0], angle: -Math.PI / 2 });
    expect(turned.c.map((v) => Math.round(v))).toEqual([5, 50, 250]);
    // A box beside the turned slab, clear along X but not along Z.
    expect(obbOverlap(turned, boxOBB([20, 0, 0], [40, 100, 400]))).toBe(false);
    expect(obbOverlap(turned, boxOBB([5, 0, 0], [40, 100, 400]))).toBe(true);
    // A diagonal box: clear only on a cross-product axis would still be found apart.
    const diag = poseOBB(boxOBB([-50, -50, -50], [50, 50, 50]), { kind: "turn", axis: "y", pivot: [0, 0, 0], angle: Math.PI / 4 });
    expect(obbOverlap(diag, boxOBB([72, -50, -50], [200, 50, 50]))).toBe(false);
    expect(obbOverlap(diag, boxOBB([60, -50, -50], [200, 50, 50]))).toBe(true);
  });
});

describe("hardware limits", () => {
  it("doors open to the hinge angle of the design and drawers by their runner length", () => {
    const full = fullOf(sample);
    expect(angleDeg(full.get("c1/col0/sec0/doorL"))).toBeCloseTo(HINGE_ANGLE.standard);
    const drawer = full.get("c1/col1/sec0/drawer0");
    const side = sample.layout.parts.find((p) => p.source === "c1/col1/sec0/drawer0" && p.role === "drawer_side")!;
    expect(distance(drawer)).toBe(Math.round(side.dy));
    const wide = build({ ...sampleProject.design, cabinets: [{ ...sampleProject.design.cabinets[0]!, columns: [{ id: "a", root: { id: "r", front: { kind: "hinged_left", opening: "wide" } } }] }] } as DesignInput);
    expect(angleDeg(fullOf(wide).get("c1/a/r/door"))).toBeCloseTo(HINGE_ANGLE.wide);
  });
});

describe("front list", () => {
  it("lists the moving fronts by column, from the top, with their kind and leaf", () => {
    const list = frontList(sample.cabinets, sample.layout);
    expect(list.map((f) => [f.column, f.kind, f.leaf, f.ordinal])).toEqual([
      [0, "door", "left", 0], [0, "door", "right", 0],
      [1, "drawer", null, 1], [1, "drawer", null, 2], [1, "drawer", null, 3],
      [2, "door", "left", 0], [2, "door", "right", 0],
    ]);
    // Drawer 1 is the top one.
    expect(list[2]!.source).toBe("c1/col1/sec0/drawer2");
  });
});

describe("resolving open fronts", () => {
  it("the sample opened fully: doors beside the drawers open less, nothing collides", () => {
    const full = fullOf(sample);
    expect(collisions(sample, { motions: full, amounts: new Map(), status: new Map(), auto: new Set(), byDoor: new Set() }).length).toBeGreaterThan(0);
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all" });
    expect(collisions(sample, r)).toEqual([]);
    // The leaves next to the drawers turn less, but at least the minimum; the outer leaves open fully.
    for (const s of ["c1/col0/sec0/doorR", "c1/col2/sec0/doorL"]) {
      expect(r.status.get(s)).toBe("limited");
      expect(angleDeg(r.motions.get(s))).toBeGreaterThanOrEqual(MIN_ANGLE_DEG - 1e-6);
      expect(angleDeg(r.motions.get(s))).toBeLessThan(HINGE_ANGLE.standard);
    }
    expect(r.status.get("c1/col0/sec0/doorL")).toBe("open");
    // Drawers keep their full extension: the door gave way first.
    for (const k of [0, 1, 2]) expect(r.status.get(`c1/col1/sec0/drawer${k}`)).toBe("open");
  });

  it("only the requested fronts move; the others are obstacles", () => {
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: ["c1/col2/sec0/doorL"] });
    expect(r.status.get("c1/col2/sec0/doorL")).toBe("open");
    expect(distance(r.motions.get("c1/col1/sec0/drawer0"))).toBe(0);
    expect([...r.status.keys()]).toEqual(["c1/col2/sec0/doorL"]);
  });

  it("is deterministic", () => {
    const a = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all" });
    const b = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all" });
    expect([...a.motions]).toEqual([...b.motions]);
  });

  it("a wall beside the furniture stops the door next to it, or keeps it closed", () => {
    // A wall 30 mm left of the cabinet: the left leaf of column 1 (hinged on the left) cannot swing past it.
    const minX = Math.min(...sample.layout.parts.map((p) => p.x));
    const wall = boxOBB([minX - 230, 0, -1000], [minX - 30, 3000, 3000]);
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all", obstacles: [wall] });
    expect(collisions(sample, r, [wall])).toEqual([]);
    const a = angleDeg(r.motions.get("c1/col0/sec0/doorL"));
    expect(a === 0 || a <= 95).toBe(true);
    expect(r.status.get("c1/col0/sec0/doorL")).not.toBe("open");
  });

  it("a pull-out behind a door never stays out with its door closed, and a door limited by a wall gives way", () => {
    // One column: a door hinged on the left over a pull-out shelf; a wall 30 mm left of the cabinet keeps the door under
    // 90° (its handle would hit the wall). Whatever the order, the door stays open and the pull-out still fits.
    const d: DesignInput = {
      schemaVersion: 2,
      cabinets: [{ id: "c1", width: 600, height: 900, depth: 500, columns: [{ id: "a", root: { id: "r", front: { kind: "hinged_left" }, elements: [{ id: "p0", type: "pullout_shelf" }] } }] }],
    } as DesignInput;
    const b = build(d);
    const full = fullOf(b);
    const [door, pullout] = ["c1/a/r/door", "c1/a/r/p0"];
    expect(full.has(door) && full.has(pullout)).toBe(true);
    const wall = boxOBB([-230, 0, -1000], [-30, 3000, 3000]);
    // Without the wall both open: the door turns past the shelf.
    const free = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [door, pullout] });
    expect(collisions(b, free)).toEqual([]);
    expect([free.status.get(door), free.status.get(pullout)]).toEqual(["open", "open"]);
    for (const open of [[door, pullout], [pullout, door]]) {
      const r = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open, obstacles: [wall] });
      expect(collisions(b, r, [wall])).toEqual([]);
      expect(r.status.get(door)).toBe("limited");
      expect(angleDeg(r.motions.get(door))).toBeGreaterThan(80);
      expect(r.status.get(pullout)).toBe("open");
    }
    // The pull-out alone, behind its closed door, stays in.
    // The pull-out alone opens its door with it.
    const alone = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [pullout] });
    expect(alone.status.get(pullout)).toBe("open");
    expect([...alone.auto]).toEqual([door]);
    expect(collisions(b, alone)).toEqual([]);
  });

  it("the front opened last keeps its full opening; the other one gives way", () => {
    // A lift-up flap under a drop-down flap: their handles meet in front of the shelf between them.
    const d: DesignInput = {
      schemaVersion: 2,
      cabinets: [{ id: "c1", width: 800, height: 1000, depth: 450, columns: [{ id: "a", root: { id: "r", split: { along: "height", children: [
        { id: "lo", front: { kind: "lift_up" } },
        { id: "hi", front: { kind: "drop_down" } },
      ] } } }] }],
    } as DesignInput;
    const b = build(d);
    const [up, down] = ["c1/a/lo/flap", "c1/a/hi/flap"];
    expect(fullOf(b).has(up) && fullOf(b).has(down)).toBe(true);
    expect(collisions(b, { motions: fullOf(b), amounts: new Map(), status: new Map(), auto: new Set(), byDoor: new Set() }).length).toBeGreaterThan(0);
    const downLast = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [up, down] });
    const upLast = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [down, up] });
    expect(collisions(b, downLast)).toEqual([]);
    expect(collisions(b, upLast)).toEqual([]);
    expect(downLast.status.get(down)).toBe("open");
    expect(downLast.status.get(up)).not.toBe("open");
    expect(upLast.status.get(up)).toBe("open");
    expect(upLast.status.get(down)).not.toBe("open");
  });

  it("inner drawers behind a pair of doors: listed under their column, opened one by one with their doors", () => {
    // The user's case: a double door over three inner drawers, beside a column of drawers.
    const d: DesignInput = {
      ...sampleProject.design,
      cabinets: [{ ...sampleProject.design.cabinets[0]!, columns: [
        { id: "col0", root: { id: "root", split: { along: "height", children: [
          { id: "sec0", size: 720, front: { kind: "double" }, elements: [{ id: "drawers", type: "drawers", count: 3, inner: true }] },
          { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }] },
        ] } } },
        ...sampleProject.design.cabinets[0]!.columns.slice(1),
      ] }],
    } as DesignInput;
    const b = build(d);
    const list = frontList(b.cabinets, b.layout);
    const fronts0 = list;
    const col0 = list.filter((f) => f.column === 0);
    expect(col0.map((f) => [f.kind, f.leaf, f.ordinal])).toEqual([["door", "left", 0], ["door", "right", 0], ["inner", null, 1], ["inner", null, 2], ["inner", null, 3]]);
    const [doorL, doorR] = ["c1/col0/sec0/doorL", "c1/col0/sec0/doorR"];
    for (const f of col0.filter((x) => x.kind === "inner")) expect(f.behind).toEqual([doorL, doorR]);
    // Drawer 1 is the top one.
    const top = col0[2]!.source;
    expect(top).toBe("c1/col0/sec0/drawer2");

    // One inner drawer: both leaves open for it, the drawer comes out, nothing collides.
    const one = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [top] });
    expect(one.status.get(top)).toBe("open");
    expect([...one.auto].sort()).toEqual([doorL, doorR]);
    expect(distance(one.motions.get(top))).toBeGreaterThan(200);
    expect(distance(one.motions.get("c1/col0/sec0/drawer0"))).toBe(0);
    expect(collisions(b, one)).toEqual([]);

    // Everything open: inner drawers come out too, the doors give way to the drawers beside them, nothing collides.
    const all = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: "all" });
    expect(collisions(b, all)).toEqual([]);
    for (const k of [0, 1, 2]) expect(all.status.get(`c1/col0/sec0/drawer${k}`)).not.toBe("closed");
    expect(all.auto.size).toBe(0);

    // The right leaf must turn past 90° for the drawers, which the drawers beside it do not leave room for: the front
    // opened last wins. A drawer kept in by its door is marked, and its doors close again.
    const beside = "c1/col1/sec0/drawer2";
    const besideLast = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [top, beside] });
    expect(collisions(b, besideLast)).toEqual([]);
    expect([besideLast.status.get(beside), besideLast.status.get(top)]).toEqual(["open", "closed"]);
    expect(besideLast.byDoor.has(top)).toBe(true);
    expect(besideLast.auto.size).toBe(0);
    expect(angleDeg(besideLast.motions.get(doorL))).toBe(0);
    const innerLast = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [beside, top] });
    expect(collisions(b, innerLast)).toEqual([]);
    expect([innerLast.status.get(top), innerLast.status.get(beside)]).toEqual(["open", "closed"]);

    // Every front as a list, in the "all" order, gives the poses of "all".
    const listed = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: allFrontsOrder(fronts0) });
    expect([...listed.motions]).toEqual([...all.motions]);

    // Closing a leaf by hand puts the drawers behind it back in.
    const fronts = frontList(b.cabinets, b.layout);
    expect(toggleFront(E(top, "c1/col1/sec0/drawer0"), doorL, true, fronts)).toEqual(E("c1/col1/sec0/drawer0"));
  });

  it("a drawer opens at least 40 % of its runner, or stays closed", () => {
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all", obstacles: [boxOBB([0, 0, 300], [3000, 3000, 600])] });
    const full = fullOf(sample);
    for (const k of [0, 1, 2]) {
      const s = `c1/col1/sec0/drawer${k}`;
      const v = distance(r.motions.get(s));
      expect(v === 0 || v >= MIN_EXTENSION * distance(full.get(s)) - 1e-6).toBe(true);
    }
  });
});

/** Random designs: cabinets of 1–3 columns, rows of doors, flaps, drawers, pull-outs or open shelves, with handles. */
const row = fc.oneof(
  fc.record({ t: fc.constant("front" as const), kind: fc.constantFrom("hinged_left", "hinged_right", "double", "lift_up", "drop_down"), wide: fc.boolean() }),
  fc.record({ t: fc.constant("drawers" as const), count: fc.integer({ min: 1, max: 4 }) }),
  fc.record({ t: fc.constant("pullout" as const), door: fc.boolean() }),
  fc.record({ t: fc.constant("inner" as const), count: fc.integer({ min: 1, max: 4 }), double: fc.boolean() }),
  fc.record({ t: fc.constant("open" as const) }),
);
const cabinetArb = fc.record({
  width: fc.integer({ min: 500, max: 2000 }),
  height: fc.integer({ min: 700, max: 2300 }),
  depth: fc.integer({ min: 350, max: 650 }),
  handle: fc.constantFrom<"bar" | "knob" | "edge">("bar", "knob", "edge"),
  columns: fc.array(fc.array(row, { minLength: 1, maxLength: 3 }), { minLength: 1, maxLength: 3 }),
});

function randomDesign(cabs: Array<typeof cabinetArb extends fc.Arbitrary<infer T> ? T : never>): DesignInput {
  return {
    schemaVersion: 2,
    cabinets: cabs.map((c, ci) => ({
      id: `c${ci + 1}`, width: c.width, height: c.height, depth: c.depth,
      handle: { kind: "model", style: c.handle },
      ...(ci > 0 ? { placement: { x: cabs.slice(0, ci).reduce((s, x) => s + x.width, 0), y: 0 } } : {}),
      columns: c.columns.map((rows, j) => ({
        id: `k${j}`,
        root: {
          id: "r",
          split: rows.length > 1 ? {
            along: "height",
            children: rows.map((r, i) => ({ id: `s${i}`, ...rowContent(r) })),
          } : undefined,
          ...(rows.length === 1 ? rowContent(rows[0]!) : {}),
        },
      })),
    })),
  } as DesignInput;
}

function rowContent(r: typeof row extends fc.Arbitrary<infer T> ? T : never): Record<string, unknown> {
  switch (r.t) {
    case "front": return { front: { kind: r.kind, ...(r.wide && r.kind !== "lift_up" && r.kind !== "drop_down" ? { opening: "wide" } : {}) }, elements: [{ id: "shelf0", type: "shelf" }] };
    case "drawers": return { elements: [{ id: "drawers", type: "drawers", count: r.count }] };
    case "pullout": return { ...(r.door ? { front: { kind: "hinged_left" } } : {}), elements: [{ id: "p0", type: "pullout_shelf" }] };
    case "inner": return { front: { kind: r.double ? "double" : "hinged_right" }, elements: [{ id: "drawers", type: "drawers", count: r.count, inner: true }] };
    default: return { elements: [{ id: "shelf0", type: "shelf" }] };
  }
}

describe("collision-free poses (property)", () => {
  it("random designs and random open sets never overlap", () => {
    let checked = 0;
    fc.assert(fc.property(fc.array(cabinetArb, { minLength: 1, maxLength: 2 }), fc.array(fc.nat(), { maxLength: 8 }), fc.boolean(), (cabs, picks, all) => {
      let b: ReturnType<typeof build>;
      try {
        b = build(randomDesign(cabs));
      } catch {
        return;
      }
      const full = fullOf(b);
      if (full.size === 0) return;
      const sources = [...full.keys()];
      const open = all ? "all" as const : picks.map((i) => sources[i % sources.length]!);
      const r = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open });
      checked++;
      expect(collisions(b, r)).toEqual([]);
      // Resolved poses stay within the hardware: never more than fully open, doors at least 60° when open.
      for (const [s, m] of r.motions) {
        const f = full.get(s)!;
        if (m.kind === "turn" && f.kind === "turn") {
          expect(Math.abs(m.angle)).toBeLessThanOrEqual(Math.abs(f.angle) + 1e-9);
          if (m.angle !== 0) expect(Math.abs(m.angle) / DEG).toBeGreaterThanOrEqual(Math.min(MIN_ANGLE_DEG, Math.abs(f.angle) / DEG) - 1e-6);
        }
        if (m.kind === "slide" && f.kind === "slide") expect(m.distance).toBeLessThanOrEqual(f.distance + 1e-9);
      }
      // A drawer or pull-out out of the carcass has the doors in front of it open; asked for alone, it opens them.
      const list = frontList(b.cabinets, b.layout);
      for (const f of list) {
        const m = r.motions.get(f.source)!;
        if (m.kind === "slide" && m.distance > 0) for (const d of f.behind) expect(r.motions.get(d)!.kind === "turn" && (r.motions.get(d) as { angle: number }).angle !== 0).toBe(true);
      }
      if (!all && open.length === 1) {
        const f = list.find((x) => x.source === open[0])!;
        if (f.behind.length && r.status.get(f.source) !== "closed") for (const d of f.behind) expect(r.auto.has(d)).toBe(true);
      }
    }), { numRuns: 60, seed: 20261209 });
    expect(checked).toBeGreaterThan(20);
  }, 60_000);
});

describe("open sets of the presentation", () => {
  it("reads the mode and the request from the placement", () => {
    expect(frontsMode({ doorsOpen: false, openFronts: E("a") })).toBe("closed");
    expect(openRequest({ doorsOpen: false, openFronts: null })).toEqual([]);
    expect(frontsMode({ doorsOpen: true, openFronts: null })).toBe("open");
    expect(openRequest({ doorsOpen: true, openFronts: null })).toBe("all");
    expect(frontsMode({ doorsOpen: true, openFronts: [] })).toBe("custom");
  });
  it("toggling closes a front shown open, and opens one shown closed as the last one", () => {
    expect(toggleFront(E("a", "b"), "a", true)).toEqual(E("b"));
    expect(toggleFront(E("a", "b"), "c", false)).toEqual(E("a", "b", "c"));
    // Kept closed by the resolver: asked again, it moves last and wins.
    expect(toggleFront(E("a", "b"), "a", false)).toEqual(E("b", "a"));
    // A partly open front toggled shows closed afterwards; toggled again it opens fully.
    expect(toggleFront([{ source: "a", amount: 0.4 }], "a", true)).toEqual([]);
  });
  it("a dragged front keeps its amount and goes last; dragged shut it leaves the list", () => {
    expect(setFrontAmount(E("a", "b"), "a", 0.4567)).toEqual([{ source: "b", amount: 1 }, { source: "a", amount: 0.457 }]);
    expect(setFrontAmount(E("a", "b"), "a", 0.001)).toEqual(E("b"));
    expect(setFrontAmount([], "a", 0.999)).toEqual(E("a"));
  });
  it("the explicit list behind each mode", () => {
    const list = frontList(sample.cabinets, sample.layout);
    expect(customBase({ doorsOpen: false, openFronts: null }, list)).toEqual([]);
    expect(customBase({ doorsOpen: true, openFronts: null }, list)).toEqual(openAllEntries(list));
    expect(customBase({ doorsOpen: true, openFronts: E("x") }, list)).toEqual(E("x"));
  });
});

describe("shown entries", () => {
  it("lists the fronts as shown: kept shut left out, held ajar kept ajar, in list order", () => {
    const info = frontList(sample.cabinets, sample.layout);
    const all = openAllEntries(info);
    const shown = new Map(all.map((e, i) => [e.source, i === 0 ? 0 : i === 1 ? 0.4 : 1]));
    const out = shownEntries(info, shown);
    expect(out.map((e) => e.source)).toEqual(all.slice(1).map((e) => e.source));
    expect(out[0]!.amount).toBe(0.4);
    expect(customBase({ doorsOpen: true, openFronts: null }, info, shown)).toEqual(out);
    expect(customBase({ doorsOpen: true, openFronts: null }, info)).toEqual(all);
  });
});

describe("partly open fronts and live limits", () => {
  const innerDesign = {
    ...sampleProject.design,
    cabinets: [{ ...sampleProject.design.cabinets[0]!, columns: [
      { id: "col0", root: { id: "root", split: { along: "height", children: [
        { id: "sec0", size: 720, front: { kind: "double" }, elements: [{ id: "drawers", type: "drawers", count: 3, inner: true }] },
        { id: "sec1", elements: [{ id: "shelf0", type: "shelf" }] },
      ] } } },
      ...sampleProject.design.cabinets[0]!.columns.slice(1),
    ] }],
  } as DesignInput;

  it("a front asked partly open opens by that amount and counts as open", () => {
    const drawer = "c1/col1/sec0/drawer0";
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: [{ source: drawer, amount: 0.5 }] });
    expect(r.amounts.get(drawer)).toBeCloseTo(0.5);
    expect(distance(r.motions.get(drawer))).toBeCloseTo(distance(fullOf(sample).get(drawer)) / 2);
    expect(r.status.get(drawer)).toBe("open");
    // Amount 0 is not a request.
    expect(resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: [{ source: drawer, amount: 0 }] }).status.size).toBe(0);
  });

  it("a dragged front stops against the others where they are", () => {
    const b = build(innerDesign);
    const scene = frontScene({ layout: b.layout, cabinets: b.cabinets });
    const [doorL, doorR, top] = ["c1/col0/sec0/doorL", "c1/col0/sec0/doorR", "c1/col0/sec0/drawer2"];
    // Doors closed: the inner drawer barely moves (the gap behind the door).
    expect(frontRange(scene, top, new Map())[1]).toBeLessThan(0.05);
    // Doors opened for it (as resolved): it comes as far out as the resolver lets it.
    const one = resolveOpenFronts({ layout: b.layout, cabinets: b.cabinets, open: [top] });
    const doorsOpen = new Map([[doorL, one.amounts.get(doorL)!], [doorR, one.amounts.get(doorR)!]]);
    expect(frontRange(scene, top, doorsOpen)[1]).toBeGreaterThanOrEqual(one.amounts.get(top)! - 1e-9);
    // With the drawer out, a leaf cannot close on it: it stops before.
    const out = one.amounts;
    const [lo, hi] = frontRange(scene, doorL, out);
    expect(lo).toBeGreaterThan(0.3);
    expect(hi).toBeGreaterThanOrEqual(out.get(doorL)!);
    // Every reachable pose is clear of the other fronts.
    expect(overlapAt(scene, new Map([...out, [doorL, lo]]))).toBeNull();
    expect(lo).toBeLessThan(out.get(doorL)!);
    // A free drawer in the next column moves over its whole runner.
    expect(frontRange(scene, "c1/col1/sec0/drawer0", new Map())).toEqual([0, 1]);
  });

  it("finds two open fronts passing through each other", () => {
    const scene = frontScene({ layout: sample.layout, cabinets: sample.cabinets });
    const full = fullOf(sample);
    const all = new Map([...full.keys()].map((s) => [s, 1] as const));
    expect(overlapAt(scene, all)).not.toBeNull();
    const r = resolveOpenFronts({ layout: sample.layout, cabinets: sample.cabinets, open: "all" });
    expect(overlapAt(scene, r.amounts)).toBeNull();
  });
});
