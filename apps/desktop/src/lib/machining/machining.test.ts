import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createBuild, machineParts, parseProfile, sampleSwissWorkshop, type Bore, type DesignV1Input, type Operation, type Build } from "@timbr/engine";
import DxfParser from "dxf-parser";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { fr } from "../../i18n/fr";
import { sampleDesign } from "../../sample-project";
import { cp1252, escape, layerName } from "./dxf";
import { machineFiles, machiningZip } from "./export";
import { machiningLabels } from "./index";
import { parseCix, parseMpr, programSvg, type ReadOp } from "./parsers";
import { programFiles, turnOver, type MachiningSource, type ProgramFile } from "./programs";

const profile = parseProfile(sampleSwissWorkshop);
const build: Build = createBuild(sampleDesign, profile, { nesting: false });
const doorAndDrawers: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [
    { id: "c1", name: "Low cabinet", width: 1000, height: 800, depth: 500, columns: [
      { sections: [{ kind: "door", door: "left", shelves: 1 }] },
      { sections: [{ kind: "drawers", drawers: 3 }] },
    ] },
  ],
};
const second = createBuild(doorAndDrawers, profile, { nesting: false });
const src = (q: Build = build, t = en, project = "Living-room wall unit"): MachiningSource => ({ project, build: q, profile, roleName: (r) => t.role[r] });
const at = new Date("2026-12-04T10:00:00Z");

/** The operations a file should hold, as the readers return them. */
function expected(f: ProgramFile): ReadOp[] {
  return f.operations.map((o: Operation): ReadOp => {
    if (o.kind === "cutout") throw new Error("no cut-outs in these designs");
    if (o.kind === "groove") return { kind: "groove", x: o.x1, y: o.y1, x2: o.x2, y2: o.y2, z: 0, diameter: o.width, depth: o.depth, name: "" };
    if (o.side === "top") return { kind: "vertical", x: o.x, y: o.y, z: f.program.thickness, diameter: o.diameter, depth: o.depth, name: "" };
    return { kind: "horizontal", side: o.side, x: o.x, y: o.y, z: o.z, diameter: o.diameter, depth: o.depth, name: "" };
  });
}
const strip = (ops: ReadOp[]) => ops.map(({ name: _, ...o }) => o);

// Writes the files for the dev-time checks (ezdxf, renderings) when asked: MACHINING_EXPORT_DIR=… pnpm vitest run machining
const out = process.env.MACHINING_EXPORT_DIR;
if (out) {
  mkdirSync(out, { recursive: true });
  for (const [name, q] of [["wall-unit", build], ["low-cabinet", second]] as const) {
    for (const format of ["mpr", "cix", "dxf"] as const) {
      const dir = join(out, name, format);
      mkdirSync(dir, { recursive: true });
      const { files } = machineFiles(format, src(q), machiningLabels(en));
      for (const f of files) {
        writeFileSync(join(dir, f.name), f.bytes);
        if (format !== "dxf") {
          const read = format === "mpr" ? parseMpr(f.text) : parseCix(f.text);
          writeFileSync(join(dir, `${f.name}.svg`), programSvg(read, `${f.name} (read back from the ${format.toUpperCase()} file)`));
        }
      }
      writeFileSync(join(out, `${name}-${format}.zip`), machiningZip(format, src(q), machiningLabels(en), at));
    }
  }
}

