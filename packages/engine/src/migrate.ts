import type { AnyDesignInput, Cabinet, Column, Compartment, Design, Element, Front } from "./design.ts";
import type { CabinetV1, ColumnV1, DesignV1Input, SectionV1 } from "./design-v1.ts";

/**
 * Version 1 → version 2. Pure and total on the v1 shape: it maps whatever fields are there, without validating them
 * (`parseDesign` validates v1 first, then the result as v2). Ids are chosen so that every design path of the v1 engine
 * stays the same: column `col<j>`, section `sec<k>`, shelf `shelf<k>`, so `c1/col0/sec1/shelf0` names the same piece.
 *
 * - A column with one section gets that section as its root compartment (a leaf); its given height becomes the root's
 *   size. A column with several sections gets a root split along the height whose children are the sections.
 * - Kind `door` becomes a front (`left` → `hinged_left`, `right` → `hinged_right`, `double`); kind `drawers` a drawers
 *   element (its shelves were ignored by v1 and are dropped); adjustable shelves become shelf elements.
 * - Cabinet board overrides become the cabinet's `carcass` and `front` materials.
 * - A column's own outside height and depth (lower or shallower than the cabinet) are kept as they are.
 * - A sloped top becomes the slope of a top board between the sides.
 * - Placement (x and height above the floor), fillers, fascia and the handles' direction and position carry over.
 */
export function migrateDesign(input: DesignV1Input): Design {
  const d = input as Partial<DesignV1Input>;
  return { schemaVersion: 2, cabinets: (d.cabinets ?? []).map((c) => migrateCabinet(c as CabinetV1)) };
}

const DOOR: Record<NonNullable<SectionV1["door"]>, Front["kind"]> = { left: "hinged_left", right: "hinged_right", double: "double" };

function migrateSection(s: Partial<SectionV1>, k: number): Compartment {
  const node: Compartment = { id: `sec${k}` };
  if (s.height !== undefined) node.size = s.height;
  const elements: Element[] = [];
  if (s.kind === "drawers") {
    const drawers: Element = { id: "drawers", type: "drawers" };
    if (s.drawers !== undefined) drawers.count = s.drawers;
    elements.push(drawers);
  } else {
    for (let i = 0; i < (s.shelves ?? 0); i++) elements.push({ id: `shelf${i}`, type: "shelf" });
    if (s.kind === "door" && s.door) node.front = { kind: DOOR[s.door] };
  }
  if (elements.length) node.elements = elements;
  if (s.handle !== undefined) node.handle = { kind: "model", ...s.handle };
  return node;
}

function migrateColumn(col: Partial<ColumnV1>, j: number): Column {
  const sections = col.sections ?? [];
  const root: Compartment = sections.length === 1
    ? migrateSection(sections[0]!, 0)
    : { id: "root", split: { along: "height", children: sections.map((s, k) => migrateSection(s, k)) } };
  const out: Column = { id: `col${j}`, root };
  if (col.width !== undefined) out.width = col.width;
  if (col.height !== undefined) out.height = col.height;
  if (col.depth !== undefined) out.depth = col.depth;
  return out;
}

function migrateCabinet(c: Partial<CabinetV1>): Cabinet {
  const out: Cabinet = { id: c.id as string, width: c.width as number, height: c.height as number, depth: c.depth as number, columns: (c.columns ?? []).map((col, j) => migrateColumn(col, j)) };
  if (c.name !== undefined) out.name = c.name;
  if (c.carcassBoardId !== undefined || c.frontBoardId !== undefined) {
    out.materials = {};
    if (c.carcassBoardId !== undefined) out.materials.carcass = { boardId: c.carcassBoardId };
    if (c.frontBoardId !== undefined) out.materials.front = { boardId: c.frontBoardId };
  }
  if (c.slope !== undefined) out.top = { kind: "board", slope: { ...c.slope } };
  if (c.placement !== undefined) {
    out.placement = { x: c.placement.x, y: 0 };
    if (c.placement.z !== undefined) out.placement.z = c.placement.z;
  }
  if (c.fillers !== undefined) out.fillers = { ...c.fillers };
  if (c.fascia !== undefined) out.fascia = { ...c.fascia };
  if (c.handle !== undefined) out.handle = { kind: "model", ...c.handle };
  // Keep the key order of v1 cabinets readable: id, name, sizes, materials, columns.
  const { columns, ...rest } = out;
  return { ...rest, columns };
}

/**
 * The version 2 path of a version 1 field path (`cabinets.0.columns.1.sections.0.drawers`), in the migrated design.
 * Used to carry over the paths drawing intake marks as guessed. Paths that have no v2 counterpart map to the nearest
 * containing value.
 */
