import { finishedPieces, mirrorPieces, pieceCarrier, setPieceFinish, slotOfRole, type PieceRef } from "./pieces.ts";
import type { Cabinet, Column, Compartment, Design, Element, FasciaTrim, FillerTrim, Finish, Front, HandleOffset, HandleRef, MaterialRef, MaterialSlot, PieceEdges, SplitAxis, TopSlope, Trim, WorktopTrim } from "./design.ts";
import { fillerOf, freeRun, freeTrimId, plinthCabinet, trimsJoined, trimsSplit, trimsWithout, trimsWithRun } from "./trims.ts";
import { columnRuns } from "./carcass.ts";
import { contentsInPlace, elementMoved, elementsInPlace, elementsPinned, heightRange, isPastCut, leastSize } from "./in-place.ts";
import { slopeHeightRange } from "./limits.ts";
import { cornersFitHeight, depthCornersFit, mirroredCorners, mirroredPlan } from "./corner-edits.ts";
import { elementSlot, frontSlot, resolveHandle, resolveHandleAlong, resolveMaterial, slotOfRef } from "./materials.ts";
import type { EngineMessage } from "./messages.ts";
import type { DepthPosition } from "./depth-position.ts";
import { designStructureIssues, resolveCabinet, resolvedNodes, type ResolvedCabinet, type ResolvedNode } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";
import { templateCabinet, type TemplateId, type TemplateOptions } from "./templates.ts";
import { elementIds, findNode, freshId, lookup, mapNode, nodeIds, nodesOf, type DesignRef } from "./tree.ts";
import { round1 } from "./units.ts";
import { carcassThickness, thicknessFor } from "./board-thickness.ts";
import type { Thicknesses, ThicknessKind } from "./design.ts";

/**
 * Pure edit operations on a version 2 design, as the editor makes them. Every function returns a new design and never
 * changes its input (undo keeps previous designs as they are). An edit that cannot apply (unknown reference, a size
 * that does not fit, a structure the schema forbids) returns the design unchanged; callers compare by identity.
 *
 * An edit moves only what it names: every other board, shelf, rail and hole stays in its place in the cabinet, unless
 * the moved one runs into it (see `in-place.ts`). Sizes and heights that were shared or spread evenly are fixed to their
 * resolved values where needed; that is why these edits take the company profile.
 */

export type Redistribution = "proportional" | "last";
export type ApplyScope = "element" | "type" | "cabinet";

/** An element without its id (the operation picks a free one). */
export type NewElement = Element extends infer E ? (E extends Element ? Omit<E, "id"> : never) : never;

export interface EditResult {
  design: Design;
  /** What the edit created or now points to (the new element, the compartment holding a front…). */
  ref?: DesignRef;
}

const ID_PREFIX: Record<Element["type"], string> = { shelf: "shelf", pullout_shelf: "pullout", rail: "rail", drawers: "drawers", back: "back", cutout: "cutout" };

/* Geometry --------------------------------------------------------------------------------------- */

/** The resolved cabinet `cabinetId` (messages discarded), or undefined when the design does not resolve. */
export function resolvedCabinetOf(design: Design, cabinetId: string, profile: CompanyProfile): ResolvedCabinet | undefined {
  const i = design.cabinets.findIndex((c) => c.id === cabinetId);
  if (i < 0) return undefined;
  try {
    const messages: EngineMessage[] = [];
    return resolveCabinet(design.cabinets[i]!, profile, messages, i, design);
  } catch {
    return undefined;
  }
}

/** The resolved compartment a reference names. */
export function resolvedNodeOf(design: Design, ref: DesignRef, profile: CompanyProfile): ResolvedNode | undefined {
  const cab = resolvedCabinetOf(design, ref.cabinetId, profile);
  const col = cab?.columns.find((c) => c.id === ref.columnId);
  return col ? resolvedNodes(col.root).find((n) => n.id === ref.nodeId) : undefined;
}

/* Plumbing --------------------------------------------------------------------------------------- */

function withCabinet(design: Design, cabinetId: string, f: (c: Cabinet) => Cabinet): Design {
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    if (c.id !== cabinetId) return c;
    const next = f(c);
    if (next !== c) changed = true;
    return next;
  });
  return changed ? { ...design, cabinets } : design;
}

function withColumn(design: Design, ref: Pick<DesignRef, "cabinetId" | "columnId">, f: (c: Column) => Column): Design {
  return withCabinet(design, ref.cabinetId, (cab) => {
    let changed = false;
    const columns = cab.columns.map((c) => {
      if (c.id !== ref.columnId) return c;
      const next = f(c);
      if (next !== c) changed = true;
      return next;
    });
    return changed ? { ...cab, columns } : cab;
  });
}

function withNode(design: Design, ref: DesignRef, f: (n: Compartment) => Compartment): Design {
  if (ref.nodeId === undefined) return design;
  return withColumn(design, ref, (col) => {
    const root = mapNode(col.root, ref.nodeId!, f);
    return root === col.root ? col : { ...col, root };
  });
}

/** The design if it is still structurally valid, else `fallback`. */
function checked(next: Design, fallback: Design): Design {
  return designStructureIssues(next).length ? fallback : next;
}

const without = <T extends object, K extends keyof T>(o: T, key: K): T => {
  const next = { ...o };
  delete next[key];
  return next;
};

const sizeOrDrop = (n: Compartment, size: number | undefined): Compartment => (size === undefined ? without(n, "size") : { ...n, size: round1(size) });

/* Updates ---------------------------------------------------------------------------------------- */

/** Merge `patch` into the cabinet; keys set to undefined are removed. */
export function updateCabinet(design: Design, cabinetId: string, patch: { [K in keyof Cabinet]?: Cabinet[K] | undefined }): Design {
  return withCabinet(design, cabinetId, (c) => patchObject(c, patch));
}

export function updateColumn(design: Design, ref: DesignRef, patch: { [K in keyof Column]?: Column[K] | undefined }): Design {
  return withColumn(design, ref, (c) => patchObject(c, patch));
}

export function updateNode(design: Design, ref: DesignRef, patch: { [K in keyof Compartment]?: Compartment[K] | undefined }): Design {
  return checked(withNode(design, ref, (n) => patchObject(n, patch)), design);
}

export function updateElement(design: Design, ref: DesignRef, patch: Record<string, unknown>): Design {
  if (ref.elementId === undefined) return design;
  return checked(withNode(design, ref, (n) => ({
    ...n, elements: (n.elements ?? []).map((e) => (e.id === ref.elementId ? (patchObject(e as Record<string, unknown>, patch) as Element) : e)),
  })), design);
}

/**
 * Put the hole `ref` at `u`, `v` in compartment `to` of the same cabinet (its own, or another one, where it takes a free
 * id). The design itself when `ref` is not a hole, or when the place has compartments of its own.
 */
export function moveCutout(design: Design, ref: DesignRef, to: DesignRef, u: number, v: number): EditResult {
  const { element } = lookup(design, ref);
  if (element?.type !== "cutout" || ref.cabinetId !== to.cabinetId) return { design };
  const at = { u: round1(u), v: round1(v) };
  if (ref.columnId === to.columnId && ref.nodeId === to.nodeId) {
    return element.u === at.u && element.v === at.v ? { design, ref } : { design: updateElement(design, ref, at), ref };
  }
  const { hit } = lookup(design, to);
  if (!hit || hit.node.split) return { design };
  const used = elementIds(hit.node);
  const id = used.has(element.id) ? freshId(used, ID_PREFIX.cutout) : element.id;
  const out = withNode(design, ref, (n) => {
    const elements = (n.elements ?? []).filter((e) => e.id !== ref.elementId);
    return elements.length ? { ...n, elements } : without(n, "elements");
  });
  const next = checked(withNode(out, to, (n) => ({ ...n, elements: [...(n.elements ?? []), { ...element, ...at, id }] })), design);
  return next === design ? { design } : { design: next, ref: { cabinetId: to.cabinetId, columnId: to.columnId!, nodeId: to.nodeId!, elementId: id } };
}

function patchObject<T extends object>(value: T, patch: object): T {
  const next = { ...value } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as T;
}

/* Elements --------------------------------------------------------------------------------------- */

/**
 * Add an element to the compartment `ref` (a leaf), at `at` mm above its clear bottom (shelves, rails, pull-outs).
 * Adjustable shelves snap to the profile's hole pitch. A full-depth fixed shelf splits the compartment at that height
 * instead (its board is the divider). Drawers fill a compartment: in one that holds shelves or rails, the part below
 * `at` becomes a new compartment for them.
 */
