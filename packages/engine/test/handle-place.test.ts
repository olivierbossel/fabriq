import { describe, expect, it } from "vitest";
import {
  cabinetNodes, deriveParts, leafEdges, machineParts, parseProfile, placeHandle, sampleSwissWorkshop, templateDesign, TEMPLATE_IDS, toCabinet,
  type Bore, type Design, type HandleFrame, type HandleRef, type ResolvedCabinet, type ResolvedHandle,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const bar: ResolvedHandle = { kind: "model", hardwareId: "handle-160", holeSpacing: 160 };
const door = (hinge: "left" | "right", over: Partial<HandleFrame> = {}): HandleFrame => ({ kind: "door", x: 0, z: 0, width: 500, height: 700, hinge, ...over });

/** Every handle hole as the drawing places it (the frames of the leaves and drawer fronts), in the cabinet's frame. */
function drawnHoles(cab: ResolvedCabinet): Map<string, Array<[number, number]>> {
  const out = new Map<string, Array<[number, number]>>();
  for (const n of cabinetNodes(cab)) {
    const f = n.front;
    if (f && f.kind !== "panel") {
      const flap = f.kind === "lift_up" || f.kind === "drop_down";
      for (const leaf of f.leaves) {
        const e = f.rise ? leafEdges(f, leaf) : { left: f.height, right: f.height };
        const frame: HandleFrame = flap
          ? { kind: "flap", x: leaf.x, z: f.z, width: leaf.width, height: f.height, hinge: leaf.hinge }
          : { kind: "door", x: leaf.x, z: f.z, width: leaf.width, height: Math.max(e.left, e.right), hinge: leaf.hinge, freeHeight: leaf.hinge === "left" ? e.right : e.left };
        out.set(`${f.path}/${flap ? "flap" : `door${leaf.suffix}`}`, placeHandle(frame, f.handle)?.holes ?? []);
      }
    }
    for (const e of n.elements) {
      if (e.type !== "drawers" || !e.fronts.length) continue;
      e.fronts.forEach((fr, k) => out.set(`${e.path}/drawer${k}`, placeHandle({ kind: "drawer", x: fr.x, z: fr.z, width: fr.width, height: fr.height }, e.handle)?.holes ?? []));
    }
  }
  return out;
}

/** Every handle hole the machining drills, by piece source, in the cabinet's frame (x, z). */
function drilledHoles(design: Design): Map<string, Array<[number, number]>> {
  const result = deriveParts(design, profile);
  const out = new Map<string, Array<[number, number]>>();
  for (const pm of machineParts(result, profile).pieces) {
    for (const o of pm.operations) {
      if (o.kind !== "bore" || (o as Bore).purpose !== "handle") continue;
      const at = toCabinet(pm.frame, [o.x, o.y, o.z]);
      const source = pm.piece.source;
      out.set(source, [...(out.get(source) ?? []), [at[0], at[2]]]);
    }
  }
  return out;
}

const sorted = (h: Array<[number, number]>) => h.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);

const STYLES: HandleRef[] = [
  { kind: "model" },
  { kind: "model", position: "top" },
  { kind: "model", position: "bottom", orientation: "horizontal" },
  { kind: "model", style: "knob" },
  { kind: "model", style: "edge" },
  { kind: "predrill" },
  { kind: "model", offset: { x: 40, z: -30 } },
  { kind: "predrill", offset: { x: -900, z: 900 } },
];

describe("handles: drawn where they are drilled", () => {
  for (const id of TEMPLATE_IDS) {
    for (const handle of STYLES) {
      it(`${id}, ${JSON.stringify(handle)}`, () => {
        const design: Design = { ...templateDesign(id), defaults: { handle } };
        const cab = deriveParts(design, profile).cabinets[0]!;
        const drawn = drawnHoles(cab);
        const drilled = drilledHoles(design);
        for (const [source, holes] of drawn) {
          const got = sorted(drilled.get(source) ?? []);
          const want = sorted(holes);
          expect(got.length, source).toBe(want.length);
          // Within the rounding of the pieces' sizes.
          got.forEach((g, i) => expect(Math.max(Math.abs(g[0]! - want[i]![0]!), Math.abs(g[1]! - want[i]![1]!)), source).toBeLessThanOrEqual(0.2));
        }
        for (const source of drilled.keys()) expect(drawn.has(source), source).toBe(true);
      });
    }
  }
});

