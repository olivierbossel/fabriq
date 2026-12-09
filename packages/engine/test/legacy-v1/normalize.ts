// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import { DesignSchema, SUPPORTED_SCHEMA_VERSION, type Cabinet, type Design, type Section } from "./design.ts";
import { EngineInputError, issuesFromZod, type InputIssue } from "../../src/errors.ts";
import type { EngineMessage } from "../../src/messages.ts";
import { CompanyProfileSchema, type Board, type CompanyProfile, type CompanyProfileInput } from "../../src/profile.ts";
import { round1 } from "../../src/units.ts";

export interface ResolvedSection {
  index: number;
  path: string;
  kind: Section["kind"];
  /** Clear height between boards. */
  height: number;
  /** Height of the opening's bottom above the floor. */
  z: number;
  shelves: number;
  door?: Section["door"];
  drawers?: number;
}

export interface ResolvedColumn {
  index: number;
  /** Clear width between boards. */
  width: number;
  /** Distance from the cabinet's left outer face to the opening. */
  x: number;
  sections: ResolvedSection[];
}

export interface ResolvedCabinet {
  id: string;
  name?: string;
  width: number;
  height: number;
  depth: number;
  baseHeight: number;
  carcassHeight: number;
  /** Carcass board thickness. */
  thickness: number;
  carcassBoardId: string;
  frontBoardId: string;
  columns: ResolvedColumn[];
}

/** Reference and uniqueness problems of a schema-valid profile, with codes the interface translates. */
export function profileReferenceIssues(p: CompanyProfile): InputIssue[] {
  const issues: InputIssue[] = [];
  const lists = [
    ["machines", p.machines],
    ["boards", p.boards],
    ["edgeBands", p.edgeBands],
    ["hardware", p.hardware],
  ] as const;
  for (const [key, list] of lists) {
    const seen = new Set<string>();
    list.forEach((item, i) => {
      if (seen.has(item.id)) issues.push({ path: `${key}.${i}.id`, message: `duplicate code ${item.id}`, code: "duplicate_id", params: { id: item.id } });
      seen.add(item.id);
    });
  }
  const boards = new Set(p.boards.map((b) => b.id));
  const edges = new Set(p.edgeBands.map((e) => e.id));
  const hw = new Map(p.hardware.map((h) => [h.id, h]));
  const c = p.construction;
  for (const key of ["carcassBoardId", "frontBoardId", "backBoardId", "drawerBoxBoardId", "drawerBottomBoardId"] as const) {
    if (!boards.has(c[key])) issues.push({ path: `construction.${key}`, message: `unknown board ${c[key]}`, code: "unknown_board", params: { boardId: c[key] } });
  }
  for (const key of ["carcassEdgeId", "frontEdgeId"] as const) {
    if (!edges.has(c[key])) issues.push({ path: `construction.${key}`, message: `unknown edge band ${c[key]}`, code: "unknown_edge_band", params: { edgeId: c[key] } });
  }
  const needHw: Array<[keyof typeof c, string | undefined, string]> = [
    ["hingeId", c.hingeId, "hinge"],
    ["shelfPinId", c.shelfPinId, "shelf_pin"],
    ["connectorId", c.connectorId, "connector"],
    ["footId", c.footId, "foot"],
    ["handleId", c.handleId, "handle"],
  ];
  for (const [key, id, kind] of needHw) {
    if (id === undefined) continue;
    const item = hw.get(id);
    if (!item) issues.push({ path: `construction.${String(key)}`, message: `unknown hardware ${id}`, code: "unknown_hardware", params: { hardwareId: id } });
    else if (item.kind !== kind) {
      issues.push({ path: `construction.${String(key)}`, message: `hardware ${id} is a ${item.kind}, expected ${kind}`, code: "wrong_hardware_kind", params: { hardwareId: id, kind: item.kind, expected: kind } });
    }
  }
  if (c.base.type === "feet" && !c.footId) issues.push({ path: "construction.footId", message: "required when the base type is feet", code: "foot_required" });
  if (c.hingeTable.length === 0) issues.push({ path: "construction.hingeTable", message: "needs at least one row", code: "hinge_table_empty" });
  const markets = new Set<string>();
  p.pricing.markets.forEach((m, i) => {
    if (markets.has(m.code)) issues.push({ path: `pricing.markets.${i}.code`, message: `duplicate market ${m.code}`, code: "duplicate_market", params: { code: m.code } });
    markets.add(m.code);
  });
  return issues;
}

/** Validate and parse a profile, then check that every reference it makes exists and every code is unique. */
export function parseProfile(input: CompanyProfileInput): CompanyProfile {
  const parsed = CompanyProfileSchema.safeParse(input);
  if (!parsed.success) throw new EngineInputError("invalid company profile", issuesFromZod(parsed.error));
  const p = parsed.data;
  const issues = profileReferenceIssues(p);
  if (issues.length) throw new EngineInputError("invalid company profile references", issues);
  const c = p.construction;
  return { ...p, construction: { ...c, hingeTable: [...c.hingeTable].sort((a, b) => a.maxDoorHeight - b.maxDoorHeight) } };
}

