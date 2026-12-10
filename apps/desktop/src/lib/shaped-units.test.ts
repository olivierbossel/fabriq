import { createBuild, deriveParts, parseProfile, sampleSwissWorkshop, type Build, type Design } from "@timbr/engine";
import DxfParser from "dxf-parser";
import { validateBytes } from "gltf-validator";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleDesign } from "../sample-project";
import { cadLabels } from "./cad/export";
import { panelDxfFiles } from "./cad/dxf";
import { toGlb } from "./cad/gltf";
import { toStep } from "./cad/step";
import { cutListSheets, toCsv } from "./cutlist";
import { elevationGeometry, outlineOf } from "./elevation-geometry";
import { shapedFaces, shapedMesh } from "./shaped-piece";

// shaped-units: the sample wall unit with its top sloping down to the left, 300 mm lower there.
const profile = parseProfile(sampleSwissWorkshop);
const sloped = (): Design => {
  const d = structuredClone(sampleDesign);
  const c = d.cabinets[0]!;
  c.top = { ...(c.top ?? { kind: "board" }), slope: { low: "left", height: c.height - 300 } } as typeof c.top;
  return d;
};
const build: Build = createBuild(sloped(), profile, { nesting: false });
const src = { project: "Sloped", build, profile, roleName: (r: keyof typeof en.role) => en.role[r] };
const angled = build.parts.filter((p) => p.cuts?.length);

describe("a sloped top through the desktop", () => {
  it("is buildable and gives angled parts", () => {
    expect(build.manufacturable).toBe(true);
    expect(angled.map((p) => p.role)).toEqual(expect.arrayContaining(["side", "top", "upright", "back"]));
  });

  it("draws the carcass along the slope in the elevation", () => {
    const cab = deriveParts(sloped(), sampleSwissWorkshop).cabinets[0]!;
    const g = elevationGeometry(cab);
    const top = g.carcass.find((r) => r.source === "c1/top")!;
    expect(top.points).toBeDefined();
    // The top lies between the sides: its upper edge rises towards 2000 mm on the right.
    const zs = outlineOf(top).map((q) => q[1]);
    expect(Math.max(...zs)).toBeGreaterThan(1990);
    expect(Math.max(...zs)).toBeLessThanOrEqual(2000);
    expect(Math.min(...zs)).toBeLessThan(1720);
    const left = g.carcass.find((r) => r.source === "c1/sideL")!;
    const right = g.carcass.find((r) => r.source === "c1/sideR")!;
    expect(left.z + left.h).toBeLessThan(right.z + right.h);
    // Every polygon stays inside its rectangle.
    for (const r of [...g.carcass, ...g.inner, ...g.fronts]) {
      for (const [x, z] of outlineOf(r)) {
        expect(x).toBeGreaterThanOrEqual(r.x - 1e-6);
        expect(x).toBeLessThanOrEqual(r.x + r.w + 1e-6);
        expect(z).toBeGreaterThanOrEqual(r.z - 1e-6);
        expect(z).toBeLessThanOrEqual(r.z + r.h + 1e-6);
      }
    }
  });

  it("makes closed solids of the shaped pieces, of the outline's area times their thickness", () => {
    const shaped = build.layout!.parts.filter((p) => p.outline);
    expect(shaped.length).toBeGreaterThan(0);
    for (const p of shaped) {
      const faces = shapedFaces(p)!;
      // Signed volume by the divergence theorem: positive when every face is counter-clockwise from outside.
      let vol = 0;
      for (const f of faces) {
        for (let k = 1; k + 1 < f.length; k++) {
          const [a, b, c] = [f[0]!, f[k]!, f[k + 1]!];
          vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        }
      }
      const pts = p.outline!.points;
      const area = Math.abs(pts.reduce((s, q, i) => {
        const r = pts[(i + 1) % pts.length]!;
        return s + q[0] * r[1] - r[0] * q[1];
      }, 0)) / 2;
      const ext = { x: p.dx, y: p.dy, z: p.dz }[p.outline!.along];
      expect(vol).toBeCloseTo(area * ext, -1);
      const mesh = shapedMesh(p)!;
      expect(mesh.positions.length % 9).toBe(0);
      expect(mesh.groups.map((g) => g.face)).toEqual([true, false]);
    }
  });

  it("lists the angled cuts in the cut list, in English and French", () => {
    const [cut] = cutListSheets(build, en, profile);
    const col = cut!.columns.findIndex((c) => c.head === "Angled cuts");
    expect(col).toBeGreaterThan(0);
    const top = build.parts.find((p) => p.role === "top")!;
    expect(cut!.rows[build.parts.indexOf(top)]![col]).toMatch(/^Bevel 7\.1°, both ends, short side 2,?380\.4$/);
    expect(toCsv(cut!)).toContain("Bevel 7.1°");
    const [fcut] = cutListSheets(build, fr, profile);
    expect(fcut!.rows[build.parts.indexOf(top)]!.join("|")).toContain("7,1");
  });

  it("draws a face-cut part as its trapezoid in its DXF, with the cut in words", () => {
    const files = panelDxfFiles(src, cadLabels(en));
    const parser = new DxfParser();
    const back = angled.find((p) => p.cuts!.some((c) => c.kind === "face"))!;
    const file = files[build.parts.indexOf(back)]!;
    const dxf = parser.parseSync(file.text)!;
    const poly = dxf.entities.find((e) => e.layer === "OUTLINE") as unknown as { vertices: Array<{ x: number; y: number }> };
    expect(poly.vertices).toHaveLength(4);
    const cut = back.cuts![0]!;
    const xs = poly.vertices.map((v) => v.x);
    const ys = poly.vertices.map((v) => v.y);
    expect(Math.max(...xs)).toBeCloseTo(back.length);
    expect(Math.max(...ys)).toBeCloseTo(back.width);
    expect(poly.vertices.some((v) => Math.abs(v.x - cut.short) < 0.01 || Math.abs(v.y - cut.short) < 0.01)).toBe(true);
    const texts = dxf.entities.filter((e) => e.type === "TEXT").map((e) => (e as unknown as { text: string }).text).join("\n");
    expect(texts).toContain("7.1°");
  });

  it("writes a STEP file whose references all exist, with sloped faces", () => {
    const text = toStep(src, { timestamp: new Date("2026-12-10T10:00:00Z"), fileName: "sloped.step" });
    const ids = new Set(text.match(/^#\d+(?==)/gm));
    for (const r of text.match(/#\d+(?!=)/g)!) expect(ids.has(r)).toBe(true);
    // The top's faces lean by 7.1°: a direction with sin 7.1° ≈ 0.1236 in it.
    expect(text).toMatch(/DIRECTION\('',\([^)]*0\.12[34]/);
  });

  it("writes a glTF file that passes the Khronos validator", async () => {
    const report = await validateBytes(toGlb(src));
    expect(report.issues.numErrors).toBe(0);
    expect(report.issues.numWarnings).toBe(0);
  });
});