describe("placeHandle", () => {
  it("puts a door's handle on its free edge, in the middle, with its two holes", () => {
    const p = placeHandle(door("left"), bar)!;
    expect(p).toMatchObject({ x: 460, z: 350, direction: "vertical", half: 80 });
    expect(p.holes).toEqual([[460, 270], [460, 430]]);
    expect(placeHandle(door("right"), bar)!.x).toBe(40);
  });

  it("moves a door handle to the top or bottom by a third of the door at most 150 mm", () => {
    expect(placeHandle(door("left"), { ...bar, position: "top" })!.z).toBe(550);
    expect(placeHandle(door("left"), { ...bar, position: "bottom" })!.z).toBe(150);
    expect(placeHandle(door("left", { height: 300 }), { ...bar, position: "top" })!.z).toBe(200);
  });

  it("lays a bar across a door too short for it", () => {
    const p = placeHandle(door("left", { height: 200 }), bar)!;
    expect(p.direction).toBe("horizontal");
    expect(p.holes.every(([x]) => x <= 500 - 40)).toBe(true);
  });

  it("drills a drawer's handle under its top edge, where it is drawn", () => {
    const p = placeHandle({ kind: "drawer", x: 0, z: 0, width: 600, height: 200 }, bar)!;
    expect(p).toMatchObject({ x: 300, z: 155, direction: "horizontal" });
    expect(p.holes).toEqual([[220, 155], [380, 155]]);
    expect(placeHandle({ kind: "drawer", x: 0, z: 0, width: 600, height: 200 }, { ...bar, position: "middle" })!.z).toBe(100);
  });

  it("drills one hole for a knob, none without hardware, and places nothing for push to open", () => {
    expect(placeHandle(door("left"), { kind: "model", hardwareId: "knob" })!.holes).toEqual([[460, 350]]);
    expect(placeHandle(door("left"), { kind: "predrill" })!.holes).toEqual([]);
    expect(placeHandle(door("left"), { kind: "push" })).toBeNull();
  });

  it("keeps the handle on a front too narrow for it", () => {
    const p = placeHandle({ kind: "drawer", x: 100, z: 0, width: 120, height: 150 }, bar)!;
    expect(p.x).toBe(160);
    for (const [x] of p.holes) {
      expect(x).toBeGreaterThanOrEqual(102.5);
      expect(x).toBeLessThanOrEqual(217.5);
    }
  });

  it("follows the free edge of a door under a sloped top", () => {
    const p = placeHandle(door("left", { height: 900, freeHeight: 600 }), { ...bar, position: "top" })!;
    expect(p.z).toBe(450);
  });

  it("takes the profile's machining from the resolved handle", () => {
    const p = placeHandle(door("left"), { ...bar, inset: 60 })!;
    expect(p.x).toBe(440);
  });

  it("moves a handle by its offset: from the free edge towards the hinges on doors, so paired doors stay mirrored", () => {
    const moved = { ...bar, offset: { x: 30, z: 100 } };
    const l = placeHandle(door("left"), moved)!;
    const r = placeHandle(door("right", { x: 500 }), moved)!;
    expect([l.x, l.z]).toEqual([430, 450]);
    expect([r.x, r.z]).toEqual([570, 450]);
    expect(l.x + r.x).toBe(1000);
    expect(l.holes).toEqual([[430, 370], [430, 530]]);
    expect(l.preset).toEqual({ x: 460, z: 350 });
    expect(l.offset).toEqual({ x: 30, z: 100 });
  });

  it("moves drawer and flap handles right and up", () => {
    const p = placeHandle({ kind: "drawer", x: 0, z: 0, width: 600, height: 200 }, { ...bar, offset: { x: -100, z: -55 } })!;
    expect([p.x, p.z]).toEqual([200, 100]);
    const f = placeHandle({ kind: "flap", x: 0, z: 0, width: 600, height: 400, hinge: "top" }, { ...bar, offset: { x: 50 } })!;
    expect(f.x).toBe(350);
  });

  it("stops a handle at the front's edge, and gives the offset in use", () => {
    const p = placeHandle(door("left"), { ...bar, offset: { x: 2000, z: 2000 } })!;
    expect(p.z).toBe(700 - 82.5);
    expect(p.x).toBe(2.5);
    expect(p.offset).toEqual({ x: 457.5, z: 267.5 });
    for (const [x, z] of p.holes) {
      expect(x).toBeGreaterThanOrEqual(2.5);
      expect(z).toBeLessThanOrEqual(697.5);
    }
  });

  it("moves an edge pull only along its edge", () => {
    const p = placeHandle(door("left"), { ...bar, style: "edge", offset: { x: 100, z: 60 } })!;
    expect(p.x).toBe(500 - 8);
    expect(p.z).toBe(410);
    expect(p.offset).toEqual({ x: 0, z: 60 });
  });

  it("stays clear of a leaf's rounded corner, only as far as needed, and keeps the stored offset", () => {
    const at = { x: 40, z: 690 };
    const frame = { kind: "door", x: 0, z: 0, width: 500, height: 700, hinge: "right", corners: { topLeft: 200 } } as const;
    const knob = { kind: "model", hardwareId: "knob", offset: { x: at.x - 40, z: at.z - 350 } } as const;
    const p = placeHandle(frame, knob)!;
    // On the curve less the hole's radius: centre (200, 500).
    expect(Math.hypot(200 - p.x, p.z - 500)).toBeLessThanOrEqual(200);
    expect(p.z).toBeGreaterThan(500);
    expect(p.x).toBe(40);
    expect(placeHandle({ ...frame, corners: undefined }, knob)!.z).toBeGreaterThan(p.z);
    // Away from the curve nothing moves.
    expect(placeHandle(frame, bar)).toEqual(placeHandle({ ...frame, corners: undefined }, bar));
    // A bar along a door's edge: both ends on the leaf.
    const b = placeHandle(frame, { ...bar, position: "top" })!;
    for (const [hx, hz] of b.holes) if (hx < 200 && hz > 500) expect(Math.hypot(200 - hx, hz - 500)).toBeLessThanOrEqual(200);
    const both = placeHandle({ ...frame, height: 400, corners: { topLeft: 200, bottomLeft: 200 } }, knob)!;
    expect(Math.hypot(200 - both.x, both.z - 200)).toBeLessThanOrEqual(200);
  });
});
