import type { AnyDesignInput, Cabinet, Column, Compartment, Design, DesignInput, Element, Front } from "./design.ts";
import { fasciasOf, fillersOf, frontEdges, liftTrims, topBand, worktopsOf } from "./trims.ts";
import type { CabinetV1, ColumnV1, DesignV1Input, InsideV1, PartV1, SectionV1 } from "./design-v1.ts";

/**
 * Version 1 → version 2. Pure and total on the v1 shape: it maps whatever fields are there, without validating them
 * (`parseDesign` validates v1 first, then the result as v2). Ids are chosen so that every design path of the v1 engine
 * stays the same: column `col<j>`, section `sec<k>`, shelf `shelf<k>`, so `c1/col0/sec1/shelf0` names the same piece.
 *
 * - A column with one section gets that section as its root compartment (a leaf); its given height becomes the root's
 *   size. A column with several sections gets a root split along the height whose children are the sections.
 * - Kind `door` becomes a front (`left` → `hinged_left`, `right` → `hinged_right`, `double`, `up` → `lift_up`, `down` → `drop_down`); kind `drawers` a drawers
 *   element (its shelves were ignored by v1 and are dropped); adjustable shelves become shelf elements.
 * - Cabinet board overrides become the cabinet's `carcass` and `front` materials.
 * - A column's own outside height and depth (lower or shallower than the cabinet) are kept as they are.
 * - A sloped top becomes the slope of a top board between the sides; rounded corners carry over, and the overhanging
 *   top's rounded corners seen from above (`planCorners`) become its `plan`; the cabinet's own (`verticalCorners`) its `planCorners`.
 * - Placement (x and height above the floor), fillers, fascia and the handles' direction and position carry over.
 * - A base becomes the cabinet's base; an overhang a top board on the sides that overhangs them.
 * - A section's `inside` becomes a split of the section's compartment (its door, if any, covers the split); parts are
 *   `sec<k>p<i>` (nested: `sec<k>p<i>p<m>`); drawers behind a door are built as inner drawers by the engine.
 */
export function migrateDesign(input: DesignV1Input): Design {
  const d = input as Partial<DesignV1Input>;
  // Fillers, fascias and worktops are carried on the cabinets, then lifted into the design's trims.
  return liftTrims({ schemaVersion: 2, cabinets: (d.cabinets ?? []).map((c) => migrateCabinet(c as CabinetV1)) });
}

const DOOR: Record<NonNullable<SectionV1["door"]>, Front["kind"]> = { left: "hinged_left", right: "hinged_right", double: "double", up: "lift_up", down: "drop_down" };

function migratePart(p: PartV1, id: string): Compartment {
  const node: Compartment = { id };
  if (p.size !== undefined) node.size = p.size;
  if (p.inside) node.split = migrateInside(p.inside, id);
  else if (p.drawers !== undefined) node.elements = [{ id: "drawers", type: "drawers", count: p.drawers }];
  else if (p.shelves) node.elements = Array.from({ length: p.shelves }, (_, i): Element => ({ id: `shelf${i}`, type: "shelf" }));
  return node;
}

function migrateInside(inside: InsideV1, id: string): NonNullable<Compartment["split"]> {
  return { along: inside.along, children: (inside.parts ?? []).map((p, i) => migratePart(p, `${id}p${i}`)) };
}

function migrateSection(s: Partial<SectionV1>, k: number): Compartment {
  const node: Compartment = { id: `sec${k}` };
  if (s.height !== undefined) node.size = s.height;
  const elements: Element[] = [];
  if (s.inside && s.kind !== "drawers") {
    node.split = migrateInside(s.inside, node.id);
    if (s.kind === "door" && s.door) node.front = { kind: DOOR[s.door] };
  } else if (s.kind === "drawers") {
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

/** Corners by name, copied. */
const copied = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v }])) as T;

