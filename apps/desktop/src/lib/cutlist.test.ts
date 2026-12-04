import { createQuote, parseProfile, sampleSwissWorkshop, type Quote } from "@timbr/engine";
import readXlsxFile from "read-excel-file/universal";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleProject } from "../sample-project";
import { csvNumber, cutListSheets, loadCsvFormat, sheetName, slug, toCsv, toXlsx } from "./cutlist";

const profile = parseProfile(sampleSwissWorkshop);
const quote: Quote = createQuote(sampleProject.design, profile, { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" });

describe("cut list model", () => {
  const [cut, edging, hardware, boards] = cutListSheets(quote, en, [profile]);

  it("has one row per part line with translated role, board name and the four edges", () => {
    expect(cut!.rows).toHaveLength(quote.parts.length);
    expect(cut!.columns.map((c) => c.head).slice(0, 3)).toEqual(["Part", "Role", "Cabinet"]);
    const side = quote.parts.find((p) => p.role === "side")!;
    const row = cut!.rows[quote.parts.indexOf(side)]!;
    expect(row[0]).toBe(side.id);
    expect(row[1]).toBe("Side");
    expect(row[3]).toBe(side.boardId);
    expect(row[4]).toBe("Premium white");
    expect(row.slice(10, 14)).toEqual([side.edges.length1 ?? "", side.edges.length2 ?? "", side.edges.width1 ?? "", side.edges.width2 ?? ""]);
    expect(row[14]).toBe(side.operations.holes);
  });

  it("puts the engine flags of a part in its notes", () => {
    const flagged = { ...quote, messages: [{ code: "shelf_span_exceeded" as const, level: "warning" as const, params: {}, cabinetId: "c1", partId: quote.parts[0]!.id }] };
    const [s] = cutListSheets(flagged, fr, [profile]);
    expect(s!.rows[0]![s!.rows[0]!.length - 1]).toBe("fléchit");
    expect(s!.columns[1]!.head).toBe("Désignation");
  });

  it("takes edge banding metres and board figures from the quote's cost lines", () => {
    const lines = quote.costLines.filter((l) => l.category === "edging");
    expect(edging!.rows.map((r) => r[4])).toEqual(lines.map((l) => l.quantity));
    expect(edging!.rows[0]![2]).toBe(1);
    const material = quote.costLines.filter((l) => l.category === "material");
    expect(boards!.rows.map((r) => [r[0], r[4], r[5]])).toEqual(material.map((l) => [l.key, l.details!.netM2, l.details!.sheets]));
    expect(hardware!.rows.reduce((s, r) => s + (r[4] as number), 0)).toBe(quote.hardware.reduce((s, h) => s + h.quantity, 0));
  });

  it("names things from the quote's own cost lines before any profile", () => {
    const renamed = { ...quote, costLines: quote.costLines.map((l) => (l.key === "W1000-19" ? { ...l, label: "Old white" } : l)) };
    const other = parseProfile({ ...sampleSwissWorkshop, boards: sampleSwissWorkshop.boards.map((b) => ({ ...b, name: "Renamed" })) });
    const [s] = cutListSheets(renamed, en, [other]);
    expect(s!.rows.find((r) => r[3] === "W1000-19")![4]).toBe("Old white");
    const [noProfile] = cutListSheets(quote, en, []);
    expect(noProfile!.rows[0]![4]).not.toBe("");
  });
});

describe("CSV", () => {
  const [cut] = cutListSheets(quote, en, [profile]);

  it("starts with a byte order mark, uses ; and CRLF, writes lengths with one decimal", () => {
    const csv = toCsv(cut!);
    expect(csv.startsWith("﻿Part;Role;Cabinet;")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(quote.parts.length + 2);
    expect(lines[lines.length - 1]).toBe("");
    const p = quote.parts[0]!;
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
    const sheets = cutListSheets(quote, fr, [profile]);
    const bytes = await toXlsx(sheets);
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]); // zip
    const read = await readXlsxFile(new Blob([bytes as BlobPart]));
    expect(read.map((s) => s.sheet)).toEqual(["Liste de débit", "Chants", "Quincaillerie", "Panneaux"]);
    const cut = read[0]!.data;
    expect(cut[0]![0]).toBe("Pièce");
    expect(cut).toHaveLength(quote.parts.length + 1);
    expect(cut[1]![6]).toBe(quote.parts[0]!.length);
    const metres = read[1]!.data.slice(1).map((r) => r[4]);
    expect(metres).toEqual(quote.costLines.filter((l) => l.category === "edging").map((l) => l.quantity));
  });

  it("makes safe sheet and file names", () => {
    expect(sheetName("a/b:c*d?[e]".padEnd(40, "x"))).toHaveLength(31);
    expect(slug("Cuisine Müller / 2e étage")).toBe("cuisine-muller-2e-etage");
    expect(slug("///")).toBe("project");
  });
});