export function addElementAt(design: Design, ref: DesignRef, element: NewElement, at: number | undefined, profile: CompanyProfile): EditResult {
  const { hit } = lookup(design, ref);
  if (!hit || hit.node.split) return { design };
  const node = hit.node;
  if (element.type === "shelf" && element.mount === "fixed" && (element.depth ?? "full") === "full" && !element.glass && at !== undefined) {
    return splitAt(design, ref, "height", at, profile);
  }
  if (element.type === "drawers") {
    const els = node.elements ?? [];
    if (els.some(isShelving)) return drawersOverShelving(design, ref, element, at, profile);
  }
  let value: Element = { ...element, id: freshId(elementIds(node), ID_PREFIX[element.type]) } as Element;
  if (at !== undefined && (value.type === "shelf" || value.type === "rail" || value.type === "pullout_shelf")) {
    const pitch = profile.construction.adjustableShelf.holePitch;
    const snapped = value.type === "shelf" && (value.mount ?? "adjustable") === "adjustable" ? Math.round(at / pitch) * pitch : at;
    value = { ...value, at: round1(Math.max(0, snapped)) };
  }
  const next = checked(withNode(design, ref, (n) => ({ ...n, elements: [...(n.elements ?? []), value] })), design);
  return next === design ? { design } : { design: next, ref: { ...ref, elementId: value.id } };
}

/** Elements that drawers displace: shelves, rails, pull-out shelves and other drawers (backs and cut-outs stay). */
const isShelving = (e: Element) => e.type === "shelf" || e.type === "rail" || e.type === "pullout_shelf" || e.type === "drawers";

/**
 * Drawers added to a niche that holds shelves, rails, pull-outs or drawers. Without a height they replace all of them.
 * At a height they take a compartment of their own below it: what stood in that band (or less than one hole pitch above
 * the new board) is removed, other drawers are replaced, and every shelf, rail and pull-out above keeps its height from
 * the niche's floor (shelves spread evenly are pinned where they were). One edit, so one undo step.
 */
function drawersOverShelving(design: Design, ref: DesignRef, element: NewElement, at: number | undefined, profile: CompanyProfile): EditResult {
  const { hit } = lookup(design, ref);
  if (!hit) return { design };
  const els = hit.node.elements ?? [];
  if (at === undefined) {
    const kept = els.filter((e) => !isShelving(e));
    const value = { ...element, id: freshId(new Set(kept.map((e) => e.id)), ID_PREFIX.drawers) } as Element;
    const next = checked(withNode(design, ref, (n) => ({ ...n, elements: [...kept, value] })), design);
    return next === design ? { design } : { design: next, ref: { ...ref, elementId: value.id } };
  }
  const r = resolvedNodeOf(design, ref, profile);
  if (!r) return { design };
  const top = at + kindThickness(design, ref, "shelf", r.carcassBoardId, profile) / 2;
  const clear = profile.construction.adjustableShelf.holePitch;
  const heights = new Map(r.elements.flatMap((e) => ("z" in e ? [[e.id, round1(e.z - r.z)] as const] : [])));
  const elements = els.flatMap((e): Element[] => {
    if (e.type === "drawers") return [];
    if (e.type !== "shelf" && e.type !== "rail" && e.type !== "pullout_shelf") return [e];
    const h = heights.get(e.id) ?? e.at ?? 0;
    return h < top + clear ? [] : [{ ...e, at: h }];
  });
  const pinned = withNode(design, ref, (n) => (elements.length ? { ...n, elements } : without(n, "elements")));
  const split = splitAt(pinned, ref, "height", at, profile, { lowerFresh: true });
  if (split.design === pinned || !split.ref) return { design };
  const added = addElementAt(split.design, split.ref, element, undefined, profile);
  return added.design === split.design ? { design } : added;
}

/** Remove what `ref` names, the rest staying where it is: an element, a front, a compartment (merged into a neighbour), a column or a cabinet. */
export function remove(design: Design, ref: DesignRef, profile: CompanyProfile): Design {
  if (ref.elementId !== undefined) {
    const r = resolvedNodeOf(design, ref, profile);
    return withNode(design, ref, (n) => {
      const rest = (n.elements ?? []).filter((e) => e.id !== ref.elementId);
      const gone = n.elements?.find((e) => e.id === ref.elementId);
      // Shelves spread evenly would spread again without this one.
      const elements = r && (gone?.type === "shelf" || gone?.type === "pullout_shelf") ? elementsPinned(rest, r) : rest;
      return elements.length ? { ...n, elements } : without(n, "elements");
    });
  }
  if (ref.front) return withNode(design, ref, (n) => without(n, "front"));
  if (ref.nodeId !== undefined) {
    const { column, hit } = lookup(design, ref);
    if (!column || !hit?.parent) return design;
    const kids = hit.parent.split!.children;
    const first = hit.index < kids.length - 1 ? hit.node.id : kids[hit.index - 1]!.id;
    // The removed compartment gives its space to its neighbour; its elements go with it.
    const cleared = withNode(design, ref, (n) => without(without(without(n, "elements"), "front"), "split"));
    return merge(cleared, { ...ref, nodeId: first }, profile);
  }
  if (ref.columnId !== undefined) {
    return withCabinet(design, ref.cabinetId, (c) => (c.columns.length <= 1 ? c : { ...c, columns: c.columns.filter((x) => x.id !== ref.columnId) }));
  }
  if (design.cabinets.length <= 1) return design;
  // Its fillers go with it; a fascia over it ends on its neighbour.
  const trims = trimsWithout(design, ref.cabinetId);
  const out: Design = { ...design, cabinets: design.cabinets.filter((c) => c.id !== ref.cabinetId) };
  if (trims === undefined) return out;
  if (trims.length) out.trims = trims;
  else delete out.trims;
  return out;
}

/**
 * Move what `ref` names by `delta` mm: a shelf, rail or pull-out up or down (adjustable shelves by whole pitches), or
 * the board above (height splits) or right of (width splits) a compartment. Openings keep at least 1 mm.
 */
export function nudge(design: Design, ref: DesignRef, delta: number, profile: CompanyProfile): Design {
  const r = resolvedNodeOf(design, ref, profile);
  if (!r) return design;
  if (ref.elementId !== undefined) {
    const el = r.elements.find((e) => e.id === ref.elementId);
    if (!el || (el.type !== "shelf" && el.type !== "rail" && el.type !== "pullout_shelf")) return design;
    const pitch = profile.construction.adjustableShelf.holePitch;
    const step = el.type === "shelf" && el.mount === "adjustable" ? Math.sign(delta) * Math.max(pitch, Math.round(Math.abs(delta) / pitch) * pitch) : delta;
    return moveElement(design, ref, el.z - r.z + step, profile);
  }
  return moveBoard(design, ref, delta, profile);
}

/**
 * Put a shelf, rail or pull-out at `at` mm above its compartment's floor. The others stay where they are; one in its way
 * is pushed along, until there is no room left (see `elementRange`).
 */
export function moveElement(design: Design, ref: DesignRef, at: number, profile: CompanyProfile): Design {
  const r = resolvedNodeOf(design, ref, profile);
  const id = ref.elementId;
  if (!r || id === undefined) return design;
  return withNode(design, ref, (n) => (n.elements ? { ...n, elements: elementMoved(n.elements, r, id, at) } : n));
}

/** The lowest and highest `at` that `moveElement` can give an element, or null when it has no height. */
export function elementRange(design: Design, ref: DesignRef, profile: CompanyProfile): { min: number; max: number } | null {
  const r = resolvedNodeOf(design, ref, profile);
  const el = r?.elements.find((e) => e.id === ref.elementId);
  return r && el && "z" in el ? heightRange(r, el.id) : null;
}

/** The least size that moving the board after compartment `ref` leaves before and after it, or null without a board. */
export function boardRoom(design: Design, ref: DesignRef, profile: CompanyProfile): { before: number; after: number } | null {
  const { hit } = lookup(design, ref);
  const split = hit?.parent ? resolvedNodeOf(design, { ...ref, nodeId: hit.parent.id }, profile)?.split : undefined;
  const a = split?.children[hit!.index];
  const b = split?.children[hit!.index + 1];
  return split && a && b ? { before: leastSize(a, split.along, "end"), after: leastSize(b, split.along, "start") } : null;
}

/** Moves the board after compartment `ref` in its parent's split by `delta` mm, as far as the contents leave room. */
function moveBoard(design: Design, ref: DesignRef, delta: number, profile: CompanyProfile): Design {
  const { hit } = lookup(design, ref);
  const parentRef = hit?.parent ? { ...ref, nodeId: hit.parent.id } : undefined;
  const parent = parentRef && resolvedNodeOf(design, parentRef, profile);
  if (!hit?.parent || !parent?.split) return design;
  const i = hit.index;
  const kids = hit.parent.split!.children;
  if (i >= kids.length - 1) return design;
  const along = parent.split.along;
  const sizes = parent.split.children.map((c) => (along === "height" ? c.height : c.width));
  if (sizes[i]! + delta < 1 || sizes[i + 1]! - delta < 1) return design;
  const [ra, rb] = [parent.split.children[i]!, parent.split.children[i + 1]!];
  const by = Math.min(sizes[i + 1]! - leastSize(rb, along, "start"), Math.max(leastSize(ra, along, "end") - sizes[i]!, delta));
  const a = round1(sizes[i]! + by);
  const b = round1(sizes[i + 1]! - by);
  // Shared siblings keep their share: the two changed ones only trade space, and what they hold stays in place.
  return withNode(design, parentRef!, (p) => ({
    ...p,
    split: {
      ...p.split!,
      children: p.split!.children.map((k, x) => (x === i ? sizeOrDrop(contentsInPlace(k, ra, along, 0, by), a)
        : x === i + 1 ? sizeOrDrop(contentsInPlace(k, rb, along, by, 0), b) : k)),
    },
  }));
}

