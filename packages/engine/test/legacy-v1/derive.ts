// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import type { EngineMessage } from "../../src/messages.ts";
import type { ResolvedCabinet, ResolvedSection } from "./normalize.ts";
import { HARDWARE_ORDER, PART_ROLES, type HardwareLine, type PartEdges, type PartLine, type PartOperations, type PartRole, type RawPart } from "../../src/parts.ts";
import type { Board, CompanyProfile, Hardware } from "../../src/profile.ts";
import { connectorBores, machiningOf, shelfPinHeights } from "./drilling.ts";
import { round1 } from "../../src/units.ts";

/**
 * Operation counts, per piece. They follow the placed operations of machining.ts (a test checks that every piece's
 * operations give these counts): shelf pins front and rear rows on both sides of a section, the profile's plate holes
 * per hinge, the slide's mounting holes, one or two holes per handle, four fixing holes per drawer front with a box,
 * and per connector a bolt bore plus its dowels on the face part and a cam housing, an edge bore and the dowels' edge
 * bores on the end part.
 */
const PINS_PER_SHELF = 4;
const FRONT_FIXING_HOLES = 4;

export interface DerivedCabinet {
  parts: RawPart[];
  hardware: Array<{ cabinetId: string; hardwareId: string; quantity: number; source: string }>;
}

const noEdges = (): PartEdges => ({ length1: null, length2: null, width1: null, width2: null });
const ops = (o: Partial<PartOperations> = {}): PartOperations => ({ holes: 0, hingeCups: 0, grooves: 0, ...o });

function boardOf(profile: CompanyProfile, id: string): Board {
  const b = profile.boards.find((x) => x.id === id);
  if (!b) throw new Error(`board ${id} missing after validation`);
  return b;
}

/** Number of hinges for a door leaf: first table row whose max height covers the leaf, else the last row. */
export function hingeCount(profile: CompanyProfile, leafHeight: number): number {
  const table = profile.construction.hingeTable;
  const row = table.find((r) => leafHeight <= r.maxDoorHeight) ?? table[table.length - 1];
  return row?.count ?? 0;
}

/** Longest slide that fits in `available` mm, or undefined. */
export function selectSlide(profile: CompanyProfile, available: number): Hardware | undefined {
  return profile.hardware
    .filter((h) => h.kind === "slide" && h.slideLength !== undefined && h.slideLength <= available)
    .sort((a, b) => (b.slideLength ?? 0) - (a.slideLength ?? 0) || a.id.localeCompare(b.id))[0];
}