describe("program files", () => {
  it("has one file per line and hand, a second one for the other face, none for parts without machining", () => {
    const files = programFiles(src(second));
    const { programs } = machineParts(second, profile);
    // Every program with operations has a face-1 or face-2 file; the face-2 files hold exactly the other face's bores.
    for (const p of programs) {
      const own = files.filter((f) => f.program.partId === p.partId && f.program.variant === p.variant);
      if (p.operations.length === 0) expect(own).toEqual([]);
      else expect(own.flatMap((f) => f.operations).length).toBe(p.operations.length);
      for (const f of own) {
        expect(f.operations.every((o) => o.side !== "bottom")).toBe(true);
        expect(f.base).toBe(`${p.partId}${p.variant}_${p.boardId}${f.face === 2 ? "_2" : ""}`);
      }
    }
    // The sides (hinge plates on the left one only) are two lines; the upright is drilled on both faces.
    const sides = files.filter((f) => f.program.role === "side").map((f) => f.base);
    expect(sides).toEqual(["P01_W1000-19", "P02_W1000-19"]);
    expect(files.filter((f) => f.program.role === "upright").map((f) => f.face)).toEqual([1, 2]);
    expect(files.some((f) => f.program.role === "back" || f.program.role === "adjustable_shelf" || f.program.role === "plinth")).toBe(false);
  });

  it("names the two hands of a line of mirrored pieces", () => {
    const open = createBuild({ schemaVersion: 1, cabinets: [{ id: "c1", width: 800, height: 1200, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 2 }] }] }] },
      profile, { nesting: false });
    const sides = programFiles(src(open)).filter((f) => f.program.role === "side");
    expect(sides.map((f) => [f.base, f.program.quantity])).toEqual([["P01a_W1000-19", 1], ["P01b_W1000-19", 1]]);
  });

  it("turns the other face over about the length", () => {
    const bore: Bore = { kind: "bore", side: "bottom", x: 100, y: 37, z: 0, diameter: 5, depth: 10, through: false, purpose: "shelf_pin" };
    expect(turnOver([bore, { ...bore, side: "top" }], 400, 19)).toEqual([{ ...bore, side: "top", y: 363, z: 19 }]);
  });
});

