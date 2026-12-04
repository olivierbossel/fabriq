import type { CompanyProfile, CostLine, Quote } from "@timbr/engine";
import type { Messages } from "../i18n";

/**
 * The cut list of a quote as tables for the workshop: parts, edge banding totals, hardware and the board summary.
 * Built from the quote alone (a live engine result or a stored snapshot, never recomputed); names come from the quote's
 * own cost lines first, then from the profiles given (the version the quote was priced with, then the one in use).
 * Then written as CSV (first table) or as an Excel workbook (all four).
 */

export type Cell = string | number | null;
export type ColumnKind = "text" | "length" | "int" | "decimal";

export interface Column {
  head: string;
  kind: ColumnKind;
  /** Column width in characters (Excel). */
  width: number;
}

export interface Sheet {
  name: string;
  columns: Column[];
  rows: Cell[][];
}

/** What the cut list reads from a quote: every field is part of the stored snapshot. */
export type CutListQuote = Pick<Quote, "cabinets" | "parts" | "hardware" | "messages" | "costLines">;

type Profiles = ReadonlyArray<Pick<CompanyProfile, "boards" | "edgeBands" | "hardware"> | null | undefined>;

/** Names and figures by code: the quote's cost lines, then each profile in turn, then nothing. */
function lookup(quote: CutListQuote, profiles: Profiles) {
  const label = (category: CostLine["category"], key: string) => quote.costLines.find((l) => l.category === category && l.key === key)?.label;
  const first = <T,>(f: (p: NonNullable<Profiles[number]>) => T | undefined): T | undefined => {
    for (const p of profiles) {
      const v = p ? f(p) : undefined;
      if (v !== undefined) return v;
    }
    return undefined;
  };
  return {
    boardName: (id: string) => label("material", id) ?? first((p) => p.boards.find((b) => b.id === id)?.name) ?? "",
    bandName: (id: string) => label("edging", id) ?? first((p) => p.edgeBands.find((e) => e.id === id)?.name) ?? "",
    bandThickness: (id: string) => first((p) => p.edgeBands.find((e) => e.id === id)?.thickness) ?? null,
    boardThickness: (id: string) => first((p) => p.boards.find((b) => b.id === id)?.thickness) ?? null,
    hardwareName: (id: string) => label("hardware", id) ?? first((p) => p.hardware.find((h) => h.id === id)?.name) ?? "",
  };
}

const text = (head: string, width: number): Column => ({ head, kind: "text", width });
const num = (head: string, kind: Exclude<ColumnKind, "text">, width = 10): Column => ({ head, kind, width });

/** The four tables, with headers and words in the language of `t`. */
export function cutListSheets(quote: CutListQuote, t: Messages, profiles: Profiles = []): Sheet[] {
  const c = t.exports.col;
  const names = lookup(quote, profiles);
  const cabinet = (id: string) => {
    const cab = quote.cabinets.find((x) => x.id === id);
    return cab?.name ? `${id} · ${cab.name}` : id;
  };
  const notes = (partId: string) =>
    [...new Set(quote.messages.filter((m) => m.partId === partId).map((m) => t.flag[m.code]))].join("; ");

  const cutList: Sheet = {
    name: t.exports.sheet.cutList,
    columns: [
      text(c.part, 6), text(c.role, 18), text(c.cabinet, 18), text(c.board, 12), text(c.boardName, 22), num(c.thickness, "length"),
      num(c.length, "length"), num(c.width, "length"), num(c.qty, "int", 6), text(c.grain, 12),
      text(c.l1, 13), text(c.l2, 13), text(c.w1, 13), text(c.w2, 13),
      num(c.holes, "int", 8), num(c.hingeCups, "int", 8), num(c.grooves, "int", 8), text(c.notes, 24),
    ],
    rows: quote.parts.map((p) => [
      p.id, t.role[p.role], cabinet(p.cabinetId), p.boardId, names.boardName(p.boardId), p.thickness,
      p.length, p.width, p.quantity, p.grain === "length" ? t.exports.grainAlong : "",
      p.edges.length1 ?? "", p.edges.length2 ?? "", p.edges.width1 ?? "", p.edges.width2 ?? "",
      p.operations.holes, p.operations.hingeCups, p.operations.grooves, notes(p.id),
    ]),
  };

  const edging: Sheet = {
    name: t.exports.sheet.edging,
    columns: [text(c.band, 14), text(c.name, 24), num(c.thickness, "length"), num(c.edges, "int", 8), num(c.metres, "decimal")],
    rows: quote.costLines.filter((l) => l.category === "edging").map((l) => [
      l.key, names.bandName(l.key), names.bandThickness(l.key), l.details?.edges ?? null, l.quantity,
    ]),
  };

  const hardware: Sheet = {
    name: t.exports.sheet.hardware,
    columns: [text(c.cabinet, 18), text(c.code, 14), text(c.name, 30), text(c.kind, 14), num(c.qty, "int", 6)],
    rows: quote.hardware.map((h) => [
      cabinet(h.cabinetId), h.hardwareId, names.hardwareName(h.hardwareId), t.profileEditor.hardwareKind[h.kind] ?? h.kind, h.quantity,
    ]),
  };

  const boards: Sheet = {
    name: t.exports.sheet.boards,
    columns: [text(c.board, 12), text(c.name, 24), num(c.thickness, "length"), num(c.parts, "int", 8), num(c.netArea, "decimal"), num(c.sheets, "int", 8)],
    rows: quote.costLines.filter((l) => l.category === "material").map((l) => [
      l.key, names.boardName(l.key), quote.parts.find((p) => p.boardId === l.key)?.thickness ?? names.boardThickness(l.key),
      quote.parts.filter((p) => p.boardId === l.key).reduce((s, p) => s + p.quantity, 0),
      l.details?.netM2 ?? null, l.details?.sheets ?? null,
    ]),
  };

  return [cutList, edging, hardware, boards];
}