function migrateCabinet(c: Partial<CabinetV1>): Cabinet {
  const out: Cabinet & Pick<CabinetV1, "fillers" | "fascia" | "worktop"> = { id: c.id as string, width: c.width as number, height: c.height as number, depth: c.depth as number, columns: (c.columns ?? []).map((col, j) => migrateColumn(col, j)) };
  if (c.name !== undefined) out.name = c.name;
  if (c.carcassBoardId !== undefined || c.frontBoardId !== undefined) {
    out.materials = {};
    if (c.carcassBoardId !== undefined) out.materials.carcass = { boardId: c.carcassBoardId };
    if (c.frontBoardId !== undefined) out.materials.front = { boardId: c.frontBoardId };
  }
  if (c.slope !== undefined) out.top = { kind: "board", slope: { ...c.slope } };
  if (c.overhang !== undefined) out.top = { ...out.top, kind: "board", overhang: { ...c.overhang } };
  if (c.planCorners !== undefined) out.top = { ...out.top, kind: "board", plan: { ...c.planCorners } };
  if (c.corners !== undefined) out.corners = Object.fromEntries(Object.entries(c.corners).map(([k, v]) => [k, { ...v }]));
  if (c.verticalCorners !== undefined) out.planCorners = copied(c.verticalCorners);
  if (c.sideCorners !== undefined) out.sideCorners = copied(c.sideCorners);
  if (c.base !== undefined) out.base = { ...c.base };
  if (c.placement !== undefined) {
    out.placement = { x: c.placement.x, y: 0 };
    if (c.placement.z !== undefined) out.placement.z = c.placement.z;
  }
  if (c.fillers !== undefined) out.fillers = { ...c.fillers };
  if (c.fascia !== undefined) out.fascia = { ...c.fascia };
  if (c.worktop !== undefined) out.worktop = c.worktop.overhang ? { ...c.worktop, overhang: { ...c.worktop.overhang } } : { ...c.worktop };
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
export function migrateDesignPath(path: string, migrated: Pick<Design, "cabinets" | "trims">): string {
  const parts = path.split(".");
  if (parts[0] !== "cabinets" || parts[1] === undefined) return path;
  const ci = Number(parts[1]);
  const cab = migrated.cabinets[ci];
  const head = `cabinets.${ci}`;
  const key = parts[2];
  if (key === undefined) return head;
  // Fillers and fascias are pieces of the unit in version 2.
  if ((key === "fillers" || key === "fascia") && cab) {
    const k = (migrated.trims ?? []).findIndex((t) => key === "fillers" ? t.kind === "filler" && t.cabinet === cab.id && t.side === parts[3] : t.kind === "fascia" && t.from === cab.id);
    if (k < 0) return head;
    if (key === "fillers") return parts[3] === undefined ? `trims.${k}` : `trims.${k}.width`;
    return parts[3] === "height" ? `trims.${k}.height` : parts[3] === "span" ? `trims.${k}.to` : `trims.${k}`;
  }
  if (key === "worktop" && cab) {
    const k = (migrated.trims ?? []).findIndex((t) => t.kind === "worktop" && t.cabinets[0] === cab.id);
    if (k < 0) return head;
    return parts[3] === "span" ? `trims.${k}.cabinets` : [`trims.${k}`, ...parts.slice(3)].join(".");
  }
  if (key === "carcassBoardId") return `${head}.materials.carcass.boardId`;
  if (key === "frontBoardId") return `${head}.materials.front.boardId`;
  if (key === "slope") return [`${head}.top.slope`, ...parts.slice(3)].join(".");
  if (key === "planCorners") return [`${head}.top.plan`, ...parts.slice(3)].join(".");
  if (key === "verticalCorners") return [`${head}.planCorners`, ...parts.slice(3)].join(".");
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
export function downgradeDesignPath(path: string, design: Pick<Design, "cabinets" | "trims">): string {
  const parts = path.split(".");
  if (parts[0] === "trims" && parts[1] !== undefined) {
    // A piece of the unit is a field of the cabinet it stands on in version 1.
    const t = design.trims?.[Number(parts[1])];
    const ci = t ? design.cabinets.findIndex((c) => c.id === (t.kind === "filler" ? t.cabinet : t.kind === "worktop" ? t.cabinets[0] : t.from)) : -1;
    if (!t || ci < 0) return path;
    if (t.kind === "filler") return `cabinets.${ci}.fillers.${t.side}`;
    if (t.kind === "worktop") return parts[2] === "cabinets" ? `cabinets.${ci}.worktop.span` : [`cabinets.${ci}.worktop`, ...parts.slice(2, 4)].join(".");
    return parts[2] === "to" ? `cabinets.${ci}.fascia.span` : `cabinets.${ci}.fascia.height`;
  }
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
  if (key === "top" && parts[3] === "plan") return [`${head}.planCorners`, ...parts.slice(4)].join(".");
  if (key === "planCorners") return [`${head}.verticalCorners`, ...parts.slice(3)].join(".");
  if (key === "corners" || key === "sideCorners") return [head, ...parts.slice(2)].join(".");
  if (key === "top" && parts[3] === "overhang") return [`${head}.overhang`, ...parts.slice(4, 5)].join(".");
  if (key === "fillers" || key === "fascia") return head;
  if (["placement", "handle", "base"].includes(key)) return [head, ...parts.slice(2, 4)].join(".");
  if (key !== "columns") return ["width", "height", "depth", "name", "id"].includes(key) ? `${head}.${key}` : head;
  if (parts[3] === undefined) return `${head}.columns`;
  const j = Number(parts[3]);
  const col = `${head}.columns.${j}`;
  if (parts[4] === undefined) return col;
  if (parts[4] !== "root") return parts[4] === "width" || parts[4] === "height" || parts[4] === "depth" ? `${col}.${parts[4]}` : col;
  const root = design.cabinets[ci]?.columns[j]?.root;
  let section: string;
  let rest: string[];
  if (root?.split && !root.front) {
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
    const node = root?.split && !root.front ? root.split.children[Number(parts[7])] : root;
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

const DOOR_V1: Partial<Record<Front["kind"], NonNullable<SectionV1["door"]>>> = { hinged_left: "left", hinged_right: "right", double: "double", lift_up: "up", drop_down: "down" };

/**
 * Version 2 → version 1, for designs that version 1 can describe (drawing intake shows past jobs to the model in the
 * version 1 shape it answers in). Null when the design uses anything version 1 does not have: nested or width splits,
 * spanning or other fronts, other elements, construction options, or materials other than cabinet carcass and front.
 * Finishes and handle models do not change the structure and are left out.
 */
export function downgradeDesign(input: AnyDesignInput): DesignV1Input | null {
  if (input.schemaVersion === 1) return input;
  if (input.defaults?.materials && Object.keys(input.defaults.materials).length) return null;
  // Version 1 (the intake's shape) has no hardware choices or counts.
  if (hasHardwareChoices(input)) return null;
  if (input.trims?.some((t) => t.edges || (t.kind !== "worktop" && t.material))) return null;
  const cabinets: CabinetV1[] = [];
  const edges = frontEdges(input);
  for (const [ci, c] of input.cabinets.entries()) {
    // A top is version 1's only as a level or sloped board between the sides.
    const top = c.top;
    if (top && (top.kind !== "board" || (top.overhang && top.slope) || Object.keys(top).some((k) => k !== "kind" && k !== "slope" && k !== "overhang" && k !== "plan"))) return null;
    if (c.back || c.doubleSided || c.removed?.length) return null;
    // A base is version 1's as a plinth, feet or none, with a height and a plinth setback.
    if (c.base && Object.keys(c.base).some((k) => k !== "kind" && k !== "height" && k !== "setback")) return null;
    const p = c.placement;
    if (p && ((p.rotation ?? 0) !== 0 || p.y !== 0 || p.against === "free")) return null;
    if (c.depthPosition) return null;
    // Version 1 has no edges chosen for single pieces.
    if (c.edges?.length) return null;
    // Nor thicknesses chosen for a cabinet.
    if (c.thicknesses && Object.keys(c.thicknesses).length) return null;
    const h = c.handle ? handleV1(c.handle) : undefined;
    if (h === null) return null;
    const m = c.materials ?? {};
    if (Object.keys(m).some((k) => k !== "carcass" && k !== "front")) return null;
    const columns: ColumnV1[] = [];
    for (const col of c.columns) {
      if (col.materials && Object.keys(col.materials).length) return null;
      const root = col.root;
      let leaves: Compartment[];
      // A door over a split, or a width split, is one section with an `inside`.
      if (!root.split || root.front || root.split.along === "width") leaves = [root];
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
    if (top?.overhang) out.overhang = { ...top.overhang };
    if (top?.plan) out.planCorners = { ...top.plan };
    if (c.corners) out.corners = Object.fromEntries(Object.entries(c.corners).map(([k, v]) => [k, { ...v }]));
    if (c.planCorners) out.verticalCorners = copied(c.planCorners);
    if (c.sideCorners) out.sideCorners = copied(c.sideCorners);
    if (c.base) out.base = { ...c.base };
    if (m.carcass) out.carcassBoardId = m.carcass.boardId;
    if (m.front) out.frontBoardId = m.front.boardId;
    if (p) out.placement = p.z ? { x: p.x, z: p.z } : { x: p.x };
    const f = fillersOf(input, c.id);
    if (f.left || f.right) out.fillers = { ...(f.left ? { left: f.left } : {}), ...(f.right ? { right: f.right } : {}) };
    const fascia = fasciasOf(input).find((t) => t.from === c.id);
    if (fascia) {
      // Version 1 counts a fascia's cabinets along its top line, from this one.
      const band = topBand(edges, ci).map((k) => input.cabinets[k]!.id);
      const span = band.indexOf(fascia.to ?? c.id) - band.indexOf(c.id) + 1;
      if (span < 1) return null;
      out.fascia = span > 1 ? { height: fascia.height, span } : { height: fascia.height };
    }
    const worktop = worktopsOf(input).find((t) => t.cabinets[0] === c.id);
    if (worktop) {
      // A worktop of its own board is not version 1's, nor one over cabinets that do not follow each other.
      const n = worktop.cabinets.length;
      if (worktop.material || worktop.cabinets.some((id, k) => input.cabinets[ci + k]?.id !== id)) return null;
      out.worktop = { ...(n > 1 ? { span: n } : {}), ...(worktop.thickness !== undefined ? { thickness: worktop.thickness } : {}), ...(worktop.overhang ? { overhang: { ...worktop.overhang } } : {}), ...(worktop.plan ? { plan: { ...worktop.plan } } : {}) };
    }
    if (h) out.handle = h;
    cabinets.push(out);
  }
  return { schemaVersion: 1, cabinets };
}

/** The version 1 form of a handle: a model given only by its direction and position. Null when it has more. */
function handleV1(h: Compartment["handle"]): NonNullable<SectionV1["handle"]> | null {
  if (!h || h.kind !== "model" || h.hardwareId !== undefined || h.finish !== undefined || h.style !== undefined || h.offset !== undefined) return null;
  const out: NonNullable<SectionV1["handle"]> = {};
  if (h.orientation) out.orientation = h.orientation;
  if (h.position) out.position = h.position;
  return out;
}

/** Plain adjustable shelves, as version 1 counts them; null when an element is anything else. */
function plainShelves(els: readonly Element[]): number | null {
  return els.every((e) => e.type === "shelf" && e.at === undefined && (e.mount ?? "adjustable") === "adjustable" && !e.depth && !e.glass && !e.material) ? els.length : null;
}

/** A split compartment as a version 1 `inside`; null when a part has more than shelves, plain drawers or a split. */
function insideV1(split: NonNullable<Compartment["split"]>): InsideV1 | null {
  if (split.divider) return null;
  const parts: PartV1[] = [];
  for (const c of split.children) {
    if (c.front || c.handle || (c.materials && Object.keys(c.materials).length)) return null;
    const p: PartV1 = {};
    if (c.size !== undefined) p.size = c.size;
    const els = c.elements ?? [];
    if (c.split) {
      const inner = insideV1(c.split);
      if (!inner) return null;
      p.inside = inner;
    } else if (els.some((e) => e.type === "drawers")) {
      const d = els[0]!;
      if (els.length !== 1 || d.type !== "drawers" || d.runner || d.material || d.boxMaterial || d.handle) return null;
      p.drawers = d.count ?? 1;
    } else {
      const n = plainShelves(els);
      if (n === null) return null;
      if (n) p.shelves = n;
    }
    parts.push(p);
  }
  return { along: split.along, parts };
}

function sectionV1(n: Compartment): SectionV1 | null {
  if (n.materials && Object.keys(n.materials).length) return null;
  if (n.handle && !handleV1(n.handle)) return null;
  const els = n.elements ?? [];
  const f = n.front;
  let s: SectionV1;
  if (n.split) {
    const inside = insideV1(n.split);
    if (!inside) return null;
    if (f && (!DOOR_V1[f.kind] || f.glass || f.position || f.opening || f.material)) return null;
    s = f ? { kind: "door", shelves: 0, door: DOOR_V1[f.kind]!, inside } : { kind: "open", shelves: 0, inside };
  } else if (els.some((e) => e.type === "drawers")) {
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

/** Whether a version 2 design chooses hardware models or counts (defaults, cabinets, fronts, drawers). */
function hasHardwareChoices(d: DesignInput): boolean {
  if (d.defaults?.hardware && Object.keys(d.defaults.hardware).length) return true;
  const node = (n: Compartment): boolean =>
    !!n.front?.hinges || !!n.front?.mechanism || (n.elements ?? []).some((e) => e.type === "drawers" && !!e.slide) || (n.split?.children ?? []).some(node);
  return d.cabinets.some((c) => (c.hardware && Object.keys(c.hardware).length) || c.feet || c.hangers || c.columns.some((col) => node(col.root as unknown as Compartment)));
}