export function migrateDesignPath(path: string, migrated: Pick<Design, "cabinets">): string {
  const parts = path.split(".");
  if (parts[0] !== "cabinets" || parts[1] === undefined) return path;
  const ci = Number(parts[1]);
  const cab = migrated.cabinets[ci];
  const head = `cabinets.${ci}`;
  const key = parts[2];
  if (key === undefined) return head;
  if (key === "carcassBoardId") return `${head}.materials.carcass.boardId`;
  if (key === "frontBoardId") return `${head}.materials.front.boardId`;
  if (key === "slope") return [`${head}.top.slope`, ...parts.slice(3)].join(".");
  if (key !== "columns") return [head, ...parts.slice(2)].join(".");
  if (parts[3] === undefined) return `${head}.columns`;
  const col = `${head}.columns.${parts[3]}`;
  if (parts[4] === undefined) return col;
  if (parts[4] !== "sections") return [col, ...parts.slice(4)].join(".");
  const root = `${col}.root`;
  if (parts[5] === undefined) return root;
  const node = cab?.columns[Number(parts[3])]?.root.split ? `${root}.split.children.${parts[5]}` : root;
  const field = parts[6];
  if (field === undefined || field === "kind") return node;
  if (field === "height") return `${node}.size`;
  if (field === "door") return `${node}.front.kind`;
  if (field === "drawers") return `${node}.elements.0.count`;
  if (field === "shelves") return `${node}.elements`;
  return node;
}

/**
 * The version 1 path of a version 2 path in `design` (the inverse of `migrateDesignPath`), for designs that version 1
 * can describe: drawing intake names pointed parts and kept values to a model that reads version 1. A path with no
 * version 1 field maps to the nearest containing section, column or cabinet.
 */
export function downgradeDesignPath(path: string, design: Pick<Design, "cabinets">): string {
  const parts = path.split(".");
  if (parts[0] !== "cabinets" || parts[1] === undefined) return path;
  const ci = Number(parts[1]);
  const head = `cabinets.${ci}`;
  const key = parts[2];
  if (key === undefined) return head;
  if (key === "materials") {
    if (parts[3] === "carcass" && parts[4] === "boardId") return `${head}.carcassBoardId`;
    if (parts[3] === "front" && parts[4] === "boardId") return `${head}.frontBoardId`;
    return head;
  }
  if (key === "top" && parts[3] === "slope") return [`${head}.slope`, ...parts.slice(4)].join(".");
  if (["placement", "fillers", "fascia", "handle"].includes(key)) return [head, ...parts.slice(2, 4)].join(".");
  if (key !== "columns") return ["width", "height", "depth", "name", "id"].includes(key) ? `${head}.${key}` : head;
  if (parts[3] === undefined) return `${head}.columns`;
  const j = Number(parts[3]);
  const col = `${head}.columns.${j}`;
  if (parts[4] === undefined) return col;
  if (parts[4] !== "root") return parts[4] === "width" || parts[4] === "height" || parts[4] === "depth" ? `${col}.${parts[4]}` : col;
  const root = design.cabinets[ci]?.columns[j]?.root;
  let section: string;
  let rest: string[];
  if (root?.split) {
    if (parts[5] !== "split" || parts[6] !== "children" || parts[7] === undefined) return `${col}.sections`;
    section = `${col}.sections.${parts[7]}`;
    rest = parts.slice(8);
  } else {
    section = `${col}.sections.0`;
    rest = parts.slice(5);
  }
  const field = rest[0];
  if (field === undefined) return section;
  if (field === "size") return `${section}.height`;
  if (field === "front") return `${section}.door`;
  if (field === "elements") {
    const node = root?.split ? root.split.children[Number(parts[7])] : root;
    const el = rest[1] === undefined ? undefined : node?.elements?.[Number(rest[1])];
    if (el?.type === "drawers" || (rest[1] === undefined && node?.elements?.some((e) => e.type === "drawers"))) return `${section}.drawers`;
    return `${section}.shelves`;
  }
  return section;
}

/** The version 1 path of a version 2 path that migration produced from a v1 field (cabinet board overrides). */
export function v1PathOf(path: string): string {
  return path
    .replace(/^(cabinets\.\d+)\.materials\.carcass\.boardId$/, "$1.carcassBoardId")
    .replace(/^(cabinets\.\d+)\.materials\.front\.boardId$/, "$1.frontBoardId");
}

const DOOR_V1: Partial<Record<Front["kind"], NonNullable<SectionV1["door"]>>> = { hinged_left: "left", hinged_right: "right", double: "double" };