/* Splits ----------------------------------------------------------------------------------------- */

/**
 * Split compartment `ref` along `along` into `count` equal compartments. The compartment keeps its id and front on the
 * first child (bottom or left); its elements stay where they are, each in the child around it. In a compartment already split along the
 * same axis (and without a front), the new compartments are added beside it instead of nesting.
 */
export function split(design: Design, ref: DesignRef, along: SplitAxis, count: number, profile: CompanyProfile): EditResult {
  const r = resolvedNodeOf(design, ref, profile);
  if (!r || count < 2) return { design };
  const total = along === "height" ? r.height : r.width;
  const t = r.split?.thickness ?? kindThickness(design, ref, "divider", r.carcassBoardId, profile);
  const size = (total - (count - 1) * t) / count;
  if (size < 1) return { design };
  // Equal shares: cuts at the centre of each board.
  const cuts = Array.from({ length: count - 1 }, (_, k) => (k + 1) * size + k * t + t / 2);
  let result: EditResult = { design };
  // From the top (or right) down, so earlier cuts keep their position in the remaining first child.
  for (const at of [...cuts].reverse()) {
    result = splitAt(result.design, ref, along, at, profile);
    if (!result.ref) return { design };
  }
  return { design: result.design, ref };
}

/**
 * Split compartment `ref` with a board whose centre is `at` mm from its bottom (or left). The part below keeps the
 * compartment's id and the elements below the cut; the part above is new and takes the elements above it.
 * `lowerFresh`: the new compartment is the lower one (and the old content goes above).
 */
export function splitAt(design: Design, ref: DesignRef, along: SplitAxis, at: number, profile: CompanyProfile, opts: { lowerFresh?: boolean } = {}): EditResult {
  const { column, hit } = lookup(design, ref);
  const r = resolvedNodeOf(design, ref, profile);
  if (!column || !hit || !r || hit.node.split) return { design };
  const t = kindThickness(design, ref, "divider", r.carcassBoardId, profile);
  const total = along === "height" ? r.height : r.width;
  const lower = round1(at - t / 2);
  const upper = round1(total - lower - t);
  if (lower < 1 || upper < 1) return { design };
  const ids = nodeIds(column);
  const freshNode = freshId(ids, "sec");
  const node = hit.node;
  // Elements stay where they are, each in the part it is in (beside the new board when it was at its height); what has no
  // place of its own stays with the old content.
  const cut = lower + t / 2;
  const past = (e: Element) => isPastCut(e, r, along, cut) ?? !!opts.lowerFresh;
  const all = node.elements ?? [];
  const below = elementsInPlace(all.filter((e) => !past(e)), r, along, 0, lower - total);
  const above = elementsInPlace(all.filter(past), r, along, lower + t, 0);
  const withElements = (n: Compartment, list: Element[]): Compartment => (list.length ? { ...n, elements: list } : without(n, "elements"));
  const oldPart = { ...without(without(node, "front"), "size"), id: node.id };
  const fresh: Compartment = { id: freshNode };
  const first = opts.lowerFresh ? withElements(fresh, below) : withElements(oldPart, below);
  const second = opts.lowerFresh ? withElements(oldPart, above) : withElements(fresh, above);
  const children = [sizeOrDrop(first, lower), sizeOrDrop(second, undefined)];

  const parentAxis = hit.parent?.split?.along;
  if (hit.parent && parentAxis === along && !node.front) {
    // Flat: the two parts replace the compartment among its siblings. The other shared siblings keep their share; the
    // upper part stays shared when the compartment was the only shared one (it takes the rounding).
    const kids = hit.parent.split!.children;
    const onlyShared = node.size === undefined && kids.filter((k) => k.size === undefined).length === 1;
    const parts = [sizeOrDrop(children[0]!, lower), sizeOrDrop(children[1]!, onlyShared ? undefined : upper)];
    const next = withNode(design, { ...ref, nodeId: hit.parent.id }, (p) => ({
      ...p, split: { ...p.split!, children: [...kids.slice(0, hit.index), ...parts, ...kids.slice(hit.index + 1)] },
    }));
    const out = checked(next, design);
    return out === design ? { design } : { design: out, ref: { ...ref, nodeId: opts.lowerFresh ? freshNode : node.id } };
  }
  // Nested: the compartment becomes the parent (new id), keeping its size and front.
  const parentId = freshId(new Set([...ids, freshNode]), "sec");
  const replaced: Compartment = { id: parentId, split: { along, children } };
  if (node.size !== undefined) replaced.size = node.size;
  if (node.front) replaced.front = node.front;
  if (node.materials) replaced.materials = node.materials;
  if (node.handle) replaced.handle = node.handle;
  const next = withColumn(design, ref, (col) => ({ ...col, root: mapNode(col.root, node.id, () => replaced) }));
  const out = checked(next, design);
  return out === design ? { design } : { design: out, ref: { ...ref, nodeId: opts.lowerFresh ? freshNode : node.id } };
}

/**
 * Merge compartment `ref` with its next sibling: the board between them goes, the first keeps its id. The elements of
 * both stay where they are. When the parent is left with one child, the parent takes it over.
 */
export function merge(design: Design, ref: DesignRef, profile: CompanyProfile): Design {
  const { hit } = lookup(design, ref);
  if (!hit?.parent) return design;
  const parentRef = { ...ref, nodeId: hit.parent.id };
  const parent = resolvedNodeOf(design, parentRef, profile);
  if (!parent?.split) return design;
  const i = hit.index;
  const kids = hit.parent.split!.children;
  if (i >= kids.length - 1) return design;
  const a = kids[i]!;
  const b = kids[i + 1]!;
  if (a.split || b.split) return design;
  const along = parent.split.along;
  const sizes = parent.split.children.map((c) => (along === "height" ? c.height : c.width));
  const t = parent.split.thickness;
  const offset = sizes[i]! + t;
  const [ra, rb] = [parent.split.children[i]!, parent.split.children[i + 1]!];
  const moved = elementsInPlace(b.elements ?? [], rb, along, -offset, 0).map((e) => {
    const id = elementIds(a).has(e.id) ? freshId(new Set([...elementIds(a), ...elementIds(b)]), ID_PREFIX[e.type]) : e.id;
    return { ...e, id } as Element;
  });
  const elements = [...elementsInPlace(a.elements ?? [], ra, along, 0, t + sizes[i + 1]!), ...moved];
  let merged: Compartment = { ...a, ...(elements.length ? { elements } : {}) };
  if (!merged.front && b.front) merged.front = b.front;
  const combined = round1(sizes[i]! + t + sizes[i + 1]!);
  const rest = [...kids.slice(0, i), ...kids.slice(i + 2)];
  const sharedRest = rest.some((k) => k.size === undefined);
  merged = sizeOrDrop(merged, a.size === undefined && b.size === undefined && !sharedRest ? undefined : combined);
  if (rest.length === 0) {
    // The parent takes over the single child: its content, its front if it has none.
    const next = withNode(design, parentRef, (p) => {
      const out: Compartment = { ...without(p, "split"), ...(merged.elements ? { elements: merged.elements } : {}) };
      if (!out.front && merged.front) out.front = merged.front;
      return out;
    });
    return checked(next, design);
  }
  const next = withNode(design, parentRef, (p) => ({
    ...p, split: { ...p.split!, children: [...kids.slice(0, i), merged, ...kids.slice(i + 2)] },
  }));
  return checked(next, design);
}

/**
 * Set the clear size of compartment `ref` along its parent's split (its height in a height split, its width in a width
 * split) to `size` mm: the board after it moves, or the board before it for the last child, so only its neighbour
 * changes. Returns the design unchanged when the size does not fit or the compartment is a column's root.
 */
export function setNodeSize(design: Design, ref: DesignRef, size: number, profile: CompanyProfile): Design {
  const { hit } = lookup(design, ref);
  if (!hit?.parent) return design;
  const parent = resolvedNodeOf(design, { ...ref, nodeId: hit.parent.id }, profile);
  const child = parent?.split?.children[hit.index];
  if (!parent?.split || !child) return design;
  const current = parent.split.along === "height" ? child.height : child.width;
  const delta = round1(size - current);
  if (delta === 0) return design;
  const kids = hit.parent.split!.children;
  if (hit.index < kids.length - 1) return nudge(design, ref, delta, profile);
  return nudge(design, { ...ref, nodeId: kids[hit.index - 1]!.id }, -delta, profile);
}