/** Turn one resolved cabinet into raw parts and hardware, applying the workshop's construction standards. */
export function deriveCabinet(cab: ResolvedCabinet, profile: CompanyProfile, messages: EngineMessage[]): DerivedCabinet {
  const c = profile.construction;
  const t = cab.thickness;
  const carcass = boardOf(profile, cab.carcassBoardId);
  const front = boardOf(profile, cab.frontBoardId);
  const back = boardOf(profile, c.backBoardId);
  const boxBoard = boardOf(profile, c.drawerBoxBoardId);
  const bottomBoard = boardOf(profile, c.drawerBottomBoardId);
  const ce = c.carcassEdgeId;
  const fe = c.frontEdgeId;
  const cpj = c.connectorsPerJoint;
  const mach = machiningOf(profile);
  const per = connectorBores(mach);
  const handle = c.handleId ? profile.hardware.find((h) => h.id === c.handleId) : undefined;
  const handleHoles = handle ? (handle.holeSpacing ? 2 : 1) : 0;
  const parts: RawPart[] = [];
  const hardware: DerivedCabinet["hardware"] = [];
  const hw = (hardwareId: string | undefined, quantity: number, source: string) => {
    if (hardwareId && quantity > 0) hardware.push({ cabinetId: cab.id, hardwareId, quantity, source });
  };
  const part = (role: PartRole, board: Board, length: number, width: number, edges: PartEdges, operations: PartOperations, source: string) => {
    parts.push({
      cabinetId: cab.id, role, boardId: board.id,
      length: round1(length), width: round1(width), thickness: board.thickness,
      grain: board.grain ? "length" : "none", edges, operations, source,
    });
  };

  // Depths by back type.
  const backType = c.back.type;
  const sideDepth = backType === "overlay" ? cab.depth - back.thickness : cab.depth;
  const innerDepth = backType === "inset" ? cab.depth - c.back.insetFromRear - back.thickness : sideDepth;
  const carcassGrooves = backType === "inset" ? 1 : 0;

  // Holes accumulated on verticals: index 0 = left side, n = right side, 1..n-1 = uprights.
  const n = cab.columns.length;
  const vHoles = new Array<number>(n + 1).fill(0);
  let joints = 0;
  // Top and bottom joined to each side (the side's face takes the bolts, the top's and bottom's ends the cams).
  vHoles[0]! += 2 * cpj * per.face;
  vHoles[n]! += 2 * cpj * per.face;
  joints += 4;
  // Uprights joined to top and bottom (the upright's ends carry the cams).
  for (let i = 1; i < n; i++) vHoles[i]! += 2 * cpj * per.end;
  joints += 2 * (n - 1);
  const topBottomHoles = 2 * cpj * per.end + (n - 1) * cpj * per.face;

  for (const col of cab.columns) {
    const left = col.index;
    const right = col.index + 1;
    col.sections.forEach((sec, si) => {
      // Fixed shelf above every section but the last.
      if (si < col.sections.length - 1) {
        part("fixed_shelf", carcass, col.width, innerDepth, { ...noEdges(), length1: ce }, ops({ holes: 2 * cpj * per.end }), `${sec.path}/top`);
        vHoles[left]! += cpj * per.face;
        vHoles[right]! += cpj * per.face;
        joints += 2;
      }
      // Adjustable shelves (not in drawer sections).
      if (sec.kind !== "drawers" && sec.shelves > 0) {
        for (let k = 0; k < sec.shelves; k++) {
          part("adjustable_shelf", carcass, col.width - c.adjustableShelf.widthClearance, innerDepth - c.adjustableShelf.frontSetback,
            { ...noEdges(), length1: ce }, ops(), `${sec.path}/shelf${k}`);
        }
        hw(c.shelfPinId, PINS_PER_SHELF * sec.shelves, sec.path);
        // Front and rear rows.
        const pins = 2 * shelfPinHeights(sec, t, profile).length;
        vHoles[left]! += pins;
        vHoles[right]! += pins;
      }
      // Updated with the current engine: overlay fronts cover all of an outer board, half of an inner one, less half the gap.
      const reach = (outer: boolean) => (outer ? t - c.doorGap / 2 : (t - c.doorGap) / 2);
      const over = { w: reach(left === 0) + reach(right === n), h: reach(si === 0) + reach(si === col.sections.length - 1) };
      if (sec.kind === "door") deriveDoor(sec, col.width, left, right, over);
      if (sec.kind === "drawers") deriveDrawers(sec, col.width, left, right, over);
    });
  }

  function deriveDoor(sec: ResolvedSection, openingWidth: number, left: number, right: number, over: { w: number; h: number }) {
    const single = openingWidth + over.w;
    const height = sec.height + over.h;
    const leaves = sec.door === "double" ? 2 : 1;
    const leafWidth = leaves === 2 ? (single - c.doorGap) / 2 : single;
    const hinges = hingeCount(profile, round1(height));
    const allEdges: PartEdges = { length1: fe, length2: fe, width1: fe, width2: fe };
    for (let k = 0; k < leaves; k++) {
      const hingedOnLeft = sec.door === "left" || (sec.door === "double" && k === 0);
      part("door", front, height, leafWidth, allEdges, ops({ hingeCups: hinges, holes: handleHoles }), `${sec.path}/door${leaves === 2 ? (k === 0 ? "L" : "R") : ""}`);
      vHoles[hingedOnLeft ? left : right]! += mach.hinges.plateHoles * hinges;
      hw(c.hingeId, hinges, sec.path);
      hw(c.handleId, 1, sec.path);
    }
  }

  function deriveDrawers(sec: ResolvedSection, openingWidth: number, left: number, right: number, over: { w: number; h: number }) {
    const count = sec.drawers ?? 1;
    const frontHeight = (sec.height + over.h - (count - 1) * c.doorGap) / count;
    const frontWidth = openingWidth + over.w;
    const available = round1(innerDepth - c.drawer.rearClearance);
    const slide = selectSlide(profile, available);
    if (!slide) {
      const shortest = profile.hardware.filter((h) => h.kind === "slide").map((h) => h.slideLength ?? 0).sort((a, b) => a - b)[0];
      messages.push({ code: "no_slide_fits", level: "blocking", cabinetId: cab.id, path: sec.path, params: { available, shortest: shortest ?? 0 } });
    }
    const boxWidth = openingWidth - c.drawer.boxWidthDeduction;
    const boxHeight = frontHeight - c.drawer.boxHeightDeduction;
    const bt = boxBoard.thickness;
    const gd = c.back.grooveDepth;
    for (let k = 0; k < count; k++) {
      const path = `${sec.path}/drawer${k}`;
      part("drawer_front", front, frontWidth, frontHeight, { length1: fe, length2: fe, width1: fe, width2: fe },
        ops({ holes: handleHoles + (slide ? FRONT_FIXING_HOLES : 0) }), path);
      hw(c.handleId, 1, path);
      if (!slide) continue;
      const len = slide.slideLength as number;
      for (let s = 0; s < 2; s++) part("drawer_side", boxBoard, len, boxHeight, { ...noEdges(), length1: ce }, ops({ grooves: 1, holes: 2 * cpj * per.face }), path);
      for (let s = 0; s < 2; s++) part("drawer_box_end", boxBoard, boxWidth - 2 * bt, boxHeight, { ...noEdges(), length1: ce }, ops({ grooves: 1, holes: 2 * cpj * per.end }), path);
      part("drawer_bottom", bottomBoard, boxWidth - 2 * bt + 2 * gd, len - 2 * bt + 2 * gd, noEdges(), ops(), path);
      hw(slide.id, 1, path);
      hw(c.connectorId, 4 * cpj, path);
      const railHoles = slide.mountHoles?.length ?? 0;
      vHoles[left]! += railHoles;
      vHoles[right]! += railHoles;
    }
  }

  // Carcass, emitted after the sections so that hole counts are complete.
  const sideEdges: PartEdges = { ...noEdges(), length1: ce };
  part("side", carcass, cab.carcassHeight, sideDepth, sideEdges, ops({ holes: vHoles[0]!, grooves: carcassGrooves }), `${cab.id}/sideL`);
  part("side", carcass, cab.carcassHeight, sideDepth, sideEdges, ops({ holes: vHoles[n]!, grooves: carcassGrooves }), `${cab.id}/sideR`);
  part("top", carcass, cab.width - 2 * t, sideDepth, sideEdges, ops({ holes: topBottomHoles, grooves: carcassGrooves }), `${cab.id}/top`);
  part("bottom", carcass, cab.width - 2 * t, sideDepth, sideEdges, ops({ holes: topBottomHoles, grooves: carcassGrooves }), `${cab.id}/bottom`);
  for (let i = 1; i < n; i++) {
    part("upright", carcass, cab.carcassHeight - 2 * t, innerDepth, sideEdges, ops({ holes: vHoles[i]! }), `${cab.id}/upright${i}`);
  }
  hw(c.connectorId, joints * cpj, cab.id);

  if (backType === "inset") {
    const gd = c.back.grooveDepth;
    part("back", back, cab.width - 2 * t + 2 * gd, cab.carcassHeight - 2 * t + 2 * gd, noEdges(), ops(), `${cab.id}/back`);
  } else if (backType === "overlay") {
    part("back", back, cab.width, cab.carcassHeight, noEdges(), ops(), `${cab.id}/back`);
  }

  if (c.base.type === "plinth" && cab.baseHeight > 0) {
    // Plinth boards are fixed with brackets on assembly: no machining.
    part("plinth", carcass, cab.width, cab.baseHeight, { ...noEdges(), length1: ce }, ops(), `${cab.id}/plinthFront`);
    part("plinth", carcass, cab.width, cab.baseHeight, noEdges(), ops(), `${cab.id}/plinthRear`);
  } else if (c.base.type === "feet") {
    hw(c.footId, 4 + 2 * (n - 1), cab.id);
  }

  return { parts, hardware };
}