/**
 * Version 2 → version 1, for designs that version 1 can describe (drawing intake shows past jobs to the model in the
 * version 1 shape it answers in). Null when the design uses anything version 1 does not have: nested or width splits,
 * spanning or other fronts, other elements, construction options, or materials other than cabinet carcass and front.
 * Finishes and handle models do not change the structure and are left out.
 */
export function downgradeDesign(input: AnyDesignInput): DesignV1Input | null {
  if (input.schemaVersion === 1) return input;
  if (input.defaults?.materials && Object.keys(input.defaults.materials).length) return null;
  const cabinets: CabinetV1[] = [];
  for (const c of input.cabinets) {
    // A top is version 1's only as a level or sloped board between the sides.
    const top = c.top;
    if (top && (top.kind !== "board" || top.overhang !== undefined || Object.keys(top).some((k) => k !== "kind" && k !== "slope"))) return null;
    if (c.back || c.doubleSided) return null;
    // A base is version 1's only as the default, or none under a raised cabinet (its default too).
    if (c.base && !(c.base.kind === "none" && Object.keys(c.base).length === 1 && c.placement?.z)) return null;
    const p = c.placement;
    if (p && ((p.rotation ?? 0) !== 0 || p.y !== 0 || p.against === "free")) return null;
    const h = c.handle ? handleV1(c.handle) : undefined;
    if (h === null) return null;
    const m = c.materials ?? {};
    if (Object.keys(m).some((k) => k !== "carcass" && k !== "front")) return null;
    const columns: ColumnV1[] = [];
    for (const col of c.columns) {
      if (col.materials && Object.keys(col.materials).length) return null;
      const root = col.root;
      let leaves: Compartment[];
      if (!root.split) leaves = [root];
      else if (root.split.along === "height" && !root.front && !root.split.divider && !root.materials) leaves = root.split.children;
      else return null;
      const sections: SectionV1[] = [];
      for (const n of leaves) {
        const s = sectionV1(n);
        if (!s) return null;
        // A single section keeps the root's size as its height.
        sections.push(s);
      }
      const out: ColumnV1 = { sections };
      if (col.width !== undefined) out.width = col.width;
      if (col.height !== undefined) out.height = col.height;
      if (col.depth !== undefined) out.depth = col.depth;
      columns.push(out);
    }
    const out: CabinetV1 = { id: c.id, width: c.width, height: c.height, depth: c.depth, columns };
    if (c.name !== undefined) out.name = c.name;
    if (top?.slope) out.slope = { ...top.slope };
    if (m.carcass) out.carcassBoardId = m.carcass.boardId;
    if (m.front) out.frontBoardId = m.front.boardId;
    if (p) out.placement = p.z ? { x: p.x, z: p.z } : { x: p.x };
    if (c.fillers) out.fillers = { ...c.fillers };
    if (c.fascia) out.fascia = { ...c.fascia };
    if (h) out.handle = h;
    cabinets.push(out);
  }
  return { schemaVersion: 1, cabinets };
}

/** The version 1 form of a handle: a model given only by its direction and position. Null when it has more. */
function handleV1(h: Compartment["handle"]): NonNullable<SectionV1["handle"]> | null {
  if (!h || h.kind !== "model" || h.hardwareId !== undefined || h.finish !== undefined || h.style !== undefined) return null;
  const out: NonNullable<SectionV1["handle"]> = {};
  if (h.orientation) out.orientation = h.orientation;
  if (h.position) out.position = h.position;
  return out;
}

function sectionV1(n: Compartment): SectionV1 | null {
  if (n.split || (n.materials && Object.keys(n.materials).length)) return null;
  if (n.handle && !handleV1(n.handle)) return null;
  const els = n.elements ?? [];
  const f = n.front;
  let s: SectionV1;
  if (els.some((e) => e.type === "drawers")) {
    const d = els[0]!;
    if (els.length !== 1 || d.type !== "drawers" || f || d.inner || d.runner || d.material || d.boxMaterial) return null;
    s = { kind: "drawers", shelves: 0, drawers: d.count ?? 1 };
  } else {
    if (!els.every((e) => e.type === "shelf" && e.at === undefined && (e.mount ?? "adjustable") === "adjustable" && !e.depth && !e.glass && !e.material)) return null;
    if (f && (!DOOR_V1[f.kind] || f.glass || f.position || f.opening || f.material)) return null;
    s = f ? { kind: "door", shelves: els.length, door: DOOR_V1[f.kind]! } : { kind: "open", shelves: els.length };
  }
  if (n.size !== undefined) s.height = n.size;
  if (n.handle) s.handle = handleV1(n.handle)!;
  return s;
}