/* Fronts and spans ------------------------------------------------------------------------------- */

/** Put a front on compartment `ref` (fronts inside it are removed), or remove it with `undefined`. */
export function setFront(design: Design, ref: DesignRef, front: Front | undefined): Design {
  const { hit } = lookup(design, ref);
  if (!hit) return design;
  if (!front) return withNode(design, ref, (n) => without(n, "front"));
  if (hit.ancestors.some((a) => a.front)) return design;
  const clear = (n: Compartment): Compartment => {
    const out = n.front ? without(n, "front") : n;
    return out.split ? { ...out, split: { ...out.split, children: out.split.children.map(clear) } } : out;
  };
  return withNode(design, ref, (n) => ({ ...clear(n), front }));
}

/**
 * The slots a front on compartment `ref` covers among its parent's children: [first, last]. A front on a wrapper
 * compartment (split along its parent's axis, as `setSpan` makes them) covers the wrapper's children.
 */
export function frontSpan(design: Design, ref: DesignRef): { parent: string; first: number; last: number; slots: number } | null {
  const { hit } = lookup(design, ref);
  if (!hit?.node.front) return null;
  const n = hit.node;
  const p = hit.parent;
  if (!p) return n.split ? { parent: n.id, first: 0, last: n.split.children.length - 1, slots: n.split.children.length } : null;
  const kids = p.split!.children;
  const flat = kids.flatMap((k) => (k === n && n.split?.along === p.split!.along ? n.split.children : [k]));
  const first = kids.slice(0, hit.index).length;
  const span = n.split?.along === p.split!.along ? n.split.children.length : 1;
  return { parent: p.id, first, last: first + span - 1, slots: flat.length };
}

/**
 * Make the front on compartment `ref` cover slots `first` to `last` of its parent (indices as `frontSpan` gives them):
 * the door edge grips of the editor. Slots are wrapped into a new compartment when the front covers some but not all.
 * Returns the compartment that now holds the front.
 */
export function setSpan(design: Design, ref: DesignRef, first: number, last: number, profile: CompanyProfile): EditResult {
  const { hit } = lookup(design, ref);
  const span = frontSpan(design, ref);
  if (!hit?.node.front || !span) return { design };
  const front = hit.node.front;
  const parentRef = { ...ref, nodeId: span.parent };
  const parent = resolvedNodeOf(design, parentRef, profile);
  const decl = lookup(design, parentRef).hit?.node;
  if (!parent?.split || !decl?.split) return { design };
  const a = Math.max(0, Math.min(first, last));
  const b = Math.min(span.slots - 1, Math.max(first, last));
  // Flatten: the slots as a flat list, with resolved sizes for every slot that leaves a wrapper.
  const along = decl.split.along;
  const size = (r: ResolvedNode) => (along === "height" ? r.height : r.width);
  const slots: Compartment[] = [];
  const slotSizes: number[] = [];
  decl.split.children.forEach((k, i) => {
    const rk = parent.split!.children[i]!;
    const isWrapper = k.id === hit.node.id && hit.parent && k.split?.along === along;
    if (isWrapper) {
      k.split!.children.forEach((g, j) => {
        slots.push(sizeOrDrop(g, size(rk.split!.children[j]!)));
        slotSizes.push(size(rk.split!.children[j]!));
      });
    } else {
      slots.push(k.id === hit.node.id ? without(k, "front") : k);
      slotSizes.push(size(rk));
    }
  });
  if (decl === hit.node) {
    // The front is on the parent itself (it covers every slot).
    if (a === 0 && b === slots.length - 1) return { design, ref };
  }
  const t = parent.split.thickness;
  const column = lookup(design, ref).column!;
  let children: Compartment[];
  let holder: string;
  if (a === b) {
    holder = slots[a]!.id;
    children = slots.map((s, i) => (i === a ? { ...s, front } : s));
  } else if (a === 0 && b === slots.length - 1) {
    holder = decl.id;
    children = slots;
  } else {
    holder = freshId(nodeIds(column), "sec");
    const inner = slots.slice(a, b + 1);
    const total = round1(slotSizes.slice(a, b + 1).reduce((s, v) => s + v, 0) + (inner.length - 1) * t);
    const wrapper: Compartment = { id: holder, size: total, front, split: { along, children: inner } };
    children = [...slots.slice(0, a), wrapper, ...slots.slice(b + 1)];
  }
  const next = withNode(design, parentRef, (p) => {
    const out: Compartment = { ...p, split: { ...p.split!, children } };
    if (holder === p.id) out.front = front;
    else if (p.id === hit.node.id) delete out.front;
    return out;
  });
  const out = checked(next, design);
  return out === design ? { design } : { design: out, ref: { cabinetId: ref.cabinetId, columnId: ref.columnId!, nodeId: holder, front: true } };
}

/* Columns and widths ----------------------------------------------------------------------------- */

/**
 * Set the clear width of column `ref` and take the difference from the others: all of them in proportion to their
 * width, or only the last one (the one before it when the column is the last). The cabinet keeps its width.
 */
export function setColumnWidth(design: Design, ref: DesignRef, width: number, policy: Redistribution, profile: CompanyProfile): Design {
  const cab = resolvedCabinetOf(design, ref.cabinetId, profile);
  const j = cab?.columns.findIndex((c) => c.id === ref.columnId) ?? -1;
  if (!cab || j < 0 || cab.columns.length < 2) return design;
  const widths = cab.columns.map((c) => c.width);
  const delta = width - widths[j]!;
  const n = widths.length;
  const absorber = j === n - 1 ? n - 2 : n - 1;
  const othersTotal = widths.reduce((s, w, i) => (i === j ? s : s + w), 0);
  const next = widths.map((w, i) => {
    if (i === j) return round1(width);
    if (policy === "last") return i === absorber ? w - delta : w;
    return round1(w - (delta * w) / othersTotal);
  });
  if (next.some((w) => w < 1)) return design;
  return withCabinet(design, ref.cabinetId, (c) => ({
    ...c, columns: c.columns.map((col, i) => (i === absorber ? without(col, "width") : { ...col, width: next[i]! })),
  }));
}

/** Set a cabinet's outside width; the columns share the change in proportion, or the last column takes it all. */
export function setCabinetWidth(design: Design, cabinetId: string, width: number, policy: Redistribution, profile: CompanyProfile): Design {
  const cab = resolvedCabinetOf(design, cabinetId, profile);
  if (!cab) return design;
  const widths = cab.columns.map((c) => c.width);
  const inner = widths.reduce((s, w) => s + w, 0);
  const delta = width - cab.width;
  const n = widths.length;
  const next = widths.map((w, i) => (policy === "last" ? (i === n - 1 ? w + delta : w) : round1(w + (delta * w) / inner)));
  if (next.some((w) => w < 1)) return design;
  return withCabinet(design, cabinetId, (c) => ({
    ...c, width: round1(width),
    columns: c.columns.map((col, i) => (i === n - 1 ? without(col, "width") : { ...col, width: next[i]! })),
  }));
}

/** Equal column widths: every width shared. */
export function equaliseColumns(design: Design, cabinetId: string): Design {
  return withCabinet(design, cabinetId, (c) => ({ ...c, columns: c.columns.map((col) => without(col, "width")) }));
}

/** Move upright `index` (1 = between the first two columns) by `delta` mm: the column left of it grows. Boards stay. */
export function nudgeUpright(design: Design, cabinetId: string, index: number, delta: number, profile: CompanyProfile): Design {
  const cab = resolvedCabinetOf(design, cabinetId, profile);
  if (!cab || index < 1 || index >= cab.columns.length) return design;
  const widths = cab.columns.map((c) => c.width);
  if (widths[index - 1]! + delta < 1 || widths[index]! - delta < 1) return design;
  const [ra, rb] = [cab.columns[index - 1]!.root, cab.columns[index]!.root];
  const by = Math.min(widths[index]! - leastSize(rb, "width", "start"), Math.max(leastSize(ra, "width", "end") - widths[index - 1]!, delta));
  const a = round1(widths[index - 1]! + by);
  const b = round1(widths[index]! - by);
  const decl = design.cabinets.find((c) => c.id === cabinetId)!;
  const shared = decl.columns.map((c, i) => (c.width === undefined && i !== index - 1 && i !== index ? i : -1)).filter((i) => i >= 0);
  return withCabinet(design, cabinetId, (c) => ({
    ...c,
    columns: c.columns.map((col, i) => {
      if (i === index - 1) return { ...col, root: contentsInPlace(col.root, ra, "width", 0, by), width: a };
      if (i === index) col = { ...col, root: contentsInPlace(col.root, rb, "width", by, 0) };
      if (i === index) return shared.length === 0 && i === c.columns.length - 1 ? without(col, "width") : { ...col, width: b };
      return shared.length === 1 && i === shared[0] ? col : col.width === undefined ? { ...col, width: widths[i]! } : col;
    }),
  }));
}