/* CSV ------------------------------------------------------------------------------------------- */

export interface CsvFormat {
  separator: ";" | ",";
  decimal: "." | ",";
}

export const DEFAULT_CSV: CsvFormat = { separator: ";", decimal: "." };

const CSV_KEY = "timbr.export.csv";

/** The CSV format chosen in Settings, or the Swiss default. */
export function loadCsvFormat(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): CsvFormat {
  try {
    const v = JSON.parse(storage?.getItem(CSV_KEY) ?? "null") as Partial<CsvFormat> | null;
    return {
      separator: v?.separator === "," ? "," : ";",
      decimal: v?.decimal === "," ? "," : ".",
    };
  } catch {
    return DEFAULT_CSV;
  }
}

export function saveCsvFormat(format: CsvFormat, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(CSV_KEY, JSON.stringify(format));
  } catch {
    /* storage unavailable: the choice lasts for this session */
  }
}

/** A number as written in the file: no grouping, lengths with one decimal, the chosen decimal mark. */
export function csvNumber(v: number, kind: ColumnKind, decimal: CsvFormat["decimal"]): string {
  const s = kind === "length" ? v.toFixed(1) : kind === "int" ? String(Math.round(v)) : String(Math.round(v * 1000) / 1000);
  return decimal === "," ? s.replace(".", ",") : s;
}

/** RFC 4180: quoted when the field holds the separator, a quote, CR or LF; quotes doubled. */
function field(s: string, separator: string): string {
  return s.includes(separator) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One table as CSV text: byte order mark, header row, CRLF line ends. */
export function toCsv(sheet: Sheet, format: CsvFormat = DEFAULT_CSV): string {
  const line = (cells: Cell[]) =>
    cells.map((v, i) => field(v === null ? "" : typeof v === "number" ? csvNumber(v, sheet.columns[i]?.kind ?? "decimal", format.decimal) : v, format.separator))
      .join(format.separator);
  return `﻿${[sheet.columns.map((c) => c.head), ...sheet.rows].map((r) => line(r)).join("\r\n")}\r\n`;
}

/* Excel ----------------------------------------------------------------------------------------- */

/** Excel's forbidden sheet-name characters removed, 31 characters at most. */
export const sheetName = (s: string) => s.replace(/[[\]:*?/\\]/g, " ").slice(0, 31);

const FORMAT: Record<Exclude<ColumnKind, "text">, string> = { length: "0.0", int: "0", decimal: "0.000" };

/** The tables as an .xlsx workbook (numbers as numeric cells, bold header row frozen). */
export async function toXlsx(sheets: Sheet[]): Promise<Uint8Array> {
  const { default: writeXlsxFile } = await import("write-excel-file/universal");
  const blob = await writeXlsxFile(
    sheets.map((s) => ({
      sheet: sheetName(s.name),
      stickyRowsCount: 1,
      columns: s.columns.map((c) => ({ width: c.width })),
      data: [
        s.columns.map((c) => ({ value: c.head, fontWeight: "bold" as const })),
        ...s.rows.map((r) => r.map((v, i) => {
          const kind = s.columns[i]?.kind ?? "text";
          if (v === null || v === "") return null;
          return typeof v === "number" && kind !== "text" ? { value: v, format: FORMAT[kind] } : { value: String(v) };
        })),
      ],
    })),
  ).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}

/** A file-name part from a project name: letters and digits kept, the rest as single dashes. */
export function slug(name: string): string {
  return name.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase() || "project";
}
