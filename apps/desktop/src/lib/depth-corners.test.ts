import { createBuild, DEPTH_CORNERS, parseProfile, sampleSwissWorkshop, setCorner, type AnyCorner, type Cabinet, type Compartment, type CornerMethod, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { partOBBs } from "./editor/open-fronts";
import { sceneFittings } from "./editor/scene-fittings";
import { en } from "../i18n/en";
import { toStep } from "./cad/step";
import { machineFiles } from "./machining/export";
import { machiningLabels } from "./machining/index";
import { elevationGeometry } from "./elevation-geometry";
import { clearOfDepth } from "./scene/decor";
import { shapedMesh } from "./shaped-piece";

const profile = parseProfile(sampleSwissWorkshop);
const T = 19;
/** 1000 × 800 × 500, one column, with these corners round. */
function design(corners: Partial<Record<AnyCorner, number>>, root: Omit<Compartment, "id"> = {}, more: Partial<Cabinet> = {}, method: CornerMethod = "bent"): Design {
  let d: Design = { schemaVersion: 2, cabinets: [{ id: "c1", width: 1000, height: 800, depth: 500, base: { kind: "none" }, back: { kind: "none" }, columns: [{ id: "col0", root: { id: "n0", ...root } }], ...more }] };
  for (const [k, radius] of Object.entries(corners) as Array<[AnyCorner, number]>) d = setCorner(d, "c1", k, { radius, method }, profile);
  return d;
}
const build = (d: Design) => {
  const b = createBuild(d, profile, { nesting: false });
  expect(b.messages.filter((m) => m.level === "blocking")).toEqual([]);
  return b;
};

describe("corners rounded in the depth, from the front", () => {
  const rect = (d: Design, source: string) => {
    const g = elevationGeometry(build(d).cabinets[0]!);
    return [...g.carcass, ...g.inner].find((r) => r.source === `c1/${source}`);
  };
  it("a curve seen from above is as wide as its radius and hides the side; the bottom starts after it", () => {
    const d = design({ frontLeft: 150 });
    expect(rect(d, "cornerFrontLeft")).toMatchObject({ x: 0, w: 150, z: 0, h: 800 });
    expect(rect(d, "sideL")).toBeUndefined();
    expect(rect(d, "bottom")).toMatchObject({ x: 150, w: 1000 - 150 - T });
    expect(rect(design({ frontLeft: 150 }, {}, {}, "kerf"), "sideL")).toMatchObject({ x: 0, w: 150 });
  });
  it("a curve seen from the side runs between the sides, as high as its radius; one at the back does not show", () => {
    expect(rect(design({ topFront: 120 }), "cornerTopFront")).toMatchObject({ x: T, w: 1000 - 2 * T, z: 680, h: 120 });
    expect(rect(design({ topBack: 120 }), "top")).toEqual(rect(design({}), "top"));
  });
  it("shows the post behind the hinges, and the handle on the narrowed door", () => {
    const d = design({ frontLeft: 150 }, { front: { kind: "hinged_left", handle: { kind: "model" } } });
    expect(rect(d, "col0/n0/postL")).toMatchObject({ x: 150, w: T });
    const f = elevationGeometry(build(d).cabinets[0]!).fronts[0]!;
    expect(f.x).toBeGreaterThanOrEqual(150);
    expect(f.handle!.x1).toBeGreaterThan(f.x);
    expect(f.handle!.x1).toBeLessThan(f.x + f.w);
  });
});

describe("corners rounded in the depth, in 3D", () => {
  it("every curved piece has a closed mesh", () => {
    for (const k of DEPTH_CORNERS) for (const method of ["block", "kerf", "bent"] as const) {
      const shaped = build(design({ [k]: 120 }, {}, {}, method)).layout.parts.filter((p) => p.outline);
      expect(shaped.length).toBeGreaterThan(0);
      for (const p of shaped) {
        const m = shapedMesh(p)!;
        // The volume by the divergence theorem is the outline's area times its length.
        let v = 0;
        const q = m.positions;
        for (let i = 0; i < q.length; i += 9) {
          v += (q[i]! * (q[i + 4]! * q[i + 8]! - q[i + 5]! * q[i + 7]!) - q[i + 1]! * (q[i + 3]! * q[i + 8]! - q[i + 5]! * q[i + 6]!) + q[i + 2]! * (q[i + 3]! * q[i + 7]! - q[i + 4]! * q[i + 6]!)) / 6;
        }
        const pts = p.outline!.points;
        const area = Math.abs(pts.reduce((s, [a, b], i) => { const [c, e] = pts[(i + 1) % pts.length]!; return s + a * e - c * b; }, 0)) / 2;
        const ext = { x: p.dx, y: p.dy, z: p.dz }[p.outline!.along];
        expect(v / (area * ext), `${k} ${method} ${p.source}`).toBeCloseTo(1, 3);
      }
    }
  });
  it("hinges are on the post, feet and shelf pins clear of the curve", () => {
    const b = build(design({ frontLeft: 150, backRight: 150 }, { front: { kind: "hinged_left" }, elements: [{ type: "shelf", id: "s1" }] }, { base: { kind: "feet", height: 100 } }));
    const f = sceneFittings(b, profile);
    const plates = f.filter((x) => x.shape === "box" && x.size[0] === 3);
    expect(plates.length).toBeGreaterThan(1);
    for (const p of plates) expect(p.center[0]).toBeCloseTo(150 + T + 1.5, 1);
    const feet = f.filter((x) => x.axis === "y");
    expect(feet).toHaveLength(4);
    for (const p of feet) {
      const [x, y] = [p.center[0], -p.center[2]];
      expect(x < 150 && y < 150).toBe(false);
      expect(x > 850 && y > 350).toBe(false);
    }
    const pins = f.filter((x) => x.axis === "x" && x.size[1] === 12);
    expect(pins).toHaveLength(4);
    for (const p of pins) expect(p.center[0] < 500 ? -p.center[2] > 150 : -p.center[2] < 350).toBe(true);
  });
  it("is checked against opening doors by its outline, not its box", () => {
    for (const k of ["frontLeft", "topFront"] as const) {
      const p = build(design({ [k]: 200 })).layout.parts.find((x) => x.source.startsWith("c1/corner"))!;
      const boxes = partOBBs(p);
      expect(boxes.length).toBe(p.outline!.points.length);
      // Every box is centred on an edge of the outline: none reaches the inside corner of the bounding box.
      const inner: [number, number] = k === "frontLeft" ? [200, 200] : [200, 600];
      for (const o of boxes) {
        const at: [number, number] = k === "frontLeft" ? [o.c[0], -o.c[2]] : [-o.c[2], o.c[1]];
        expect(Math.hypot(at[0] - inner[0], at[1] - inner[1])).toBeGreaterThan(100);
      }
    }
  });
  it("objects keep clear of it, cut the way that leaves the most room", () => {
    const cab = build(design({ frontLeft: 100, topBack: 60 })).cabinets[0]!;
    const all = { x0: T, x1: 981, y0: 0, y1: 500, z0: T, z1: 781 };
    expect(clearOfDepth(cab, all)).toEqual({ ...all, x0: 100, z1: 740 });
    expect(clearOfDepth(cab, { ...all, x0: 200, z1: 500 })).toEqual({ ...all, x0: 200, z1: 500 });
  });
});

describe("corners rounded in the depth, in the files", () => {
  const b = build(design({ frontLeft: 150 }));
  const src = { project: "Console", build: b, profile, roleName: (r: keyof typeof en.role) => en.role[r] };
  it("the machining DXF of the bottom has its curved contour", () => {
    const { files, programs } = machineFiles("dxf", src, machiningLabels(en));
    const line = b.parts.find((p) => p.role === "bottom")!;
    expect(line.cornerCuts).toBeDefined();
    const outline = files[programs.findIndex((f) => f.program.partId === line.id)]!.text.split("SEQEND")[0]!;
    expect(outline.match(/\r?\nVERTEX\r?\n/g)!.length).toBeGreaterThan(10);
  });
  it("STEP holds every piece", () => {
    const text = toStep(src, { timestamp: new Date("2026-12-24T10:00:00Z"), fileName: "console.step" });
    const ids = new Set(text.match(/^#\d+(?==)/gm));
    for (const r of text.match(/#\d+(?!=)/g)!) expect(ids.has(r)).toBe(true);
  });
  it("the parts list names what is curved", () => {
    const line = b.parts.find((p) => p.role === "bottom")!;
    expect(en.parts.curved(line)).toBe("⌒ R 131");
  });
});