/**
 * The outside height or depth of a column (a column lower or shallower than the cabinet), at most the cabinet's.
 * The cabinet stays as high and deep as its tallest and deepest column: columns of that size keep no size of their own,
 * so lowering the last full-height column lowers the cabinet. Other columns keep their size.
 */
export function setColumnSize(design: Design, ref: Pick<DesignRef, "cabinetId" | "columnId">, axis: "height" | "depth", value: number): Design {
  const decl = design.cabinets.find((c) => c.id === ref.cabinetId);
  if (!decl || !decl.columns.some((c) => c.id === ref.columnId) || !(value > 0)) return design;
  const v = Math.min(round1(value), decl[axis]);
  const sizes = decl.columns.map((col) => (col.id === ref.columnId ? v : Math.min(col[axis] ?? decl[axis], decl[axis])));
  const top = Math.max(...sizes);
  return withCabinet(design, ref.cabinetId, (c) => ({
    ...c, [axis]: top,
    columns: c.columns.map((col, i) => (sizes[i]! >= top ? without(col, axis) : { ...col, [axis]: sizes[i]! })),
  }));
}

/**
 * The cabinet's outside height or depth. Columns of their own size keep it, unless it is no longer smaller than the
 * cabinet's: they then take the cabinet's.
 */
export function setCabinetSize(design: Design, cabinetId: string, axis: "height" | "depth", value: number): Design {
  if (!(value > 0)) return design;
  const v = round1(value);
  return withCabinet(design, cabinetId, (c) => {
    const out: Cabinet = {
      ...c, [axis]: v,
      columns: c.columns.map((col) => (col[axis] !== undefined && col[axis]! >= v ? without(col, axis) : col)),
    };
    // A sloped top whose low side is no longer lower than the cabinet levels out.
    if (axis === "height" && c.top?.slope && c.top.slope.height >= v) return withTop(out, without(c.top, "slope"));
    // Rounded corners stay within the sides (the base as the design gives it).
    const inside = axis === "height" ? v - (c.base?.kind === "none" ? 0 : c.base?.height ?? 0) : v;
    return depthCornersFit(axis === "height" && c.corners ? cornersFitHeight(out, inside) : out, axis, inside);
  });
}

/**
 * Gives a kind of piece of a cabinet its own thickness (board-thickness.ts), or with undefined the workshop's back. The
 * other boards stay where they are in the cabinet: the contents of each column keep their place when its bottom, top or
 * sides move, and columns of a given width keep it (the last one gives way when every column has one).
 */
export function setCabinetThickness(design: Design, cabinetId: string, kind: ThicknessKind, mm: number | undefined, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  const before = resolvedCabinetOf(design, cabinetId, profile);
  if (!decl || !before || (mm !== undefined && !(mm > 0))) return design;
  const value = mm === undefined ? undefined : round1(mm);
  if (decl.thicknesses?.[kind] === value) return design;
  const thicknesses: Thicknesses = { ...decl.thicknesses };
  if (value === undefined) delete thicknesses[kind];
  else thicknesses[kind] = value;
  const plain = Object.keys(thicknesses).length ? { ...decl, thicknesses } : without(decl, "thicknesses");
  let next = withCabinet(design, cabinetId, () => plain);
  const after = resolvedCabinetOf(next, cabinetId, profile);
  if (!after) return design;
  // Columns of a given width keep it: the last one takes what the sides or uprights gave or took.
  const inner = (c: ResolvedCabinet) => c.width - 2 * c.thickness - (c.columns.length - 1) * carcassThickness(c, "upright");
  const diff = round1(inner(after) - inner(before));
  if (diff !== 0 && plain.columns.every((col) => col.width !== undefined)) {
    const last = plain.columns.length - 1;
    next = withCabinet(next, cabinetId, (c) => ({ ...c, columns: c.columns.map((col, i) => (i === last ? { ...col, width: round1(col.width! + diff) } : col)) }));
  }
  const settled = resolvedCabinetOf(next, cabinetId, profile);
  if (!settled) return design;
  // Each column's contents where they were: its floor, top and sides may have moved.
  return withCabinet(next, cabinetId, (c) => ({
    ...c,
    columns: c.columns.map((col, i) => {
      const a = before.columns[i]?.root;
      const b = settled.columns[i]?.root;
      if (!a || !b) return col;
      const up = contentsInPlace(col.root, a, "height", round1(b.z - a.z), round1(b.z + b.height - a.z - a.height));
      return { ...col, root: contentsInPlace(up, a, "width", round1(b.x - a.x), round1(b.x + b.width - a.x - a.width)) };
    }),
  }));
}

/** A cabinet with `top`, or without one when it is the default (a level board between the sides). */
function withTop(c: Cabinet, top: NonNullable<Cabinet["top"]>): Cabinet {
  const plain = top.kind === "board" && top.overhang === undefined && top.slope === undefined && top.plan === undefined;
  return plain ? without(c, "top") : { ...c, top };
}

/**
 * Slope the cabinet's top (shaped-units): its `low` side down to `height` (outside, from the floor), kept within
 * `slopeHeightRange`; or level it (null). A sloped top needs a top between the sides (or none) and columns of the
 * cabinet's size: the checks refuse the other combinations, the editor does not offer them.
 */
export function setTopSlope(design: Design, cabinetId: string, slope: TopSlope | null, profile: CompanyProfile): Design {
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!decl) return design;
  const top: NonNullable<Cabinet["top"]> = { ...(decl.top ?? { kind: "board" }) };
  if (!slope) {
    if (!top.slope) return design;
    delete top.slope;
  } else {
    const range = slopeHeightRange(design, cabinetId, profile);
    if (range.max <= 0 || range.min > range.max) return design;
    top.slope = { low: slope.low, height: Math.min(range.max, Math.max(range.min, round1(slope.height))) };
  }
  return withCabinet(design, cabinetId, (c) => withTop(c, top));
}

/**
 * The "+" on an upright: split the column right of upright `index` (0 = the left side) into two equal columns. The new
 * column is empty; the others keep their widths.
 */
export function addColumnAt(design: Design, cabinetId: string, index: number, profile: CompanyProfile): EditResult {
  const cab = resolvedCabinetOf(design, cabinetId, profile);
  const decl = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab || !decl || index < 0 || index >= cab.columns.length) return { design };
  const w = cab.columns[index]!.width;
  const tu = carcassThickness(cab, "upright");
  const a = round1((w - tu) / 2);
  const b = round1(w - tu - a);
  if (a < 1 || b < 1) return { design };
  const id = freshId(new Set(decl.columns.map((c) => c.id)), "col");
  const added: Column = { id, width: b, root: { id: "sec0" } };
  // The new column is as high and deep as the one it is split from.
  const from = decl.columns[index]!;
  if (from.height !== undefined) added.height = from.height;
  if (from.depth !== undefined) added.depth = from.depth;
  const next = withCabinet(design, cabinetId, (c) => ({
    ...c,
    columns: [...c.columns.slice(0, index), { ...c.columns[index]!, width: a }, added, ...c.columns.slice(index + 1)],
  }));
  return { design: next, ref: { cabinetId, columnId: id } };
}

/* Cabinets --------------------------------------------------------------------------------------- */

/** First free cabinet id `c1`, `c2`… */
export function nextCabinetId(design: Pick<Design, "cabinets">): string {
  const used = new Set(design.cabinets.map((c) => c.id));
  let n = 1;
  while (used.has(`c${n}`)) n++;
  return `c${n}`;
}

/**
 * Add a cabinet from a template after cabinet `after` (at the end when omitted). `options.glass: false` (a profile
 * without a glass board) builds the template's glass shelves and doors from boards.
 */
export function addCabinetFromTemplate(design: Design, template: TemplateId, after?: string, name?: string, options: TemplateOptions = {}): EditResult {
  const cabinet = templateCabinet(template, nextCabinetId(design), name, options);
  const i = after === undefined ? design.cabinets.length : design.cabinets.findIndex((c) => c.id === after) + 1;
  const cabinets = [...design.cabinets];
  cabinets.splice(i <= 0 ? design.cabinets.length : i, 0, cabinet);
  return { design: { ...design, cabinets }, ref: { cabinetId: cabinet.id } };
}

/**
 * Mirror a cabinet left to right: columns and width splits in reverse order, left and right hinges swapped, fillers,
 * overhangs and side cut-outs swapped, cut-outs in the back, top and bottom measured from the other side. Ids stay, so
 * mirroring twice gives the same design.
 */
