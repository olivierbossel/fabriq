import { createBuild, deriveParts, parseProfile, sampleSwissWorkshop, type Build, type Cabinet, type Corners, type Design, type PlacedPart } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { toStep } from "./cad/step";
import { cutListSheets } from "./cutlist";
import { elevationGeometry, outlineOf } from "./elevation-geometry";
import { machineFiles } from "./machining/export";
import { machiningLabels } from "./machining/index";
import { shapedFaces, shapedMesh, triangulate } from "./shaped-piece";

// rounded-corners: a console whose top curves into its sides, built three ways, and a top rounded seen from above.
const profile = parseProfile(sampleSwissWorkshop);
const T = 19;
const consoleTable = (corners: Corners, more: Partial<Cabinet> = {}): Design => ({
  schemaVersion: 2,
  cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" }, back: { kind: "none" }, corners, columns: [{ id: "col0", root: { id: "sec0" } }], ...more }],
});
const both = (radius: number, method: "block" | "kerf" | "bent"): Corners => ({ topLeft: { radius, method }, topRight: { radius, method } });
const build = (d: Design): Build => createBuild(d, profile, { nesting: false });
const shaped = (b: Build) => b.layout!.parts.filter((p) => p.outline);

const area = (pts: Array<[number, number]>) => Math.abs(pts.reduce((s, q, i) => {
  const r = pts[(i + 1) % pts.length]!;
  return s + q[0] * r[1] - r[0] * q[1];
}, 0)) / 2;

/** Signed volume by the divergence theorem (positive when every face is counter-clockwise seen from outside), split into triangles. */
function volume(p: PlacedPart): number {
  let vol = 0;
  for (const f of shapedFaces(p)!) {
    for (let k = 1; k + 1 < f.length; k++) {
      const [a, b, c] = [f[0]!, f[k]!, f[k + 1]!];
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
  }
  return vol;
}

/** Volume of the triangles the 3D view draws. */
function meshVolume(p: PlacedPart): number {
  const pos = shapedMesh(p)!.positions;
  let vol = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from(pos.subarray(i, i + 9)) as number[];
    vol += (ax! * (by! * cz! - bz! * cy!) - ay! * (bx! * cz! - bz! * cx!) + az! * (bx! * cy! - by! * cx!)) / 6;
  }
  return vol;
}

/** How many vertex normals point against their triangle's own facing. */
function inward(m: { positions: Float32Array; normals: Float32Array }): number {
  const [P, N] = [m.positions, m.normals];
  let bad = 0;
  for (let i = 0; i < P.length; i += 9) {
    const u = [P[i + 3]! - P[i]!, P[i + 4]! - P[i + 1]!, P[i + 5]! - P[i + 2]!];
    const v = [P[i + 6]! - P[i]!, P[i + 7]! - P[i + 1]!, P[i + 8]! - P[i + 2]!];
    const g = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    for (let k = 0; k < 3; k++) if (g[0]! * N[i + 3 * k]! + g[1]! * N[i + 3 * k + 1]! + g[2]! * N[i + 3 * k + 2]! < 0) bad++;
  }
  return bad;
}

describe("triangulating a non-convex outline", () => {
  it("covers an L shape with triangles of its area", () => {
    const L: Array<[number, number]> = [[0, 0], [100, 0], [100, 20], [20, 20], [20, 100], [0, 100]];
    const tris = triangulate(L);
    expect(tris).toHaveLength(L.length - 2);
    const sum = tris.reduce((s, [a, b, c]) => s + area([L[a]!, L[b]!, L[c]!]), 0);
    expect(sum).toBeCloseTo(area(L), 6);
  });

  it("clips past points on a straight run, every triangle turning like the outline", () => {
    // A square notch with points along its edges, and the same clockwise.
    const U: Array<[number, number]> = [[0, 0], [10, 0], [20, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30], [0, 20], [0, 10]];
    for (const pts of [U, [...U].reverse()]) {
      const tris = triangulate(pts);
      const sum = tris.reduce((s, [a, b, c]) => s + area([pts[a]!, pts[b]!, pts[c]!]), 0);
      expect(sum).toBeCloseTo(area(pts), 6);
      const turn = (t: [number, number, number]) => {
        const [[ax, ay], [bx, by], [cx, cy]] = t.map((k) => pts[k]!) as Array<[number, number]>;
        return Math.sign((bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!));
      };
      const way = pts === U ? 1 : -1;
      for (const t of tris) expect(turn(t)).toBe(way);
    }
  });
});

