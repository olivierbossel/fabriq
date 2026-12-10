import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createBuild, parseProfile, sampleSwissWorkshop, type DesignV1Input, type Build } from "@timbr/engine";
import DxfParser from "dxf-parser";
import { unzipSync } from "fflate";
import { validateBytes } from "gltf-validator";
import { describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { de } from "../../i18n/de";
import { fr } from "../../i18n/fr";
import { it as it_ } from "../../i18n/it";
import { sampleProject } from "../../sample-project";
import { cadFile, cadLabels } from "./export";
import { cp1252, escape, panelDxf, panelDxfFiles, toDxfZip } from "./dxf";
import { toGlb } from "./gltf";
import { sceneBox } from "../preview3d";
import { cadModel, pieceFrame, type CadSource, type GlbTexture } from "./model";
import { deflateSync } from "node:zlib";
import { real, str, toStep } from "./step";

const profile = parseProfile(sampleSwissWorkshop);
const build: Build = createBuild(sampleProject.design, profile, { nesting: false });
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
    writeFileSync(join(out, `${name}.glb`), toGlb(src(q, t, project)));
    writeFileSync(join(out, `${name}-dxf.zip`), toDxfZip(src(q, t, project), { labels: cadLabels(t), timestamp: at }));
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

  it("has one box solid per part line, one occurrence per piece, and assemblies per cabinet", () => {
    const lines = build.parts.length;
    expect(entities("MANIFOLD_SOLID_BREP")).toHaveLength(lines);
    expect(entities("ADVANCED_FACE")).toHaveLength(6 * lines);
    expect(entities("EDGE_CURVE")).toHaveLength(12 * lines);
    expect(entities("VERTEX_POINT")).toHaveLength(8 * lines);
    expect(entities("PRODUCT")).toHaveLength(1 + build.cabinets.length + lines);
    expect(entities("NEXT_ASSEMBLY_USAGE_OCCURRENCE")).toHaveLength(build.cabinets.length + pieceCount(build));
    expect(entities("STYLED_ITEM")).toHaveLength(lines);
    expect(entities("COLOUR_RGB")).toHaveLength(new Set(build.parts.map((p) => profile.boards.find((b) => b.id === p.boardId)!.color)).size);
  });

  it("names every part with its id and role and gives its size", () => {
    for (const line of build.parts) {
      const product = entities("PRODUCT").find((l) => l.includes(`PRODUCT('${line.id}',`))!;
      expect(product).toContain(`'${line.id} ${en.role[line.role]}'`);
      expect(product).toContain(`${line.length} × ${line.width} × ${line.thickness} mm`.replace(/×/g, "\\X2\\00D7\\X0\\"));
    }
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

describe("DXF per panel", () => {
  const files = panelDxfFiles(src(), cadLabels(en));
  const parser = new DxfParser();

  it("has one file per part line, named after the part", () => {
    expect(files).toHaveLength(build.parts.length);
    expect(files[0]!.name).toBe(`${build.parts[0]!.id}-side.dxf`);
    expect(new Set(files.map((f) => f.name)).size).toBe(files.length);
  });

  it("parses back: R12, closed outline at true size, layers, texts and edge marks", () => {
    files.forEach((f, i) => {
      const line = build.parts[i]!;
      const dxf = parser.parseSync(f.text)!;
      expect(dxf.header.$ACADVER).toBe("AC1009");
      expect(Object.keys(dxf.tables.layer.layers).sort()).toEqual(["0", "EDGES", "GRAIN", "OUTLINE", "TEXT"]);
      const outline = dxf.entities.filter((e) => e.layer === "OUTLINE");
      expect(outline).toHaveLength(1);
      const poly = outline[0] as unknown as { type: string; shape: boolean; vertices: Array<{ x: number; y: number }> };
      expect(poly.type).toBe("POLYLINE");
      expect(poly.shape).toBe(true);
      expect(poly.vertices.map((v) => [v.x, v.y])).toEqual([[0, 0], [line.length, 0], [line.length, line.width], [0, line.width]]);
      const texts = dxf.entities.filter((e) => e.type === "TEXT" && e.layer === "TEXT").map((e) => (e as unknown as { text: string }).text);
      expect(texts[0]).toBe(`${line.id} ${en.role[line.role]}`);
      expect(texts.join("\n")).toContain(`Board ${line.boardId}`);
      expect(texts.join("\n")).toContain(`thickness ${line.thickness} mm`);
      expect(texts.join("\n")).toContain(`Holes ${line.operations.holes}, hinge cups ${line.operations.hingeCups}, grooves ${line.operations.grooves}`);
      const banded = Object.values(line.edges).filter(Boolean).length;
      expect(dxf.entities.filter((e) => e.layer === "EDGES" && e.type === "LINE")).toHaveLength(banded);
      const grain = profile.boards.find((b) => b.id === line.boardId)!.grain && line.grain === "length";
      expect(dxf.entities.filter((e) => e.layer === "GRAIN" && e.type === "LINE")).toHaveLength(grain ? 3 : 0);
    });
  });

  it("names the banded sides as the interface does (FR l1/l2, DE B1/B2, IT La1/La2)", () => {
    const edgeTexts = (t: typeof en) => {
      const all = panelDxfFiles(src(build, t), cadLabels(t)).flatMap((f) => parser.parseSync(f.text)!.entities)
        .filter((e) => e.type === "TEXT" && e.layer === "EDGES").map((e) => (e as unknown as { text: string }).text.split(" ")[0]);
      return [...new Set(all)].sort();
    };
    const widthBanded = build.parts.some((p) => p.edges.width1 || p.edges.width2);
    expect(widthBanded).toBe(true);
    for (const [t, w] of [[en, "W"], [fr, "l"], [de, "B"], [it_, "La"]] as const) {
      const names = edgeTexts(t);
      expect(names.every((n) => Object.values(t.parts.side).includes(n))).toBe(true);
      expect(names.some((n) => n.startsWith(w))).toBe(true);
    }
  });

  it("writes text in Windows-1252 as its header says, other characters escaped", () => {
    const frFiles = panelDxfFiles(src(build, fr), cadLabels(fr));
    expect(frFiles[0]!.text).toContain("$DWGCODEPAGE\r\n3\r\nANSI_1252");
    expect(frFiles[0]!.text).toContain("P01 Côté");
    expect(new TextDecoder("windows-1252").decode(frFiles[0]!.bytes)).toBe(frFiles[0]!.text);
    expect([...frFiles[0]!.bytes].includes(0xf4)).toBe(true);
    expect(escape("Ω ok € é\n")).toBe("\\U+03A9 ok € é ");
    expect([...cp1252("€é")]).toEqual([0x80, 0xe9]);
  });

  it("zips the files reproducibly", () => {
    const zip = toDxfZip(src(), { labels: cadLabels(en), timestamp: at });
    const entries = unzipSync(zip);
    expect(Object.keys(entries)).toEqual(files.map((f) => f.name));
    expect(entries[files[0]!.name]).toEqual(files[0]!.bytes);
    expect(toDxfZip(src(), { labels: cadLabels(en), timestamp: at })).toEqual(zip);
  });

  it("draws a small panel without text outside it", () => {
    const line = { ...build.parts[0]!, length: 120, width: 60 };
    const dxf = parser.parseSync(panelDxf(line, { name: "P99 Test", board: undefined, cabinet: "c1", labels: cadLabels(en) }))!;
    for (const e of dxf.entities.filter((x) => x.type === "TEXT") as unknown as Array<{ startPoint: { x: number; y: number } }>) {
      expect(e.startPoint.x).toBeGreaterThanOrEqual(0);
      expect(e.startPoint.y).toBeGreaterThanOrEqual(0);
      expect(e.startPoint.x).toBeLessThanOrEqual(120);
      expect(e.startPoint.y).toBeLessThanOrEqual(60);
    }
  });
});

describe("glTF", () => {
  const glb = toGlb(src());
  const json = () => {
    const len = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true);
    return JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + len))) as {
      nodes: Array<{ name: string; mesh?: number; children?: number[]; translation?: number[]; extras?: { partId: string } }>;
      materials: Array<{ name: string; pbrMetallicRoughness: { baseColorFactor: number[] } }>;
      meshes: unknown[];
      accessors: Array<{ max?: number[] }>;
    };
  };

  it("passes the Khronos glTF validator without errors or warnings", async () => {
    for (const bytes of [glb, toGlb(src(twoBuild))]) {
      const report = await validateBytes(bytes);
      expect(report.issues.messages.filter((m) => m.severity <= 1)).toEqual([]);
      expect(report.issues.numErrors).toBe(0);
      expect(report.issues.numWarnings).toBe(0);
    }
  });

  it("has a node per piece named after its part line, with the board colour", () => {
    const g = json();
    const pieces = g.nodes.filter((n) => n.mesh !== undefined);
    expect(pieces).toHaveLength(pieceCount(build));
    expect(g.meshes.length).toBe(build.parts.length);
    for (const line of build.parts) {
      const mine = pieces.filter((n) => n.extras?.partId === line.id);
      expect(mine).toHaveLength(line.quantity);
      expect(mine[0]!.name.startsWith(`${line.id} ${en.role[line.role]}`)).toBe(true);
    }
    const oak = g.materials.find((m) => m.name.startsWith("H1145-19"))!;
    // #b8895a in linear light.
    expect(oak.pbrMetallicRoughness.baseColorFactor.map((v) => +v.toFixed(3))).toEqual([0.479, 0.25, 0.102, 1]);
    expect(g.nodes[0]!.name).toBe("Living-room wall unit");
  });

  it("puts every piece where the 3D preview draws it (metres, Y up)", () => {
    const g = json();
    const pieces = cadModel(src(twoBuild)).cabinets.flatMap((c) => c.parts.flatMap((p) => p.pieces));
    const two = (() => {
      const bytes = toGlb(src(twoBuild));
      const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
      return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len))) as ReturnType<typeof json>;
    })();
    expect(g.nodes.length).toBeGreaterThan(0);
    const placed: number[][] = [];
    for (const cab of two.nodes[0]!.children!.map((i) => two.nodes[i]!)) {
      for (const node of cab.children!.map((i) => two.nodes[i]!)) {
        const min = [0, 1, 2].map((a) => cab.translation![a]! + node.translation![a]!);
        const size = two.accessors[(two.meshes[node.mesh!] as { primitives: Array<{ attributes: { POSITION: number } }> }).primitives[0]!.attributes.POSITION]!.max!;
        placed.push([...min, ...min.map((v, a) => v + size[a]!)]);
      }
    }
    expect(placed).toHaveLength(pieces.length);
    pieces.forEach((p, i) => {
      const { center, size } = sceneBox(p);
      const want = [...center.map((c, a) => (c - size[a]! / 2) / 1000), ...center.map((c, a) => (c + size[a]! / 2) / 1000)];
      // Float32 positions: within a micrometre.
      want.forEach((v, k) => expect(Math.abs(placed[i]![k]! - v)).toBeLessThan(1e-6));
    });
  });

  it("is the same for the same furniture", () => {
    expect(toGlb(src())).toEqual(glb);
  });

  it("embeds library textures with mm texture coordinates and stays valid", async () => {
    const tex: GlbTexture = { name: "Halifax Oak", tile: { width: 2800, height: 2070 }, grain: "horizontal", baseColor: { bytes: tinyPng([200, 150, 100]), mimeType: "image/png" },
      normal: { bytes: tinyPng([128, 128, 255]), mimeType: "image/png" }, metallicRoughness: { bytes: tinyPng([255, 180, 0]), mimeType: "image/png" } };
    const fronts = new Set(["door", "drawer_front", "flap", "front_panel"]);
    const bytes = toGlb({ ...src(), textures: { finishOf: (p) => (fronts.has(p.role) ? { textureId: "tex_aaaaaaaaaaaa" } : undefined), textures: new Map([["tex_aaaaaaaaaaaa", tex]]) } });
    const report = await validateBytes(bytes);
    expect(report.issues.messages.filter((m) => m.severity <= 1)).toEqual([]);
    const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
    const g = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len))) as {
      images: unknown[]; materials: Array<{ name: string; pbrMetallicRoughness: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown }; normalTexture?: unknown }>;
      meshes: Array<{ primitives: Array<{ attributes: { TEXCOORD_0?: number; POSITION: number } }> }>; accessors: Array<{ max?: number[]; min?: number[] }>;
    };
    expect(g.images).toHaveLength(3);
    const oak = g.materials.find((m) => m.name.includes("Halifax Oak"))!;
    expect(oak.pbrMetallicRoughness.baseColorTexture).toBeDefined();
    expect(oak.pbrMetallicRoughness.metallicRoughnessTexture).toBeDefined();
    expect(oak.normalTexture).toBeDefined();
    const textured = g.meshes.filter((m) => m.primitives[0]!.attributes.TEXCOORD_0 !== undefined);
    expect(textured.length).toBeGreaterThan(0);
    // Without textures the file is unchanged.
    expect(toGlb({ ...src(), textures: { finishOf: () => undefined, textures: new Map() } })).toEqual(glb);
  });
});