export function mirrorCabinet(design: Design, cabinetId: string, profile: CompanyProfile): Design {
  const resolved = resolvedCabinetOf(design, cabinetId, profile);
  if (!resolved) return design;
  const widths = new Map<string, number>();
  for (const col of resolved.columns) for (const n of resolvedNodes(col.root)) widths.set(n.path, n.width);
  const swapKind = (k: Front["kind"]): Front["kind"] => (k === "hinged_left" ? "hinged_right" : k === "hinged_right" ? "hinged_left" : k);
  const node = (n: Compartment, path: string): Compartment => {
    const out: Compartment = { ...n };
    if (out.front) out.front = { ...out.front, kind: swapKind(out.front.kind) };
    if (out.elements) {
      const w = widths.get(path) ?? 0;
      out.elements = out.elements.map((e) => {
        if (e.type !== "cutout") return e;
        if (e.panel === "left" || e.panel === "right") return { ...e, panel: e.panel === "left" ? "right" : "left" };
        return { ...e, u: round1(w - e.u) };
      });
    }
    if (out.split) {
      const children = out.split.children.map((c) => node(c, `${path.split("/").slice(0, 2).join("/")}/${c.id}`));
      out.split = { ...out.split, children: out.split.along === "width" ? [...children].reverse() : children };
    }
    return out;
  };
  const mirrored = withCabinet(design, cabinetId, (c) => {
    const out: Cabinet = { ...c, columns: [...c.columns].reverse().map((col) => ({ ...col, root: node(col.root, `${c.id}/${col.id}/${col.root.id}`) })) };
    if (c.top?.overhang) {
      const o = { ...c.top.overhang };
      delete o.left;
      delete o.right;
      if (c.top.overhang.right !== undefined) o.left = c.top.overhang.right;
      if (c.top.overhang.left !== undefined) o.right = c.top.overhang.left;
      out.top = { ...c.top, overhang: o };
    }
    if (c.turned) out.turned = mirrorPieces(c.turned, c.columns.length - 1);
    if (c.finishes) out.finishes = mirrorPieces(c.finishes, c.columns.length - 1);
    if (c.edges) out.edges = mirrorPieces(c.edges, c.columns.length - 1).map(mirrorEdges);
    if (c.removed) {
      // A run is named after its first column: mirrored, its last one.
      const runs = new Map(columnRuns(resolved).map((r) => [String(r.first), c.columns.length - 1 - r.last]));
      out.removed = c.removed.map((b) => b.replace(/^side([LR])$/, (_, s) => `side${s === "L" ? "R" : "L"}`)
        .replace(/^(top|bottom|back)(\d+)$/, (all, kind, n) => (runs.has(n) ? `${kind}${runs.get(n)}` : all))).sort();
    }
    if (c.top?.slope) out.top = { ...(out.top ?? c.top), slope: { ...c.top.slope, low: c.top.slope.low === "left" ? "right" : "left" } };
    if (c.top?.plan) out.top = { ...(out.top ?? c.top), plan: mirroredPlan(c.top.plan) };
    if (c.corners) out.corners = mirroredCorners(c.corners);
    if (c.planCorners) out.planCorners = mirroredPlan(c.planCorners);
    return out;
  });
  // Its fillers change sides.
  if (!design.trims?.some((t) => t.kind === "filler" && t.cabinet === cabinetId)) return mirrored;
  return { ...mirrored, trims: design.trims.map((t) => (t.kind === "filler" && t.cabinet === cabinetId ? { ...t, side: t.side === "left" ? "right" : "left" } : t)) };
}

/* Pieces of the unit ----------------------------------------------------------------------------- */

const withTrims = (design: Design, trims: Trim[]): Design => {
  if (trims.length) return { ...design, trims };
  const { trims: _, ...rest } = design;
  return rest;
};

/** The design with trim `id` changed by `patch` (unchanged when there is no such trim). */
export function updateTrim(design: Design, id: string, patch: Partial<Omit<FasciaTrim, "id" | "kind">> | Partial<Omit<FillerTrim, "id" | "kind">> | Patch<Omit<WorktopTrim, "id" | "kind">>): Design {
  if (!design.trims?.some((t) => t.id === id)) return design;
  return withTrims(design, design.trims.map((t) => {
    if (t.id !== id) return t;
    const next = { ...t, ...patch } as Trim;
    for (const k of Object.keys(next) as (keyof Trim)[]) if (next[k] === undefined) delete next[k];
    // A fascia ending where it starts has no `to`.
    if (next.kind === "fascia" && (next.to === undefined || next.to === next.from)) delete next.to;
    return next;
  }));
}

/**
 * Gives a piece of the unit (a fascia, a filler, a worktop or a plinth front board, by its id) a board of its own, or
 * with undefined back its usual one. Its own finish stays. The design itself when nothing changes.
 */
export function setUnitPieceBoard(design: Design, trimId: string, boardId: string | undefined): Design {
  const material = boardId ? { boardId } : undefined;
  const plinth = plinthCabinet(trimId);
  if (plinth !== null) {
    const cab = design.cabinets.find((c) => c.id === plinth);
    if (!cab || cab.base?.material?.boardId === boardId) return design;
    const { material: _, ...rest } = cab.base ?? { kind: "plinth" as const };
    return withCabinet(design, plinth, (c) => ({ ...c, base: { ...rest, ...(material ? { material } : {}) } }));
  }
  const trim = design.trims?.find((t) => t.id === trimId);
  if (!trim || trim.material?.boardId === boardId) return design;
  return updateTrim(design, trimId, { material });
}

/**
 * The board of a piece of the unit as built (`cabinets`: the resolved ones), its usual board (the front board of its
 * cabinet, the carcass board for a plinth) and whether it has one of its own. Null for an unknown piece.
 */
export function unitPieceBoard(design: Design, cabinets: readonly ResolvedCabinet[], trimId: string): { boardId: string; usual: string; own: boolean } | null {
  const of = (id: string | undefined) => cabinets.find((c) => c.id === id);
  const plinth = plinthCabinet(trimId);
  if (plinth !== null) {
    const c = of(plinth);
    const own = design.cabinets.find((x) => x.id === plinth)?.base?.material?.boardId;
    return c ? { boardId: own ?? c.carcassBoardId, usual: c.carcassBoardId, own: own !== undefined } : null;
  }
  const t = design.trims?.find((x) => x.id === trimId);
  if (!t) return null;
  const c = of(t.kind === "fascia" ? t.from : t.kind === "worktop" ? t.cabinets[0] : t.cabinet);
  if (!c) return null;
  return { boardId: t.material?.boardId ?? c.frontBoardId, usual: c.frontBoardId, own: t.material !== undefined };
}

/** The design with a new trim (its id made unique from `base`); returns the id given. */
export function addTrim(design: Design, trim: DistributiveOmit<Trim, "id">, base: string = trim.kind): { design: Design; id: string } {
  const id = freeTrimId(design, base);
  return { design: withTrims(design, [...(design.trims ?? []), { ...trim, id } as Trim]), id };
}

/** The design without trim `id`. */
export function removeTrim(design: Design, id: string): Design {
  if (!design.trims?.some((t) => t.id === id)) return design;
  return withTrims(design, design.trims.filter((t) => t.id !== id));
}

/** The filler beside a cabinet set to `width` mm (added when missing), or removed with 0. */
export function setFiller(design: Design, cabinetId: string, side: "left" | "right", width: number): Design {
  const f = fillerOf(design, cabinetId, side);
  if (width <= 0) return f ? removeTrim(design, f.id) : design;
  if (f) return f.width === width ? design : updateTrim(design, f.id, { width });
  return addTrim(design, { kind: "filler", cabinet: cabinetId, side, width }, "filler").design;
}

const changedTrims = (design: Design, trims: readonly Trim[]): Design => (trims === design.trims || !design.trims ? design : withTrims(design, [...trims]));

/** Fascia or worktop `id` from cabinet `from` to cabinet `to` of its run (`trimRun`); a worktop takes the cabinets of another one it reaches. */
export const setTrimRun = (design: Design, id: string, from: string, to: string): Design => changedTrims(design, trimsWithRun(design, id, from, to));

/** Fascia or worktop `id` cut in two after cabinet `after`. */
export const splitTrim = (design: Design, id: string, after: string): Design => changedTrims(design, trimsSplit(design, id, after));

/** Fascia or worktop `id` made one with the piece beside it, at its right. */
export const joinTrim = (design: Design, id: string): Design => changedTrims(design, trimsJoined(design, id));

/** A worktop over cabinet `cabinetId` and the cabinets beside it on its top line that have none. Null id when there is no place. */
export function addWorktop(design: Design, cabinetId: string, spec: Partial<Pick<WorktopTrim, "thickness" | "overhang" | "material">> = {}): { design: Design; id: string | null } {
  const run = freeRun(design, cabinetId, "worktop");
  if (!run.length) return { design, id: null };
  return addTrim(design, { kind: "worktop", cabinets: design.cabinets.map((c) => c.id).filter((id) => run.includes(id)), ...spec }, "worktop");
}

/** A fascia over cabinet `cabinetId` and the cabinets beside it on its top line that have none. Null id when there is no place. */
export function addFascia(design: Design, cabinetId: string, height: number): { design: Design; id: string | null } {
  const run = freeRun(design, cabinetId, "fascia");
  if (!run.length) return { design, id: null };
  const to = run[run.length - 1]!;
  return addTrim(design, { kind: "fascia", from: run[0]!, ...(to === run[0] ? {} : { to }), height }, "fascia");
}