const roleRank = new Map<PartRole, number>(PART_ROLES.map((r, i) => [r, i]));

function partKey(p: RawPart): string {
  const e = p.edges;
  const o = p.operations;
  return [p.cabinetId, p.role, p.boardId, p.length, p.width, p.thickness, p.grain, e.length1, e.length2, e.width1, e.width2, o.holes, o.hingeCups, o.grooves].join("|");
}

/**
 * Merge identical raw parts into lines. Order: cabinet (design order), role, then size (largest first),
 * so ids are stable whatever the traversal order.
 */
export function mergeParts(raw: RawPart[], cabinetOrder: string[]): PartLine[] {
  const cabRank = new Map(cabinetOrder.map((id, i) => [id, i]));
  const groups = new Map<string, PartLine>();
  for (const p of raw) {
    const key = partKey(p);
    const g = groups.get(key);
    if (g) {
      g.quantity += 1;
      g.sources.push(p.source);
    } else {
      const { source, ...rest } = p;
      groups.set(key, { ...rest, id: "", quantity: 1, sources: [source] });
    }
  }
  const lines = [...groups.entries()].sort(([ka, a], [kb, b]) =>
    (cabRank.get(a.cabinetId) ?? 0) - (cabRank.get(b.cabinetId) ?? 0) ||
    (roleRank.get(a.role) ?? 0) - (roleRank.get(b.role) ?? 0) ||
    b.length - a.length || b.width - a.width || (ka < kb ? -1 : ka > kb ? 1 : 0));
  const pad = Math.max(2, String(lines.length).length);
  return lines.map(([, l], i) => ({ ...l, id: `P${String(i + 1).padStart(pad, "0")}`, sources: [...l.sources].sort() }));
}

