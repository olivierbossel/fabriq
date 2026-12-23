import { boardUse, edgeUse, hardwareOf, trimIdOfSource, type Build, type CompanyProfile } from "@timbr/engine";
import type { Messages } from "../i18n";
import { materialName, type DecorName } from "./textures/decor";

/**
 * The cut list of a build as tables for the workshop: parts, edge banding totals, hardware and the board summary.
 * Built from the engine's build (parts, hardware, messages and, when computed, the cutting plan) and named from the
 * profile the parts were derived with. Then written as CSV (first table) or as an Excel workbook (all four).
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

/** What the cut list reads from a build. */
export type CutListBuild = Pick<Build, "cabinets" | "parts" | "hardware" | "messages" | "nesting">;

/** What the cut list reads from the profile: names, thicknesses and sheet sizes. */
export type CutListProfile = Pick<CompanyProfile, "boards" | "edgeBands" | "hardware">;

/**
 * The four tables, with headers and words in the language of `t`. A board cut in another texture is named with it, on
 * its own lines (`decor` names the texture).
 */
export function cutListSheets(build: CutListBuild, t: Messages, profile: CutListProfile, decor: DecorName = (id) => id): Sheet[] {
  const c = t.exports.col;
  const boardName = (m: { boardId: string; decor?: string }) => materialName(profile.boards.find((b) => b.id === m.boardId)?.name ?? "", m.decor, decor);
  const band = (id: string) => profile.edgeBands.find((e) => e.id === id);
  const hardwareName = (id: string) => hardwareOf(profile, id)?.name ?? "";
  const cabinet = (id: string) => {
    const cab = build.cabinets.find((x) => x.id === id);
    return cab?.name ? `${id} · ${cab.name}` : id;
  };
  const notes = (partId: string) =>
    [...new Set(build.messages.filter((m) => m.partId === partId).map((m) => t.flag[m.code]))].join("; ");

  const cutList: Sheet = {
    name: t.exports.sheet.cutList,
    columns: [
      text(c.part, 6), text(c.role, 18), text(c.cabinet, 18), text(c.board, 12), text(c.boardName, 22), num(c.thickness, "length"),
      num(c.length, "length"), num(c.width, "length"), num(c.qty, "int", 6), text(c.grain, 12),
      text(c.l1, 13), text(c.l2, 13), text(c.w1, 13), text(c.w2, 13),
      num(c.holes, "int", 8), num(c.hingeCups, "int", 8), num(c.grooves, "int", 8), text(c.cuts, 30), text(c.shape, 30), text(c.notes, 24),
    ],
    rows: build.parts.map((p) => [
      // A piece of the unit (plinth front, filler, fascia) belongs to no cabinet.
      p.id, t.role[p.role], p.sources.every((x) => trimIdOfSource(x) !== null) ? t.project.wholeUnit : cabinet(p.cabinetId), p.boardId, boardName(p), p.thickness,
      p.length, p.width, p.quantity, p.grain === "length" ? t.exports.grainAlong : "",
      p.edges.length1 ?? "", p.edges.length2 ?? "", p.edges.width1 ?? "", p.edges.width2 ?? "",
      p.operations.holes, p.operations.hingeCups, p.operations.grooves, (p.cuts ?? []).map(t.exports.cut).join("; "), t.exports.shape(p), notes(p.id),
    ]),
  };

  const edging: Sheet = {
    name: t.exports.sheet.edging,
    columns: [text(c.band, 14), text(c.name, 24), num(c.thickness, "length"), num(c.edges, "int", 8), num(c.metres, "decimal")],
    rows: edgeUse(build.parts, profile).map((e) => [e.bandId, band(e.bandId)?.name ?? "", band(e.bandId)?.thickness ?? null, e.edges, e.metres]),
  };

  const hardware: Sheet = {
    name: t.exports.sheet.hardware,
    columns: [text(c.cabinet, 18), text(c.code, 14), text(c.name, 30), text(t.hw.item.brand, 12), text(t.hw.item.series, 18), text(c.kind, 14), num(c.qty, "int", 6)],
    rows: build.hardware.map((h) => {
      const item = hardwareOf(profile, h.hardwareId);
      const kind = h.role ? t.hw.roles[h.role as keyof typeof t.hw.roles] : undefined;
      return [cabinet(h.cabinetId), h.hardwareId, hardwareName(h.hardwareId), item?.brand ?? "", item?.series ?? "", kind ?? t.profileEditor.hardwareKind[h.kind] ?? h.kind, h.quantity];
    }),
  };

  const boards: Sheet = {
    name: t.exports.sheet.boards,
    columns: [text(c.board, 12), text(c.name, 24), num(c.thickness, "length"), num(c.parts, "int", 8), num(c.netArea, "decimal"), num(c.sheets, "int", 8)],
    rows: boardUse(build, profile).map((u) => [
      u.boardId, boardName(u), build.parts.find((p) => p.boardId === u.boardId)?.thickness ?? profile.boards.find((b) => b.id === u.boardId)?.thickness ?? null,
      u.pieces, u.netM2, u.sheets,
    ]),
  };

  return [cutList, edging, hardware, boards];
}

const text = (head: string, width: number): Column => ({ head, kind: "text", width });
const num = (head: string, kind: Exclude<ColumnKind, "text">, width = 10): Column => ({ head, kind, width });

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