type Patch<T> = { [K in keyof T]?: T[K] | undefined };
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/* Materials and handles -------------------------------------------------------------------------- */

const DECOR_SLOTS: MaterialSlot[] = ["carcass", "shelf", "front"];

/** Every place in a cabinet that can set `slot`, cleared, or rewritten by `keep` (undefined clears it). */
function clearSlot(cab: Cabinet, slots: readonly MaterialSlot[], keep: (m: MaterialRef) => MaterialRef | undefined = () => undefined): Cabinet {
  const own = <T extends object>(o: T, key: string & keyof T): T => {
    const m = keep(o[key] as MaterialRef);
    return m ? { ...o, [key]: m } : without(o, key as never);
  };
  const clearMaterials = <T extends { materials?: Cabinet["materials"] }>(o: T): T => {
    if (!o.materials) return o;
    const m = { ...o.materials };
    for (const s of slots) {
      const kept = m[s] && keep(m[s]);
      if (kept) m[s] = kept;
      else delete m[s];
    }
    return Object.keys(m).length ? { ...o, materials: m } : without(o, "materials");
  };
  const node = (n: Compartment): Compartment => {
    let out = clearMaterials(n);
    if (out.front?.material && slots.includes(frontSlot(out.front))) out = { ...out, front: own(out.front, "material") };
    if (out.split?.divider && slots.includes("carcass")) out = { ...out, split: own(out.split, "divider") };
    if (out.elements) {
      out = {
        ...out,
        elements: out.elements.map((e) => {
          let next = e;
          if ("material" in next && next.material && slots.includes(elementSlot(next))) next = own(next, "material" as never);
          if (next.type === "drawers" && next.boxMaterial && slots.includes("drawerBox")) next = own(next, "boxMaterial");
          return next;
        }),
      };
    }
    return out.split ? { ...out, split: { ...out.split, children: out.split.children.map(node) } } : out;
  };
  return clearMaterials({ ...cab, columns: cab.columns.map((col) => clearMaterials({ ...col, root: node(col.root) })) });
}

/**
 * Set (or with `undefined` remove) the material of what `ref` names, for one of three scopes:
 * - `element`: that element, front, compartment, column or cabinet only;
 * - `type`: every element of the same kind in the cabinet (the cabinet's slot is set, the others' own values cleared);
 * - `cabinet`: the whole cabinet's decor (carcass, shelves and fronts; glass, backs and drawer boxes keep theirs unless
 *   the target is one of them).
 * `slot` defaults to the target's own slot (`carcass` for compartments, columns and cabinets). The pieces it covers lose
 * the finish of their own. To change only the board or only the texture: `setPanel`, `setTexture`.
 */
export function setMaterial(design: Design, ref: DesignRef, material: MaterialRef | undefined, scope: ApplyScope, slot?: MaterialSlot): Design {
  const s = slot ?? slotOfRef(design, ref);
  return putMaterial(clearPieces(design, ref, scope, s), ref, material, scope, s);
}

const slotsFor = (scope: ApplyScope, s: MaterialSlot): MaterialSlot[] => (scope === "cabinet" && DECOR_SLOTS.includes(s) ? DECOR_SLOTS : [s]);

/** Boards lying left to right: their ends (`width1` left, `width2` right, as a top's overhangs) change sides in a mirror. */
const LYING: ReadonlySet<string> = new Set(["top", "bottom", "fixed_shelf", "adjustable_shelf", "pullout_shelf", "plinth"]);
function mirrorEdges(e: PieceEdges): PieceEdges {
  if (!LYING.has(e.role)) return e;
  const { width1, width2, ...rest } = e.edges;
  return { ...e, edges: { ...rest, ...(width2 !== undefined ? { width1: width2 } : {}), ...(width1 !== undefined ? { width2: width1 } : {}) } };
}

/** The design without the finishes of the single pieces that a choice on `ref` covers. */
function clearPieces(design: Design, ref: DesignRef, scope: ApplyScope, s: MaterialSlot): Design {
  const slots = slotsFor(scope, s);
  const whole = scope !== "element" || ref.columnId === undefined;
  const covers = (p: PieceRef): boolean => {
    if (!slots.includes(slotOfRole(p.role))) return false;
    const at = pieceCarrier(design, p.source);
    if (whole || !at) return at?.cabinetId === ref.cabinetId;
    return at.columnId === ref.columnId && at.cabinetId === ref.cabinetId && (ref.nodeId === undefined || under(design, ref, at))
      && (ref.elementId === undefined || at.elementId === ref.elementId) && (!ref.front || !!at.front);
  };
  const covered = finishedPieces(design).filter(covers);
  return covered.length ? setPieceFinish(design, covered, undefined) : design;
}

/** `at` is in the compartment of `ref`, or in one of its children. */
function under(design: Design, ref: DesignRef, at: DesignRef): boolean {
  const { hit } = lookup(design, at);
  return at.nodeId === ref.nodeId || !!hit?.ancestors.some((n) => n.id === ref.nodeId);
}

/**
 * Change only the board, for the same scopes: every texture stays, those of the elements under it and of single pieces
 * too.
 */
export function setPanel(design: Design, ref: DesignRef, boardId: string, scope: ApplyScope, profile: Pick<CompanyProfile, "construction" | "boards">, slot?: MaterialSlot): Design {
  const s = slot ?? slotOfRef(design, ref);
  const put = (f: Finish | undefined): MaterialRef => (f ? { boardId, finish: f } : { boardId });
  if (scope === "element") return putMaterial(design, ref, put(resolveMaterial(design, ref, profile, s)?.finish), scope, s);
  const cab = { cabinetId: ref.cabinetId };
  return putSlots(design, ref.cabinetId, slotsFor(scope, s), (x) => put(resolveMaterial(design, cab, profile, x)?.finish), (m) => (m.finish ? put(m.finish) : undefined));
}

/**
 * Change only the texture (the finish), for the same scopes; undefined: back to the board's own. Every board stays. The
 * single pieces it covers take it too.
 */
export function setTexture(design: Design, ref: DesignRef, finish: Finish | undefined, scope: ApplyScope, profile: Pick<CompanyProfile, "construction" | "boards">, slot?: MaterialSlot): Design {
  const s = slot ?? slotOfRef(design, ref);
  const put = (boardId: string | undefined): MaterialRef | undefined => (boardId === undefined ? undefined : finish ? { boardId, finish } : { boardId });
  const cleared = clearPieces(design, ref, scope, s);
  if (scope === "element") {
    const m = put(resolveMaterial(design, ref, profile, s)?.boardId);
    return m ? putMaterial(cleared, ref, m, scope, s) : design;
  }
  const cab = { cabinetId: ref.cabinetId };
  const board = (x: MaterialSlot) => resolveMaterial(design, cab, profile, x)?.boardId;
  return putSlots(cleared, ref.cabinetId, slotsFor(scope, s), (x) => put(board(x)), (m) => put(m.boardId));
}

/** The cabinet's `slots` set to what `set` gives, and the own materials under it rewritten by `keep`. */
function putSlots(design: Design, cabinetId: string, slots: readonly MaterialSlot[], set: (s: MaterialSlot) => MaterialRef | undefined, keep: (m: MaterialRef) => MaterialRef | undefined): Design {
  return withCabinet(design, cabinetId, (c) => {
    const next = clearSlot(c, slots, keep);
    const materials = { ...next.materials };
    for (const x of slots) {
      const m = set(x);
      if (m) materials[x] = m;
    }
    return Object.keys(materials).length ? { ...next, materials } : without(next, "materials");
  });
}

function putMaterial(design: Design, ref: DesignRef, material: MaterialRef | undefined, scope: ApplyScope, s: MaterialSlot): Design {
  const { cabinet, column, hit, element } = lookup(design, ref);
  if (!cabinet) return design;
  if (scope !== "element") {
    const slots = slotsFor(scope, s);
    return withCabinet(design, cabinet.id, (c) => {
      const cleared = clearSlot(c, slots);
      if (!material) return cleared;
      const materials = { ...cleared.materials };
      for (const x of slots) materials[x] = material;
      return { ...cleared, materials };
    });
  }
  const setIn = <T extends { materials?: Cabinet["materials"] }>(o: T): T => {
    const materials = { ...o.materials };
    if (material) materials[s] = material;
    else delete materials[s];
    return Object.keys(materials).length ? { ...o, materials } : without(o, "materials");
  };
  if (element) {
    return withNode(design, ref, (n) => ({
      ...n,
      elements: (n.elements ?? []).map((e) => (e.id !== element.id ? e
        : e.type === "drawers" && s === "drawerBox" ? (material ? { ...e, boxMaterial: material } : without(e, "boxMaterial"))
        : material ? ({ ...e, material } as Element) : without(e, "material" as never))),
    }));
  }
  if (ref.front && hit?.node.front) {
    return withNode(design, ref, (n) => ({ ...n, front: material ? { ...n.front!, material } : without(n.front!, "material") }));
  }
  if (hit) return withNode(design, ref, setIn);
  if (column) return withColumn(design, ref, setIn);
  return withCabinet(design, cabinet.id, setIn);
}