describe("rounded corners through the desktop", () => {
  for (const [method, radius] of [["block", 120], ["block", 111], ["block", 60], ["kerf", 120], ["kerf", 157], ["bent", 120], ["bent", 111]] as const) {
    it(`makes closed solids of the curved pieces (${method}, R ${radius}), of the outline's area times their length, every triangle facing out`, () => {
      const b = build(consoleTable(both(radius, method)));
      expect(b.manufacturable).toBe(true);
      const pieces = shaped(b);
      expect(pieces.length).toBeGreaterThan(0);
      for (const p of pieces) {
        const ext = { x: p.dx, y: p.dy, z: p.dz }[p.outline!.along];
        const want = area(p.outline!.points) * ext;
        expect(volume(p) / want, p.source).toBeCloseTo(1, 3);
        // What the 3D view draws: the caps cut into triangles that keep the solid closed.
        expect(meshVolume(p) / want, p.source).toBeCloseTo(1, 3);
        const mesh = shapedMesh(p)!;
        expect(mesh.positions.length % 9).toBe(0);
        expect(inward(mesh), p.source).toBe(0);
        expect(mesh.groups.map((g) => g.face)).toEqual([true, false]);
      }
    });
  }

  it("draws the corner blocks in the elevation, the sides and the top stopping at them", () => {
    const cab = deriveParts(consoleTable(both(120, "block")), profile).cabinets[0]!;
    const g = elevationGeometry(cab);
    expect(g.carcass.map((r) => r.source)).toEqual(expect.arrayContaining(["c1/sideL", "c1/sideR", "c1/top", "c1/bottom", "c1/cornerTopLeft", "c1/cornerTopRight"]));
    const side = g.carcass.find((r) => r.source === "c1/sideL")!;
    expect(side.z + side.h).toBeCloseTo(800 - 120);
    const top = g.carcass.find((r) => r.source === "c1/top")!;
    expect(top.x).toBeCloseTo(120);
    expect(top.w).toBeCloseTo(1000 - 240);
    const block = g.carcass.find((r) => r.source === "c1/cornerTopLeft")!;
    expect([block.x, block.z + block.h]).toEqual([0, 800]);
    expect(block.w).toBeCloseTo(120);
    for (const r of g.carcass) {
      for (const [x, z] of outlineOf(r)) {
        expect(x).toBeGreaterThanOrEqual(r.x - 1e-6);
        expect(x).toBeLessThanOrEqual(r.x + r.w + 1e-6);
        expect(z).toBeGreaterThanOrEqual(r.z - 1e-6);
        expect(z).toBeLessThanOrEqual(r.z + r.h + 1e-6);
      }
    }
  });

  it("draws boards joined by kerf-bent corners as one strip named after the top", () => {
    const cab = deriveParts(consoleTable(both(120, "kerf")), profile).cabinets[0]!;
    const g = elevationGeometry(cab);
    const sources = g.carcass.map((r) => r.source);
    expect(sources).not.toContain("c1/sideL");
    expect(sources).not.toContain("c1/sideR");
    const strip = g.carcass.find((r) => r.source === "c1/top")!;
    expect([strip.x, strip.z, strip.w, strip.h]).toEqual([0, 0, 1000, 800]);
    // An upside-down U, one board thick: the outline's area is the board's flat length times its thickness, near enough.
    expect(area(strip.points!) / T).toBeGreaterThan(2 * 680 + 760);
  });

  it("draws a bent shell, the bottom kept square", () => {
    const cab = deriveParts(consoleTable({ topLeft: { radius: 150, method: "bent" } }), profile).cabinets[0]!;
    const g = elevationGeometry(cab);
    const shell = g.carcass.find((r) => r.source === "c1/cornerTopLeft")!;
    expect(area(shell.points!)).toBeCloseTo((Math.PI / 4) * (150 ** 2 - (150 - T) ** 2), -2);
    expect(g.carcass.find((r) => r.source === "c1/bottom")!.w).toBeCloseTo(1000 - 2 * T);
  });

  it("names the shape of curved pieces in the cut list, in English and French", () => {
    const kerf = build(consoleTable(both(120, "kerf")));
    const [cut] = cutListSheets(kerf, en, profile);
    const col = cut!.columns.findIndex((c) => c.head === "Shape");
    expect(col).toBeGreaterThan(0);
    const strip = kerf.parts.find((p) => p.bends)!;
    expect(String(cut!.rows[kerf.parts.indexOf(strip)]![col])).toMatch(/^Kerf bend at [\d.]+, R 120: \d+ kerfs every [\d.]+, 17 deep; Kerf bend at/);
    const [fcut] = cutListSheets(kerf, fr, profile);
    expect(String(fcut!.rows[kerf.parts.indexOf(strip)]![col])).toContain("Pliage à rainures");

    const block = build(consoleTable(both(60, "block")));
    const [bcut] = cutListSheets(block, en, profile);
    const b = block.parts.find((p) => p.role === "corner_block")!;
    expect(bcut!.rows[block.parts.indexOf(b)]![col]).toBe("Curve R 60");

    const round = build(consoleTable({}, { top: { kind: "board", overhang: { front: 20, left: 20, right: 20 }, plan: { frontLeft: 50, frontRight: 50 } } }));
    const [rcut] = cutListSheets(round, en, profile);
    const top = round.parts.find((p) => p.role === "top")!;
    expect(rcut!.rows[round.parts.indexOf(top)]![col]).toBe("Rounded corners R 50");
  });

  it("marks curved parts in the parts list: their bends, else their radius", () => {
    const kerf = build(consoleTable(both(120, "kerf"))).parts.find((p) => p.bends)!;
    expect(en.parts.curved(kerf)).toBe("⌒ 2 bends");
    expect(fr.parts.curved(kerf)).toBe("⌒ 2 pliages");
    const block = build(consoleTable(both(60, "block"))).parts.find((p) => p.role === "corner_block")!;
    expect(en.parts.curved(block)).toBe("⌒ R 60");
    const side = build(consoleTable(both(60, "block"))).parts.find((p) => p.role === "side")!;
    expect(en.parts.curved(side)).toBeNull();
  });

  it("rounds a top seen from above in 3D, in the machining DXF and in STEP", () => {
    const b = build(consoleTable({}, { top: { kind: "board", overhang: { front: 20, left: 20, right: 20 }, plan: { frontLeft: 50, frontRight: 50 } } }));
    const top = b.layout!.parts.find((p) => p.role === "top")!;
    expect(top.outline?.along).toBe("z");
    expect(volume(top) / (area(top.outline!.points) * top.dz)).toBeCloseTo(1, 3);
    expect(meshVolume(top) / (area(top.outline!.points) * top.dz)).toBeCloseTo(1, 3);

    const src = { project: "Console", build: b, profile, roleName: (r: keyof typeof en.role) => en.role[r] };
    const { files, programs } = machineFiles("dxf", src, machiningLabels(en));
    const line = b.parts.find((p) => p.role === "top")!;
    const file = files[programs.findIndex((f) => f.program.partId === line.id)]!;
    // The contour: two arcs of many points, two square corners.
    const outline = file.text.split("SEQEND")[0]!;
    expect(outline.match(/\r?\nVERTEX\r?\n/g)!.length).toBeGreaterThan(16);

    const text = toStep(src, { timestamp: new Date("2026-12-23T10:00:00Z"), fileName: "console.step" });
    const ids = new Set(text.match(/^#\d+(?==)/gm));
    for (const r of text.match(/#\d+(?!=)/g)!) expect(ids.has(r)).toBe(true);
  });
});
