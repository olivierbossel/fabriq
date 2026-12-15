import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createBuild, parseProfile, sampleSwissWorkshop, type DesignV1Input, type Build } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { fr } from "../../i18n/fr";
import { sampleDesign } from "../../sample-project";
import { cadFile } from "./export";
import { cadModel, pieceFrame, type CadSource } from "./model";
import { real, str, toStep } from "./step";

const profile = parseProfile(sampleSwissWorkshop);
const build: Build = createBuild(sampleDesign, profile, { nesting: false });
const two: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [
    { id: "c1", name: "Low cabinet", width: 600, height: 800, depth: 500, columns: [{ sections: [{ kind: "door", door: "left", shelves: 1 }] }] },
    { id: "c2", width: 800, height: 800, depth: 500, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] },
  ],
};
const twoBuild = createBuild(two, profile, { nesting: false });
const src = (q: Build = build, t = en, project = "Living-room wall unit"): CadSource => ({ project, build: q, profile, roleName: (r) => t.role[r] });
const at = new Date("2026-12-04T10:00:00Z");
const pieceCount = (q: Build) => q.parts.reduce((s, p) => s + p.quantity, 0);

// Writes the exports for the external checks (OpenCascade, ezdxf) when asked: CAD_EXPORT_DIR=… pnpm vitest run cad
const out = process.env.CAD_EXPORT_DIR;
if (out) {
  mkdirSync(out, { recursive: true });
  const write = (name: string, q: Build, t = en, project = "Living-room wall unit") => {
    writeFileSync(join(out, `${name}.step`), toStep(src(q, t, project), { timestamp: at, fileName: `${name}.step` }));
    // What the checks compare with: every piece's size and place, the colours and names.
    const model = cadModel(src(q, t, project));
    writeFileSync(join(out, `${name}.json`), JSON.stringify({
      cabinets: model.cabinets.map((c) => ({ name: c.name, parts: c.parts.map((p) => ({ name: p.name, color: p.color, line: { length: p.line.length, width: p.line.width, thickness: p.line.thickness, quantity: p.line.quantity }, pieces: p.pieces.map(({ x, y, z, dx, dy, dz }) => ({ x, y, z, dx, dy, dz })) })) })),
    }, null, 1));
  };
  write("wall-unit", build);
  write("wall-unit-fr", build, fr, "Meuble de séjour «test»");
  write("two-cabinets", twoBuild);
}

describe("CAD model", () => {
  it("has every piece of every line, grouped by cabinet, with the board colour", () => {
    const model = cadModel(src(twoBuild));
    expect(model.cabinets.map((c) => c.name)).toEqual(["c1 Low cabinet", "c2"]);
    for (const line of twoBuild.parts) {
      const part = model.cabinets.flatMap((c) => c.parts).find((p) => p.line.id === line.id)!;
      expect(part.pieces).toHaveLength(line.quantity);
      expect(part.color).toBe(profile.boards.find((b) => b.id === line.boardId)!.color);
    }
    expect(model.cabinets[1]!.placement.x).toBe(600);
  });

  it("frames each piece right-handed over its own box, X along the length", () => {
    for (const p of cadModel(src()).cabinets.flatMap((c) => c.parts.flatMap((x) => x.pieces))) {
      const line = build.parts.find((l) => l.id === p.partId)!;
      const f = pieceFrame(p);
      // The far corner of the local box lands on the far corner of the piece's box.
      const corners = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [0, 1, 2].map((a) => f.origin[a]! + i * line.length * f.xDir[a]! + j * line.width * f.yDir[a]! + k * line.thickness * f.zDir[a]!))));
      const min = [0, 1, 2].map((a) => Math.min(...corners.map((c) => c[a]!)));
      const max = [0, 1, 2].map((a) => Math.max(...corners.map((c) => c[a]!)));
      expect(min.map((v) => +v.toFixed(6))).toEqual([p.x, p.y, p.z].map((v) => +v.toFixed(6)));
      expect(max.map((v) => +v.toFixed(6))).toEqual([p.x + p.dx, p.y + p.dy, p.z + p.dz].map((v) => +v.toFixed(6)));
    }
  });
});