/** What a handle belongs to: hinged doors, flaps or drawers (panels have none). */
type FrontFamily = "door" | "flap" | "drawers";
const familyOf = (f: Front): FrontFamily | null => (f.kind === "panel" ? null : f.kind === "lift_up" || f.kind === "drop_down" ? "flap" : "door");

/**
 * Set (or with `undefined` remove) the handle of a front or a drawers element: on that one (`element`), on every front
 * of the same family in the cabinet (`type`: doors, flaps or drawers), or for the whole cabinet (`cabinet`, which also
 * clears every handle set below it).
 */
export function setHandle(design: Design, ref: DesignRef, handle: HandleRef | undefined, scope: ApplyScope): Design {
  const { cabinet, hit, element } = lookup(design, ref);
  if (!cabinet) return design;
  const family: FrontFamily | null = element?.type === "drawers" ? "drawers" : ref.front && hit?.node.front ? familyOf(hit.node.front) : null;
  const put = <T extends { handle?: HandleRef }>(o: T): T => (handle ? { ...o, handle } : without(o, "handle"));
  if (scope === "element") {
    if (element?.type === "drawers") return withNode(design, ref, (n) => ({ ...n, elements: (n.elements ?? []).map((e) => (e.id === element.id ? put(e as Extract<Element, { type: "drawers" }>) : e)) }));
    if (ref.front && hit?.node.front) return withNode(design, ref, (n) => ({ ...n, front: put(n.front!) }));
    return design;
  }
  const node = (n: Compartment, all: boolean): Compartment => {
    let out = all && n.handle ? without(n, "handle") : n;
    if (out.front && (all || familyOf(out.front) === family)) out = { ...out, front: all ? without(out.front, "handle") : put(out.front) };
    if (out.elements && (all || family === "drawers")) {
      out = { ...out, elements: out.elements.map((e) => (e.type !== "drawers" ? e : all ? without(e, "handle") : put(e))) };
    }
    return out.split ? { ...out, split: { ...out.split, children: out.split.children.map((c) => node(c, all)) } } : out;
  };
  if (scope === "type") {
    if (!family) return design;
    return withCabinet(design, cabinet.id, (c) => ({ ...c, columns: c.columns.map((col) => ({ ...col, root: node(col.root, false) })) }));
  }
  return withCabinet(design, cabinet.id, (c) => put({ ...c, columns: c.columns.map((col) => without({ ...col, root: node(col.root, true) }, "handle")) }));
}

/* Depth position ---------------------------------------------------------------------------------- */

/**
 * Puts a cabinet front flush (its front on the furniture's front line), back flush (its back on the back line, the
 * deepest cabinet's) or set back by `setBack` mm. The choice is kept, so a depth change keeps it. A turned cabinet has a
 * place of its own and is left alone.
 */
export function setDepthPosition(design: Design, cabinetId: string, pos: DepthPosition): Design {
  const c = design.cabinets.find((x) => x.id === cabinetId);
  if (!c || c.placement?.rotation) return design;
  return withCabinet(design, cabinetId, (cab) => {
    const { depthPosition: _old, ...rest } = cab;
    // The stored distance gives way to the choice.
    const base: Cabinet = cab.placement ? { ...rest, placement: { ...cab.placement, y: 0 } } : rest;
    if (pos === "front") return base;
    return { ...base, depthPosition: pos === "back" ? "back" : { setBack: round1(Math.max(0, Math.min(2000, pos.setBack))) } };
  });
}

/** Every floor cabinet front flush or back flush (wall units and turned cabinets keep their place). */
export function alignDepths(design: Design, pos: "front" | "back"): Design {
  return design.cabinets.reduce((d, c) => ((c.placement?.z ?? 0) > 0 ? d : setDepthPosition(d, c.id, pos)), design);
}

/** Where a handle position applies: the `ApplyScope`s, or every cabinet of the design (`design`). */
export type HandleScope = ApplyScope | "design";

/** A handle with `offset` (or with `undefined`, without one); push to open and none have no position. */
export function withHandleOffset(h: HandleRef, offset: HandleOffset | undefined): HandleRef {
  if (h.kind !== "model" && h.kind !== "predrill") return h;
  const clean: HandleOffset = {};
  if (offset?.x) clean.x = round1(offset.x);
  if (offset?.z) clean.z = round1(offset.z);
  return clean.x !== undefined || clean.z !== undefined ? { ...h, offset: clean } : without(h, "offset");
}

/**
 * Move handles from their preset (`offset`, or with `undefined` back to it), keeping each one's model, style and
 * finish: on that front or drawers (`element`), on every front of the same family in the cabinet (`type`), on every
 * handle of the cabinet (`cabinet`) or of the design (`design`). In a cabinet or the design, every handle set at any
 * level gets the offset, and so does the top one (the cabinet's, or the design's default), set to the handle it
 * inherits when it has none: every front below then has it, and nothing else changes.
 */
export function setHandleOffset(design: Design, ref: DesignRef, offset: HandleOffset | undefined, scope: HandleScope, profile: Pick<CompanyProfile, "construction">): Design {
  const put = (h: HandleRef) => withHandleOffset(h, offset);
  const own = <T extends { handle?: HandleRef }>(o: T): T => (o.handle ? { ...o, handle: put(o.handle) } : o);
  const inherited = (d: Design): HandleRef => d.defaults?.handle ?? resolveHandleAlong([], profile).handle;
  const everyHandle = (n: Compartment): Compartment => {
    let out = own(n);
    if (out.front) out = { ...out, front: own(out.front) };
    if (out.elements) out = { ...out, elements: out.elements.map((e) => (e.type === "drawers" ? own(e) : e)) };
    return out.split ? { ...out, split: { ...out.split, children: out.split.children.map(everyHandle) } } : out;
  };
  const wholeCabinet = (d: Design, c: Cabinet): Cabinet => {
    const top = c.handle ?? (offset ? inherited(d) : undefined);
    const next = { ...c, columns: c.columns.map((col) => own({ ...col, root: everyHandle(col.root) })) };
    return top ? { ...next, handle: put(top) } : next;
  };
  if (scope === "design") {
    const top = design.defaults?.handle ?? (offset ? inherited(design) : undefined);
    const out = { ...design, cabinets: design.cabinets.map((c) => wholeCabinet(design, c)) };
    return top ? { ...out, defaults: { ...out.defaults, handle: put(top) } } : out;
  }
  const { cabinet, column, hit, element } = lookup(design, ref);
  if (!cabinet) return design;
  if (scope === "cabinet") return withCabinet(design, cabinet.id, (c) => wholeCabinet(design, c));
  /** The handle a front or drawers has now, moved. */
  const moved = (r: DesignRef) => {
    const h = resolveHandle(design, r, profile);
    return h ? put(h.handle) : undefined;
  };
  if (scope === "element") {
    const h = moved(ref);
    return h ? setHandle(design, ref, h, "element") : design;
  }
  const family: FrontFamily | null = element?.type === "drawers" ? "drawers" : ref.front && hit?.node.front ? familyOf(hit.node.front) : null;
  if (!family || !column) return design;
  let out = design;
  for (const col of cabinet.columns) {
    for (const n of nodesOf(col.root)) {
      const at = { cabinetId: cabinet.id, columnId: col.id, nodeId: n.id };
      if (family !== "drawers" && n.front && familyOf(n.front) === family) {
        const h = moved({ ...at, front: true });
        if (h) out = setHandle(out, { ...at, front: true }, h, "element");
      }
      if (family === "drawers") {
        for (const e of n.elements ?? []) {
          if (e.type !== "drawers") continue;
          const h = moved({ ...at, elementId: e.id });
          if (h) out = setHandle(out, { ...at, elementId: e.id }, h, "element");
        }
      }
    }
  }
  return out;
}

/* Helpers ---------------------------------------------------------------------------------------- */

/** The thickness of a new piece of `kind` cut from `boardId` in the cabinet of `ref` (board-thickness.ts). */
function kindThickness(design: Design, ref: { cabinetId: string }, kind: ThicknessKind, boardId: string, profile: CompanyProfile): number {
  const cab = design.cabinets.find((c) => c.id === ref.cabinetId);
  return thicknessFor(profile, cab, kind, profile.boards.find((b) => b.id === boardId)) ?? 0;
}

/** Every compartment of a cabinet with its column, for callers that list them. */
export function cabinetCompartments(cab: Cabinet): Array<{ column: Column; node: Compartment }> {
  return cab.columns.flatMap((column) => nodesOf(column.root).map((node) => ({ column, node })));
}

export { findNode };