const hwRank = new Map<string, number>(HARDWARE_ORDER.map((k, i) => [k, i]));

/** Merge hardware per cabinet and hardware id, ordered by cabinet, kind, then id. */
export function mergeHardware(raw: DerivedCabinet["hardware"], profile: CompanyProfile, cabinetOrder: string[]): HardwareLine[] {
  const cabRank = new Map(cabinetOrder.map((id, i) => [id, i]));
  const kinds = new Map(profile.hardware.map((h) => [h.id, h.kind]));
  const groups = new Map<string, HardwareLine>();
  for (const h of raw) {
    const key = `${h.cabinetId}|${h.hardwareId}`;
    const g = groups.get(key);
    if (g) {
      g.quantity += h.quantity;
      if (!g.sources.includes(h.source)) g.sources.push(h.source);
    } else {
      groups.set(key, { cabinetId: h.cabinetId, hardwareId: h.hardwareId, kind: kinds.get(h.hardwareId) ?? "other", quantity: h.quantity, sources: [h.source] });
    }
  }
  return [...groups.values()]
    .map((l) => ({ ...l, sources: [...l.sources].sort() }))
    .sort((a, b) =>
      (cabRank.get(a.cabinetId) ?? 0) - (cabRank.get(b.cabinetId) ?? 0) ||
      (hwRank.get(a.kind) ?? 0) - (hwRank.get(b.kind) ?? 0) ||
      a.hardwareId.localeCompare(b.hardwareId));
}