/** A valid 2 × 2 RGB PNG of one colour. */
function tinyPng(rgb: [number, number, number]): Uint8Array {
  const crc = (b: Uint8Array) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, 2);
  new DataView(ihdr.buffer).setUint32(4, 2);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = new Uint8Array([0, ...rgb, ...rgb, 0, ...rgb, ...rgb]);
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", new Uint8Array(deflateSync(raw))), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

describe("export files", () => {
  it("names the three files and gives the save dialog their type", async () => {
    const fileName = (ext: string) => `living-room-wall-unit-x.${ext}`;
    const input = { t: en, project: "Living-room wall unit", build, profile, fileName, now: at };
    const step = await cadFile("step", input);
    const dxf = await cadFile("dxf", input);
    const glb = await cadFile("glb", input);
    expect([step.name, dxf.name, glb.name]).toEqual(["living-room-wall-unit-x.step", "living-room-wall-unit-x.zip", "living-room-wall-unit-x.glb"]);
    expect([step.filter.extension, dxf.filter.extension, glb.filter.extension]).toEqual(["step", "zip", "glb"]);
    expect(new TextDecoder().decode(step.bytes)).toBe(toStep(src(), { timestamp: at, fileName: step.name }));
    expect(dxf.bytes).toEqual(toDxfZip(src(), { labels: cadLabels(en), timestamp: at }));
    expect(glb.bytes).toEqual(toGlb(src()));
  });
});