describe("STEP", () => {
  const text = toStep(src(), { timestamp: at, fileName: "wall-unit.step" });
  const entities = (name: string) => text.split("\r\n").filter((l) => new RegExp(`^#\\d+=${name}\\(`).test(l));

  it("is an AP214 exchange file in millimetres", () => {
    expect(text.startsWith("ISO-10303-21;\r\nHEADER;")).toBe(true);
    expect(text).toContain("FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));");
    expect(text).toContain("FILE_NAME('wall-unit.step','2026-12-04T10:00:00'");
    expect(text).toContain("( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )");
    expect(text.trimEnd().endsWith("END-ISO-10303-21;")).toBe(true);
  });

  it("has one loose solid per piece: one product, no assembly and no shared definition", () => {
    const pieces = pieceCount(build);
    expect(entities("MANIFOLD_SOLID_BREP")).toHaveLength(pieces);
    expect(entities("ADVANCED_FACE")).toHaveLength(6 * pieces);
    expect(entities("EDGE_CURVE")).toHaveLength(12 * pieces);
    expect(entities("VERTEX_POINT")).toHaveLength(8 * pieces);
    expect(entities("PRODUCT")).toHaveLength(1);
    expect(entities("NEXT_ASSEMBLY_USAGE_OCCURRENCE")).toHaveLength(0);
    expect(entities("ITEM_DEFINED_TRANSFORMATION")).toHaveLength(0);
    expect(entities("ADVANCED_BREP_SHAPE_REPRESENTATION")).toHaveLength(1);
    expect(entities("STYLED_ITEM")).toHaveLength(pieces);
    expect(entities("COLOUR_RGB")).toHaveLength(new Set(build.parts.map((p) => profile.boards.find((b) => b.id === p.boardId)!.color)).size);
  });

  it("names every solid like the cut list, with its number when a line has several pieces", () => {
    const names = entities("MANIFOLD_SOLID_BREP").map((l) => l.match(/^#\d+=MANIFOLD_SOLID_BREP\('([^']*)'/)![1]);
    for (const line of build.parts) {
      const name = `${line.id} ${en.role[line.role]}`;
      const expected = line.quantity > 1 ? Array.from({ length: line.quantity }, (_, i) => `${name} (${i + 1}/${line.quantity})`) : [name];
      for (const n of expected) expect(names).toContain(n);
    }
  });

  it("places every solid where the piece is in the furniture", () => {
    const two = toStep(src(twoBuild), { timestamp: at, fileName: "two.step" });
    const points = new Map<string, number[]>();
    for (const l of two.split("\r\n")) {
      const m = l.match(/^(#\d+)=CARTESIAN_POINT\('',\(([^)]*)\)\)/);
      if (m) points.set(m[1]!, m[2]!.split(",").map(Number));
    }
    const vertexPoint = new Map<string, number[]>();
    for (const l of two.split("\r\n")) {
      const m = l.match(/^(#\d+)=VERTEX_POINT\('',(#\d+)\)/);
      if (m) vertexPoint.set(m[1]!, points.get(m[2]!)!);
    }
    // Vertices are written just before their solid: the 8 of each box, in solid order.
    const corners = [...vertexPoint.values()];
    const pieces = cadModel(src(twoBuild)).cabinets.flatMap((c) => c.parts.flatMap((p) => p.pieces));
    pieces.forEach((p, i) => {
      const box = corners.slice(8 * i, 8 * i + 8);
      const min = [0, 1, 2].map((a) => Math.min(...box.map((c) => c[a]!)));
      const max = [0, 1, 2].map((a) => Math.max(...box.map((c) => c[a]!)));
      expect(min.map((v) => +v.toFixed(3))).toEqual([p.x, p.y, p.z].map((v) => +v.toFixed(3)));
      expect(max.map((v) => +v.toFixed(3))).toEqual([p.x + p.dx, p.y + p.dy, p.z + p.dz].map((v) => +v.toFixed(3)));
    });
  });

  it("references only entities that exist, each written once", () => {
    const ids = new Set(text.match(/^#\d+(?==)/gm));
    expect(ids.size).toBe(text.match(/^#\d+=/gm)!.length);
    for (const r of text.match(/#\d+(?!=)/g)!) expect(ids.has(r)).toBe(true);
  });

  it("is the same for the same furniture except for the timestamp", () => {
    const again = toStep(src(), { timestamp: new Date("2027-01-01T00:00:00Z"), fileName: "wall-unit.step" });
    expect(again.replace(/2027-01-01T00:00:00/, "2026-12-04T10:00:00")).toBe(text);
  });

  it("encodes strings and reals as ISO 10303-21 requires", () => {
    expect(str("Côté d'angle \\")).toBe("'C\\X2\\00F4\\X0\\t\\X2\\00E9\\X0\\ d''angle \\\\'");
    expect(real(0)).toBe("0.");
    expect(real(-0)).toBe("0.");
    expect(real(1920)).toBe("1920.");
    expect(real(0.5)).toBe("0.5");
    expect(real(1e-7)).toBe("0.");
    expect(real(-12.25)).toBe("-12.25");
  });
});

describe("export files", () => {
  it("names the STEP file and gives the save dialog its type", async () => {
    const fileName = (ext: string) => `living-room-wall-unit-x.${ext}`;
    const step = await cadFile({ t: en, project: "Living-room wall unit", build, profile, fileName, now: at });
    expect(step.name).toBe("living-room-wall-unit-x.step");
    expect(step.filter.extension).toBe("step");
    expect(new TextDecoder().decode(step.bytes)).toBe(toStep(src(), { timestamp: at, fileName: step.name }));
  });
});