describe("woodWOP MPR", () => {
  it("reads back to the engine's operations, with the workpiece and the warning", () => {
    for (const q of [build, second]) {
      const { files, programs } = machineFiles("mpr", src(q), machiningLabels(en));
      expect(files.length).toBe(programs.length);
      files.forEach((file, i) => {
        const f = programs[i]!;
        const read = parseMpr(file.text);
        expect(read.header.VERSION).toBe("4.0 Alpha");
        expect([read.length, read.width, read.thickness]).toEqual([f.program.length, f.program.width, f.program.thickness]);
        expect(read.vars).toEqual({ L: String(f.program.length), B: String(f.program.width), D: String(f.program.thickness) });
        expect(read.header._BSX).toBe(f.program.length.toFixed(6));
        expect(strip(read.ops)).toEqual(strip(expected(f)));
        expect(read.comments.some((c) => c.includes("NOT VALIDATED"))).toBe(true);
        expect(file.name).toBe(`${f.base}.mpr`);
        expect(file.text).toMatch(/^\[H\r\n/);
        expect(file.text).toMatch(/\r\n!\r\n$/);
        // ASCII only.
        expect([...file.bytes].every((b) => b < 128)).toBe(true);
      });
    }
  });

  it("drills horizontal bores from the edge they enter", () => {
    const { files } = machineFiles("mpr", src(second), machiningLabels(en));
    const top = files.find((f) => f.name.startsWith("P03"))!;
    const h = parseMpr(top.text).blocks.filter((b) => b.name === "BohrHoriz");
    expect(new Set(h.map((b) => b.params.BM))).toEqual(new Set(["XP", "XM"]));
    for (const b of h) expect(b.params.XA).toBe(b.params.BM === "XP" ? "0" : top.text.match(/LA="([\d.]+)"/)![1]);
  });
});

describe("bSolid CIX", () => {
  it("reads back to the engine's operations, with the panel size and the warning", () => {
    for (const q of [build, second]) {
      const { files, programs } = machineFiles("cix", src(q), machiningLabels(en));
      files.forEach((file, i) => {
        const f = programs[i]!;
        const read = parseCix(file.text);
        expect([read.length, read.width, read.thickness]).toEqual([f.program.length, f.program.width, f.program.thickness]);
        expect(strip(read.ops)).toEqual(strip(expected(f)));
        expect(read.comments.some((c) => c.includes("NOT VALIDATED"))).toBe(true);
        expect(read.macros.every((m) => ["BV", "BH", "ROUT", "START_POINT", "LINE_EP", "ENDPATH"].includes(m.name))).toBe(true);
        expect([...file.bytes].every((b) => b < 128)).toBe(true);
      });
    }
  });
});

describe("DXF with machining layers", () => {
  it("writes text in Windows-1252, other characters escaped", () => {
    expect(escape("Ω ok € é\n")).toBe("\\U+03A9 ok € é ");
    expect([...cp1252("€é")]).toEqual([0x80, 0xe9]);
  });

  it("names layers from the profile's convention", () => {
    expect(layerName("DRILL_V_D{d}_T{t}", { d: 5, t: 12.5 })).toBe("DRILL_V_D5_T12P5");
    expect(layerName("DRILL_H_{edge}_D{d}_T{t}", { d: 8, t: 34, edge: "XL" })).toBe("DRILL_H_XL_D8_T34");
    expect(layerName("groove w{w} t{t}", { w: 4, t: 8 })).toBe("GROOVE_W4_T8");
  });

  it("draws every operation on its layer, read back by a DXF reader", () => {
    const { files, programs } = machineFiles("dxf", src(second, fr), machiningLabels(fr));
    const parser = new DxfParser();
    files.forEach((file, i) => {
      const f = programs[i]!;
      const dxf = parser.parseSync(new TextDecoder("windows-1252").decode(file.bytes))!;
      expect(dxf.header.$ACADVER).toBe("AC1009");
      const ents = dxf.entities as Array<{ type: string; layer: string; center?: { x: number; y: number }; radius?: number; vertices?: Array<{ x: number; y: number }> }>;
      const outline = ents.filter((e) => e.layer === "CONTOUR");
      expect(outline.length).toBe(1);
      expect(outline[0]!.vertices!.map((v) => [v.x, v.y])).toEqual([[0, 0], [f.program.length, 0], [f.program.length, f.program.width], [0, f.program.width]]);
      const circles = ents.filter((e) => e.type === "CIRCLE");
      const faceBores = f.operations.filter((o): o is Bore => o.kind === "bore" && (o.side === "top" || o.side === "bottom"));
      expect(circles.length).toBe(faceBores.length);
      for (const b of faceBores) {
        const layer = b.side === "top" ? layerName("DRILL_V_D{d}_T{t}", { d: b.diameter, t: b.depth }) : layerName("DRILL_V2_D{d}_T{t}", { d: b.diameter, t: b.depth });
        expect(circles.some((c) => c.layer === layer && Math.abs(c.center!.x - b.x) < 1e-3 && Math.abs(c.center!.y - b.y) < 1e-3 && Math.abs(c.radius! - b.diameter / 2) < 1e-3)).toBe(true);
      }
      const lines = ents.filter((e) => e.type === "LINE");
      expect(lines.length).toBe(f.operations.length - faceBores.length);
      expect(Object.keys(dxf.tables.layer.layers)).toEqual(expect.arrayContaining(["CONTOUR", "TEXT", ...new Set(lines.map((l) => l.layer))]));
    });
    // French text in Windows-1252.
    expect(files.some((f) => new TextDecoder("windows-1252").decode(f.bytes).includes("Côté"))).toBe(true);
  });
});

describe("zip", () => {
  it("holds every file and a README with the warning, and is reproducible", () => {
    for (const format of ["mpr", "cix", "dxf"] as const) {
      const zip = machiningZip(format, src(), machiningLabels(en), at);
      expect(machiningZip(format, src(), machiningLabels(en), at)).toEqual(zip);
      const entries = unzipSync(zip);
      const { files } = machineFiles(format, src(), machiningLabels(en));
      expect(Object.keys(entries).sort()).toEqual([...files.map((f) => f.name), "README.txt"].sort());
      const readme = new TextDecoder().decode(entries["README.txt"]);
      expect(readme).toContain("NOT been validated");
      for (const f of files) expect(readme).toContain(f.name);
      expect(readme).toContain("No holes or grooves:");
    }
  });
});
