import type { Cabinet, Column, Compartment, Design, Element } from "./design.ts";

/** Helpers over the compartment tree of design version 2. Pure; none of them changes its input. */

export const isLeaf = (n: Compartment): boolean => !n.split;

/** Every compartment of a subtree, parents before children, children in order. */
export function nodesOf(root: Compartment): Compartment[] {
  const out: Compartment[] = [];
  const visit = (n: Compartment) => {
    out.push(n);
    for (const c of n.split?.children ?? []) visit(c);
  };
  visit(root);
  return out;
}

export interface NodeHit {
  node: Compartment;
  /** Null for the column's root. */
  parent: Compartment | null;
  /** Position among the parent's children (0 for the root). */
  index: number;
  /** From the root down to the parent. */
  ancestors: Compartment[];
}

/** The compartment `id` of a subtree, with its parent and ancestors. */
export function findNode(root: Compartment, id: string): NodeHit | null {
  const visit = (n: Compartment, parent: Compartment | null, index: number, ancestors: Compartment[]): NodeHit | null => {
    if (n.id === id) return { node: n, parent, index, ancestors };
    const kids = n.split?.children ?? [];
    for (let i = 0; i < kids.length; i++) {
      const hit = visit(kids[i]!, n, i, [...ancestors, n]);
      if (hit) return hit;
    }
    return null;
  };
  return visit(root, null, 0, []);
}

/**
 * The rows of a column as the form editor lists them: the children of a root split along the height, bottom to top,
 * else the root alone.
 */
export function columnRows<T extends { split?: { along: string; children: T[] } }>(root: T): T[] {
  return root.split?.along === "height" ? root.split.children : [root];
}

/** A copy of the subtree where compartment `id` is replaced by `f(node)` (the same tree when `id` is not there). */
export function mapNode(root: Compartment, id: string, f: (n: Compartment) => Compartment): Compartment {
  if (root.id === id) return f(root);
  if (!root.split) return root;
  let changed = false;
  const children = root.split.children.map((c) => {
    const next = mapNode(c, id, f);
    if (next !== c) changed = true;
    return next;
  });
  return changed ? { ...root, split: { ...root.split, children } } : root;
}

/** The first free id `<prefix><n>` (n from 0) that is not in `used`. */
export function freshId(used: ReadonlySet<string>, prefix: string): string {
  let n = 0;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

/** Ids of every compartment of a column. */
export const nodeIds = (col: Column): Set<string> => new Set(nodesOf(col.root).map((n) => n.id));

/** Ids of the elements of a compartment. */
export const elementIds = (n: Compartment): Set<string> => new Set((n.elements ?? []).map((e) => e.id));

/** The element `id` of a compartment. */
export const findElement = (n: Compartment, id: string): Element | undefined => n.elements?.find((e) => e.id === id);

/* Design references ------------------------------------------------------------------------------ */

/**
 * What a design path names: a cabinet, a column, a compartment, an element of a compartment or its front. Paths come
 * from parts (`sources`), messages and the editor: `c1`, `c1/col0`, `c1/col0/sec1`, `c1/col0/sec1/shelf0`,
 * `c1/col0/sec1/doorL`, `c1/col0/sec1/drawer2`, `c1/col0/sec1/top` (the board above the compartment), `c1/sideL`…
 */
export interface DesignRef {
  cabinetId: string;
  columnId?: string;
  nodeId?: string;
  elementId?: string;
  /** The front of the compartment. */
  front?: boolean;
}

/** Board names of a cabinet's own parts (`c1/sideL`): they name the cabinet. */
const CABINET_PARTS = /^(sideL|sideR|top|bottom|back|plinthFront|plinthRear|fillerL|fillerR|worktop|upright\d+)$/;
/** Part suffixes of a compartment that are not element ids. */
const FRONT_PARTS = /^(door|doorL|doorR|panel|flap)$/;

/** The reference named by a design path in `design`, or null when the cabinet or column is not there. */
export function refOfPath(design: Pick<Design, "cabinets">, path: string): DesignRef | null {
  const [cabId, colId, nodeId, rest] = path.split("/");
  const cab = design.cabinets.find((c) => c.id === cabId);
  if (!cab || cabId === undefined) return null;
  if (colId === undefined || CABINET_PARTS.test(colId)) return { cabinetId: cabId };
  const col = cab.columns.find((c) => c.id === colId);
  if (!col) return null;
  if (nodeId === undefined) return { cabinetId: cabId, columnId: colId };
  const hit = findNode(col.root, nodeId);
  if (!hit) return { cabinetId: cabId, columnId: colId };
  const ref: DesignRef = { cabinetId: cabId, columnId: colId, nodeId };
  if (rest === undefined || rest === "top" || rest === "right") return ref;
  if (FRONT_PARTS.test(rest)) return { ...ref, front: true };
  if (/^drawer\d+$/.test(rest)) {
    const drawers = hit.node.elements?.find((e) => e.type === "drawers");
    return drawers ? { ...ref, elementId: drawers.id } : ref;
  }
  return findElement(hit.node, rest) ? { ...ref, elementId: rest } : ref;
}

/** The design path of a reference. */
export function pathOfRef(ref: DesignRef): string {
  return [ref.cabinetId, ref.columnId, ref.nodeId, ref.elementId].filter((x) => x !== undefined).join("/");
}

/** The cabinet, column and compartment a reference names (each undefined when it is not there). */
export function lookup(design: Pick<Design, "cabinets">, ref: DesignRef): { cabinet?: Cabinet; column?: Column; hit?: NodeHit; element?: Element } {
  const cabinet = design.cabinets.find((c) => c.id === ref.cabinetId);
  const column = ref.columnId === undefined ? undefined : cabinet?.columns.find((c) => c.id === ref.columnId);
  const hit = ref.nodeId === undefined || !column ? undefined : findNode(column.root, ref.nodeId) ?? undefined;
  const element = ref.elementId === undefined || !hit ? undefined : findElement(hit.node, ref.elementId);
  const out: { cabinet?: Cabinet; column?: Column; hit?: NodeHit; element?: Element } = {};
  if (cabinet) out.cabinet = cabinet;
  if (column) out.column = column;
  if (hit) out.hit = hit;
  if (element) out.element = element;
  return out;
}
