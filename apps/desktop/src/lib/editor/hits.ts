import { columnRuns, frontSpan, resolvedNodes, uprightOf, type DesignInput, type DesignRef, type ResolvedCabinet, type ResolvedNode, carcassThickness } from "@timbr/engine";

/**
 * What the 2D editor can click and drag on a resolved cabinet, in mm (x from the cabinet's left outer face, z up from
 * the floor), with the design reference each target edits. Pure, so the hit areas and drag maths are tested without a
 * browser.
 */

/** A leaf compartment (a niche): clicking it opens the add popover. */
export interface OpeningTarget {
  ref: DesignRef;
  path: string;
  x: number;
  z: number;
  w: number;
  h: number;
  /** Path of the front covering it (its own or an ancestor's). */
  coveredBy?: string;
  /** Holds elements already. */
  filled: boolean;
}

/** An upright between columns `index - 1` and `index` (from the base to the taller top between columns of their own height). */
export interface UprightTarget {
  index: number;
  /** Centre line of the board. */
  x: number;
  z0: number;
  z1: number;
  thickness: number;
  /** Clear widths of the columns left and right of it. */
  left: number;
  right: number;
  /** Every column's clear width (equal shares attract the drag). */
  widths: number[];
}

/** The board after compartment `ref` in its parent's split: a fixed shelf (height split) or a divider (width split). */
export interface BoardTarget {
  ref: DesignRef;
  source: string;
  along: "height" | "width";
  /** Centre of the board along the split axis (z for a height split, x for a width split). */
  at: number;
  /** Extent across: x0..x1 for a height split, z0..z1 for a width split. */
  from: number;
  to: number;
  thickness: number;
  /** Clear sizes of the compartments before and after it. */
  before: number;
  after: number;
  /** Clear sizes of every child of the split. */
  sizes: number[];
}

/** A shelf, pull-out shelf or rail placed at a height in its compartment. */
export interface PositionedTarget {
  ref: DesignRef;
  path: string;
  type: "shelf" | "pullout_shelf" | "rail";
  /** Height above the floor (centre). */
  z: number;
  x1: number;
  x2: number;
  /** The compartment's clear bottom and height: `at` = z − bottom. */
  bottom: number;
  height: number;
  /** Adjustable shelves move on the hole pitch. */
  adjustable: boolean;
  /** Heights (above the bottom) of the other loose elements of the compartment. */
  siblings: number[];
}

export interface EditorTargets {
  openings: OpeningTarget[];
  uprights: UprightTarget[];
  boards: BoardTarget[];
  positioned: PositionedTarget[];
}

export function editorTargets(c: ResolvedCabinet): EditorTargets {
  const t = carcassThickness(c, "upright");
  const runs = columnRuns(c);
  const widths = c.columns.map((col) => col.width);
  const uprights: UprightTarget[] = c.columns.slice(1).map((col, i) => {
    const u = uprightOf(c, runs, i + 1);
    return { index: i + 1, x: col.x - t / 2, z0: u.z, z1: u.z + u.length, thickness: t, left: widths[i]!, right: widths[i + 1]!, widths };
  });
  const openings: OpeningTarget[] = [];
  const boards: BoardTarget[] = [];
  const positioned: PositionedTarget[] = [];
  for (const col of c.columns) {
    const refOf = (n: ResolvedNode): DesignRef => ({ cabinetId: c.id, columnId: col.id, nodeId: n.id });
    for (const n of resolvedNodes(col.root)) {
      if (n.split) {
        const kids = n.split.children;
        const sizes = kids.map((k) => (n.split!.along === "height" ? k.height : k.width));
        kids.slice(0, -1).forEach((k, i) => {
          const height = n.split!.along === "height";
          boards.push({
            ref: refOf(k), source: `${k.path}/${height ? "top" : "right"}`, along: n.split!.along,
            at: height ? k.z + k.height + n.split!.thickness / 2 : k.x + k.width + n.split!.thickness / 2,
            from: height ? n.x : n.z, to: height ? n.x + n.width : n.z + n.height,
            thickness: n.split!.thickness, before: sizes[i]!, after: sizes[i + 1]!, sizes,
          });
        });
      } else {
        const o: OpeningTarget = { ref: refOf(n), path: n.path, x: n.x, z: n.z, w: n.width, h: n.height, filled: n.elements.length > 0 };
        if (n.coveredBy) o.coveredBy = n.coveredBy;
        openings.push(o);
      }
      const loose = n.elements.filter((e) => e.type === "rail" || e.type === "pullout_shelf" || e.type === "shelf");
      for (const e of loose) {
        if (e.type !== "shelf" && e.type !== "rail" && e.type !== "pullout_shelf") continue;
        const inset = e.type === "rail" ? 30 : e.type === "pullout_shelf" ? 12 : 4;
        positioned.push({
          ref: { ...refOf(n), elementId: e.id }, path: e.path, type: e.type, z: e.z, x1: n.x + inset, x2: n.x + n.width - inset,
          bottom: n.z, height: n.height, adjustable: e.type === "shelf" && e.mount === "adjustable",
          siblings: loose.filter((o) => o.id !== e.id && "z" in o).map((o) => (o as { z: number }).z - n.z),
        });
      }
    }
  }
  return { openings, uprights, boards, positioned };
}

/** The innermost opening under a point, or null. */
export function openingAt(openings: readonly OpeningTarget[], x: number, z: number): OpeningTarget | null {
  let best: OpeningTarget | null = null;
  for (const o of openings) {
    if (x >= o.x && x <= o.x + o.w && z >= o.z && z <= o.z + o.h && (!best || o.w * o.h < best.w * best.h)) best = o;
  }
  return best;
}

/** One slot a front can cover, bottom to top (z range of the opening). */
export interface FrontSlot {
  z0: number;
  z1: number;
}

/**
 * The slots a front on compartment `ref` can cover (its parent's children, flattened through the wrapper the front sits
 * on), their z ranges, and the span it covers now: the door edge grips snap to these. Null when the front cannot span
 * (a column's single compartment, or a split across the width).
 */
export function frontSlots(design: DesignInput, cab: ResolvedCabinet, ref: DesignRef): { slots: FrontSlot[]; first: number; last: number } | null {
  const span = frontSpan(design, ref);
  if (!span) return null;
  const col = cab.columns.find((c) => c.id === ref.columnId);
  const parent = col && resolvedNodes(col.root).find((n) => n.id === span.parent);
  if (!parent?.split || parent.split.along !== "height") return null;
  const slots: FrontSlot[] = [];
  for (const k of parent.split.children) {
    const wrapper = k.id === ref.nodeId && parent.id !== ref.nodeId && k.split?.along === "height";
    for (const s of wrapper ? k.split!.children : [k]) slots.push({ z0: s.z, z1: s.z + s.height });
  }
  if (slots.length !== span.slots) return null;
  return { slots, first: span.first, last: span.last };
}

/** The slot edge nearest to `z` for a door's top (`edge` "top": slot tops) or bottom grip. */
export function nearestSlot(slots: readonly FrontSlot[], z: number, edge: "top" | "bottom"): number {
  let best = 0;
  slots.forEach((s, i) => {
    const e = edge === "top" ? s.z1 : s.z0;
    const b = edge === "top" ? slots[best]!.z1 : slots[best]!.z0;
    if (Math.abs(e - z) < Math.abs(b - z)) best = i;
  });
  return best;
}
