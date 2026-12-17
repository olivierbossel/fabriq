import { findNode, lookup, nodesOf, refOfPath, type Design, type DesignInput, type DesignRef } from "@timbr/engine";

/**
 * What the editor has selected, at every level of the design: a cabinet, one of its uprights, a column, a compartment
 * (a niche, leaf or split), the board after a compartment in its parent's split (a fixed shelf or a divider), an element
 * of a compartment, or the front on a compartment. The 2D and 3D views show the same selection.
 */
export type Selection =
  | { kind: "cabinet"; ref: DesignRef }
  | { kind: "upright"; ref: DesignRef; index: number }
  | { kind: "column"; ref: DesignRef }
  | { kind: "compartment"; ref: DesignRef }
  | { kind: "board"; ref: DesignRef }
  | { kind: "element"; ref: DesignRef }
  | { kind: "front"; ref: DesignRef };

export type SelectionKind = Selection["kind"];

export const cabinetSelection = (cabinetId: string): Selection => ({ kind: "cabinet", ref: { cabinetId } });

/** The selection a reference names (an element, a front, a compartment, a column or a cabinet). */
export function selectionOfRef(ref: DesignRef): Selection {
  if (ref.elementId !== undefined) return { kind: "element", ref };
  if (ref.front) return { kind: "front", ref };
  if (ref.nodeId !== undefined) return { kind: "compartment", ref };
  if (ref.columnId !== undefined) return { kind: "column", ref };
  return { kind: "cabinet", ref };
}

/**
 * The selection a design path names: a part source (`c1/upright2`, `c1/col0/sec1/top`, `c1/col0/sec1/doorL`,
 * `c1/col0/sec1/drawer2`), a message path or a compartment path. Null when the cabinet is not in the design.
 */
export function selectionOfPath(design: Pick<Design, "cabinets">, path: string): Selection | null {
  const parts = path.split("/");
  const upright = /^upright(\d+)$/.exec(parts[1] ?? "");
  if (upright && parts.length === 2) {
    if (!design.cabinets.some((c) => c.id === parts[0])) return null;
    return { kind: "upright", ref: { cabinetId: parts[0]! }, index: Number(upright[1]) };
  }
  const ref = refOfPath(design, path);
  if (!ref) return null;
  // The board above (height split) or right of (width split) a compartment that has a next sibling.
  if (parts.length === 4 && (parts[3] === "top" || parts[3] === "right") && ref.nodeId !== undefined) {
    const { hit } = lookup(design, ref);
    if (hit?.parent && hit.index < hit.parent.split!.children.length - 1) return { kind: "board", ref };
  }
  return selectionOfRef(ref);
}

/** One level up: an element, front or board to its compartment, a compartment to its parent or column, then the cabinet. */
export function parentSelection(design: Pick<Design, "cabinets">, sel: Selection): Selection | null {
  const r = sel.ref;
  switch (sel.kind) {
    case "element":
    case "front":
    case "board":
      return { kind: "compartment", ref: { cabinetId: r.cabinetId, columnId: r.columnId!, nodeId: r.nodeId! } };
    case "compartment": {
      const { hit } = lookup(design, r);
      if (hit?.parent) return { kind: "compartment", ref: { cabinetId: r.cabinetId, columnId: r.columnId!, nodeId: hit.parent.id } };
      return { kind: "column", ref: { cabinetId: r.cabinetId, columnId: r.columnId! } };
    }
    case "column":
    case "upright":
      return cabinetSelection(r.cabinetId);
    case "cabinet":
      return null;
  }
}

/**
 * One level down (Enter): a cabinet to its first column, a column to its compartment, a split compartment to its first
 * part, a niche to its front or else its first element. Null at the bottom.
 */
export function childSelection(design: Pick<Design, "cabinets">, sel: Selection): Selection | null {
  const r = sel.ref;
  const { cabinet, column, hit } = lookup(design, r);
  switch (sel.kind) {
    case "cabinet": {
      const first = cabinet?.columns[0];
      return first ? { kind: "column", ref: { cabinetId: r.cabinetId, columnId: first.id } } : null;
    }
    case "column":
      return column ? { kind: "compartment", ref: { cabinetId: r.cabinetId, columnId: column.id, nodeId: column.root.id } } : null;
    case "compartment": {
      const node = hit?.node;
      if (!node) return null;
      const base = { cabinetId: r.cabinetId, columnId: r.columnId!, nodeId: node.id };
      const first = node.split?.children[0];
      if (first) return { kind: "compartment", ref: { ...base, nodeId: first.id } };
      if (node.front) return { kind: "front", ref: { ...base, front: true } };
      const el = node.elements?.[0];
      return el ? { kind: "element", ref: { ...base, elementId: el.id } } : null;
    }
    default:
      return null;
  }
}

/**
 * The next (`+1`) or previous (`-1`) selection at the same level (arrows): cabinets, columns, the parts of a split,
 * the elements of a niche. Null at either end or where a level has no order (a front, a board).
 */