/** Validate a design. Unsupported schema versions are rejected explicitly. */
export function parseDesign(input: unknown): Design {
  const version = (input as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (version !== SUPPORTED_SCHEMA_VERSION) {
    throw new EngineInputError(`unsupported schema version ${String(version)} (supported: ${SUPPORTED_SCHEMA_VERSION})`, [
      { path: "schemaVersion", message: "unsupported schema version", code: "unsupported_version", params: { version: String(version), supported: SUPPORTED_SCHEMA_VERSION } },
    ]);
  }
  const parsed = DesignSchema.safeParse(input);
  if (!parsed.success) throw new EngineInputError("invalid design", issuesFromZod(parsed.error));
  const ids = new Set<string>();
  const issues: InputIssue[] = [];
  parsed.data.cabinets.forEach((c, i) => {
    if (ids.has(c.id)) issues.push({ path: `cabinets.${i}.id`, message: `duplicate cabinet id ${c.id}`, code: "duplicate_id", params: { id: c.id } });
    ids.add(c.id);
  });
  if (issues.length) throw new EngineInputError("invalid design", issues);
  return parsed.data;
}

/**
 * Share `available` between elements; given sizes are kept, omitted ones split the rest equally.
 * Rounded to 0.1 mm with the remainder on the last omitted element, so totals match exactly.
 */
function share(given: Array<number | undefined>, available: number): { sizes: number[]; overflow: boolean; adjusted?: { index: number; from: number; to: number } } {
  const fixed = given.reduce<number>((s, v) => s + (v ?? 0), 0);
  const omitted = given.map((v, i) => (v === undefined ? i : -1)).filter((i) => i >= 0);
  const rest = round1(available - fixed);
  if (omitted.length === 0) {
    const sizes = given.map((v) => v as number);
    if (rest < 0) return { sizes, overflow: true };
    if (rest > 0) {
      const last = sizes.length - 1;
      const from = sizes[last] as number;
      sizes[last] = round1(from + rest);
      return { sizes, overflow: false, adjusted: { index: last, from, to: sizes[last] as number } };
    }
    return { sizes, overflow: false };
  }
  const each = round1(rest / omitted.length);
  const sizes = given.map((v) => v ?? each);
  const lastOmitted = omitted[omitted.length - 1] as number;
  sizes[lastOmitted] = round1(rest - each * (omitted.length - 1));
  return { sizes, overflow: rest <= 0 || each <= 0 };
}

/** `index` is the cabinet's position in the design, used in the path of input issues. */
export function resolveCabinet(cab: Cabinet, profile: CompanyProfile, messages: EngineMessage[], index = 0): ResolvedCabinet {
  const c = profile.construction;
  const carcassBoardId = cab.carcassBoardId ?? c.carcassBoardId;
  const frontBoardId = cab.frontBoardId ?? c.frontBoardId;
  const board = profile.boards.find((b) => b.id === carcassBoardId) as Board | undefined;
  const unknown = (key: "carcassBoardId" | "frontBoardId", boardId: string) =>
    new EngineInputError("invalid design", [{ path: `cabinets.${index}.${key}`, message: `unknown board ${boardId}`, code: "unknown_board", params: { boardId } }]);
  if (!board) throw unknown("carcassBoardId", carcassBoardId);
  if (!profile.boards.some((b) => b.id === frontBoardId)) throw unknown("frontBoardId", frontBoardId);
  const t = board.thickness;
  const baseHeight = c.base.type === "none" ? 0 : c.base.height;
  const carcassHeight = round1(cab.height - baseHeight);

  const innerWidth = cab.width - 2 * t - (cab.columns.length - 1) * t;
  const cols = share(cab.columns.map((col) => col.width), innerWidth);
  if (cols.overflow) {
    messages.push({ code: "dimensions_overflow", level: "blocking", cabinetId: cab.id, path: `${cab.id}`, params: { axis: "width", available: round1(innerWidth) } });
  }
  if (cols.adjusted) {
    messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: cab.id, path: `${cab.id}/col${cols.adjusted.index}`, params: { axis: "width", from: cols.adjusted.from, to: cols.adjusted.to } });
  }

  let x = t;
  const columns: ResolvedColumn[] = cab.columns.map((col, ci) => {
    const width = cols.sizes[ci] as number;
    const innerHeight = carcassHeight - 2 * t - (col.sections.length - 1) * t;
    const hs = share(col.sections.map((s) => s.height), innerHeight);
    if (hs.overflow) {
      messages.push({ code: "dimensions_overflow", level: "blocking", cabinetId: cab.id, path: `${cab.id}/col${ci}`, params: { axis: "height", available: round1(innerHeight) } });
    }
    if (hs.adjusted) {
      messages.push({ code: "dimensions_adjusted", level: "info", cabinetId: cab.id, path: `${cab.id}/col${ci}/sec${hs.adjusted.index}`, params: { axis: "height", from: hs.adjusted.from, to: hs.adjusted.to } });
    }
    let z = baseHeight + t;
    const sections = col.sections.map((s, si): ResolvedSection => {
      const height = hs.sizes[si] as number;
      const r: ResolvedSection = { index: si, path: `${cab.id}/col${ci}/sec${si}`, kind: s.kind, height, z: round1(z), shelves: s.shelves };
      if (s.door) r.door = s.door;
      if (s.drawers) r.drawers = s.drawers;
      z += height + t;
      return r;
    });
    const resolved: ResolvedColumn = { index: ci, width, x: round1(x), sections };
    x += width + t;
    return resolved;
  });

  const r: ResolvedCabinet = { id: cab.id, width: cab.width, height: cab.height, depth: cab.depth, baseHeight, carcassHeight, thickness: t, carcassBoardId, frontBoardId, columns };
  if (cab.name !== undefined) r.name = cab.name;
  return r;
}
