import { computeCost, createBuild, parseProfile, sampleSwissWorkshop, type Build } from "@timbr/engine";
import readXlsxFile from "read-excel-file/universal";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleProject } from "../sample-project";
import { csvNumber, cutListSheets, loadCsvFormat, sheetName, slug, toCsv, toXlsx } from "./cutlist";

const profile = parseProfile(sampleSwissWorkshop);
const build: Build = createBuild(sampleProject.design, profile);
// The cost lines of the same parts: the cut list's totals must match them (without any money).
const cost = computeCost(build, { ...profile, nesting: { ...profile.nesting, mode: "optimised" } }, build.nesting);

describe("cut list model", () => {
  const [cut, edging, hardware, boards] = cutListSheets(build, en, profile);

  it("has one row per part line with translated role, board name and the four edges", () => {
    expect(cut!.rows).toHaveLength(build.parts.length);
    expect(cut!.columns.map((c) => c.head).slice(0, 3)).toEqual(["Part", "Role", "Cabinet"]);
    const side = build.parts.find((p) => p.role === "side")!;
    const row = cut!.rows[build.parts.indexOf(side)]!;
    expect(row[0]).toBe(side.id);
    expect(row[1]).toBe("Side");
    expect(row[3]).toBe(side.boardId);
    expect(row[4]).toBe("Premium white");
    expect(row.slice(10, 14)).toEqual([side.edges.length1 ?? "", side.edges.length2 ?? "", side.edges.width1 ?? "", side.edges.width2 ?? ""]);
    expect(row[14]).toBe(side.operations.holes);
  });

  it("puts the engine flags of a part in its notes", () => {
    const flagged = { ...build, messages: [{ code: "shelf_span_exceeded" as const, level: "warning" as const, params: {}, cabinetId: "c1", partId: build.parts[0]!.id }] };
    const [s] = cutListSheets(flagged, fr, profile);
    expect(s!.rows[0]![s!.rows[0]!.length - 1]).toBe("fléchit");
    expect(s!.columns[1]!.head).toBe("Désignation");
  });

  it("matches the edging and material cost lines without any money", () => {
    const lines = cost.lines.filter((l) => l.category === "edging");
    expect(edging!.rows.map((r) => r[4])).toEqual(lines.map((l) => l.quantity));
    expect(edging!.rows.map((r) => r[3])).toEqual(lines.map((l) => l.details!.edges));
    expect(edging!.rows[0]![2]).toBe(1);
    const material = cost.lines.filter((l) => l.category === "material");
    expect(boards!.rows.map((r) => [r[0], r[4], r[5]])).toEqual(material.map((l) => [l.key, l.details!.netM2, l.details!.sheets]));
    expect(hardware!.rows.reduce((s, r) => s + (r[4] as number), 0)).toBe(build.hardware.reduce((s, h) => s + h.quantity, 0));
  });

  it("names boards, bands and hardware from the profile", () => {
    const renamed = parseProfile({ ...sampleSwissWorkshop, boards: sampleSwissWorkshop.boards.map((b) => ({ ...b, name: `${b.name} (new)` })) });
    const [s] = cutListSheets(build, en, renamed);
    expect(s!.rows.find((r) => r[3] === "W1000-19")![4]).toBe("Premium white (new)");
    expect(edging!.rows.every((r) => r[1] !== "")).toBe(true);
    expect(hardware!.rows.every((r) => r[2] !== "")).toBe(true);
  });

  it("estimates sheets from the area while the cutting plan is computed", () => {
    const [, , , pending] = cutListSheets({ ...build, nesting: null }, en, profile);
    expect(pending!.rows.map((r) => r[0])).toEqual(boards!.rows.map((r) => r[0]));
    expect(pending!.rows.every((r) => (r[5] as number) >= 1)).toBe(true);
  });
});

describe("CSV", () => {
  const [cut] = cutListSheets(build, en, profile);

  it("starts with a byte order mark, uses ; and CRLF, writes lengths with one decimal", () => {
    const csv = toCsv(cut!);
    expect(csv.startsWith("﻿Part;Role;Cabinet;")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(build.parts.length + 2);
    expect(lines[lines.length - 1]).toBe("");
    const p = build.parts[0]!;
    expect(lines[1]!.split(";")[6]).toBe(p.length.toFixed(1));
  });

  it("quotes numbers when the decimal mark is the separator, and fields with quotes", () => {
    const csv = toCsv({ name: "x", columns: [{ head: "A", kind: "length", width: 1 }, { head: "B", kind: "text", width: 1 }], rows: [[1920, 'say "hi", ok']] }, { separator: ",", decimal: "," });
    expect(csv).toBe('﻿A,B\r\n"1920,0","say ""hi"", ok"\r\n');
    expect(csvNumber(0.4567, "decimal", ".")).toBe("0.457");
    expect(csvNumber(3, "int", ",")).toBe("3");
  });

  it("reads the saved format, Swiss by default", () => {
    expect(loadCsvFormat({ getItem: () => null })).toEqual({ separator: ";", decimal: "." });
    expect(loadCsvFormat({ getItem: () => '{"separator":",","decimal":","}' })).toEqual({ separator: ",", decimal: "," });
    expect(loadCsvFormat({ getItem: () => "{bad" })).toEqual({ separator: ";", decimal: "." });
  });
});

describe("Excel workbook", () => {
  it("writes four sheets that read back with numbers as numbers", async () => {
    const sheets = cutListSheets(build, fr, profile);
    const bytes = await toXlsx(sheets);
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]); // zip
    const read = await readXlsxFile(new Blob([bytes as BlobPart]));
    expect(read.map((s) => s.sheet)).toEqual(["Liste de débit", "Chants", "Quincaillerie", "Panneaux"]);
    const cut = read[0]!.data;
    expect(cut[0]![0]).toBe("Pièce");
    expect(cut).toHaveLength(build.parts.length + 1);
    expect(cut[1]![6]).toBe(build.parts[0]!.length);
    const metres = read[1]!.data.slice(1).map((r) => r[4]);
    expect(metres).toEqual(cost.lines.filter((l) => l.category === "edging").map((l) => l.quantity));
  });

  it("makes safe sheet and file names", () => {
    expect(sheetName("a/b:c*d?[e]".padEnd(40, "x"))).toHaveLength(31);
    expect(slug("Cuisine Müller / 2e étage")).toBe("cuisine-muller-2e-etage");
    expect(slug("///")).toBe("project");
  });
});