export function siblingSelection(design: Pick<Design, "cabinets">, sel: Selection, step: 1 | -1): Selection | null {
  const r = sel.ref;
  const { cabinet, column, hit } = lookup(design, r);
  const pick = <T,>(list: readonly T[], i: number) => (i < 0 ? undefined : list[i + step]);
  switch (sel.kind) {
    case "cabinet": {
      const next = pick(design.cabinets, design.cabinets.findIndex((c) => c.id === r.cabinetId));
      return next ? cabinetSelection(next.id) : null;
    }
    case "column": {
      const cols = cabinet?.columns ?? [];
      const next = pick(cols, cols.findIndex((c) => c.id === r.columnId));
      return next ? { kind: "column", ref: { cabinetId: r.cabinetId, columnId: next.id } } : null;
    }
    case "compartment": {
      if (!hit?.parent || !column) return null;
      const next = pick(hit.parent.split!.children, hit.index);
      return next ? { kind: "compartment", ref: { ...r, nodeId: next.id } } : null;
    }
    case "element": {
      const els = hit?.node.elements ?? [];
      const next = pick(els, els.findIndex((e) => e.id === r.elementId));
      return next ? { kind: "element", ref: { ...r, elementId: next.id } } : null;
    }
    case "upright": {
      const index = sel.index + step;
      return cabinet && index >= 1 && index < cabinet.columns.length ? { kind: "upright", ref: r, index } : null;
    }
    default:
      return null;
  }
}

/** Whether the selection still names something in the design (after an undo, a removal…). */
export function selectionExists(design: Pick<Design, "cabinets">, sel: Selection): boolean {
  const { cabinet, column, hit, element } = lookup(design, sel.ref);
  if (!cabinet) return false;
  switch (sel.kind) {
    case "cabinet": return true;
    case "upright": return sel.index >= 1 && sel.index < cabinet.columns.length;
    case "column": return !!column;
    case "compartment": return !!hit;
    case "board": return !!hit?.parent && hit.index < hit.parent.split!.children.length - 1;
    case "element": return !!element;
    case "front": return !!hit?.node.front;
  }
}

/** The design path that identifies a selection, for comparisons and keys. */
export function selectionKey(sel: Selection): string {
  const r = sel.ref;
  const base = [r.cabinetId, r.columnId, r.nodeId, r.elementId].filter((x) => x !== undefined).join("/");
  if (sel.kind === "upright") return `${r.cabinetId}/upright${sel.index}`;
  if (sel.kind === "front") return `${base}#front`;
  if (sel.kind === "board") return `${base}#board`;
  return base;
}

const FRONT_SUFFIX = /^(door|doorL|doorR|panel|flap)$/;

/**
 * A test of part sources (and design paths) against the selection: the pieces that belong to it light up in the 2D
 * and 3D views. A cabinet lights nothing (it is the context every other selection lives in).
 */
export function selectionMatcher(design: DesignInput, sel: Selection | null): (source: string) => boolean {
  if (!sel || sel.kind === "cabinet") return () => false;
  const r = sel.ref;
  if (sel.kind === "upright") {
    const s = `${r.cabinetId}/upright${sel.index}`;
    return (src) => src === s;
  }
  const colPrefix = `${r.cabinetId}/${r.columnId}/`;
  if (sel.kind === "column") return (src) => src.startsWith(colPrefix);
  const { column, hit } = lookup(design, r);
  if (!column || !hit) return () => false;
  const node = `${colPrefix}${r.nodeId}`;
  switch (sel.kind) {
    case "board": {
      const along = hit.parent?.split?.along;
      const s = `${node}/${along === "width" ? "right" : "top"}`;
      return (src) => src === s;
    }
    case "front":
      return (src) => src.startsWith(`${node}/`) && FRONT_SUFFIX.test(src.slice(node.length + 1));
    case "element": {
      const id = r.elementId!;
      const isDrawers = hit.node.elements?.find((e) => e.id === id)?.type === "drawers";
      return (src) => src === `${node}/${id}` || (isDrawers && src.startsWith(`${node}/drawer`) && /^drawer\d+$/.test(src.slice(node.length + 1)));
    }
    case "compartment": {
      const ids = new Set(nodesOf(findNode(column.root, r.nodeId!)!.node).map((n) => n.id));
      return (src) => {
        if (!src.startsWith(colPrefix)) return false;
        const [id, rest] = src.slice(colPrefix.length).split("/");
        // The board above or right of the compartment belongs to its parent's split; those inside it are its own.
        return ids.has(id!) && !(id === r.nodeId && (rest === "top" || rest === "right"));
      };
    }
  }
}

/**
 * What was selected at each step of the undo history: the editor remembers the selection of every design it shows,
 * keyed by the design object (the history keeps its steps as they were), and recalls it when undo or redo brings a
 * step back. Weak: steps that leave the history are forgotten with it.
 */
export interface SelectionMemory {
  remember(design: object, selection: Selection): void;
  recall(design: object): Selection | undefined;
}

export function selectionMemory(): SelectionMemory {
  const map = new WeakMap<object, Selection>();
  return {
    remember: (design, selection) => void map.set(design, selection),
    recall: (design) => map.get(design),
  };
}

/** Is cabinet `id` the one lit, or one of those lit? */
export const isLitCabinet = (lit: string | ReadonlySet<string> | null | undefined, id: string): boolean =>
  typeof lit === "string" ? lit === id : lit?.has(id) ?? false;
