import type { Cabinet, Compartment, Design, Element } from "./design.ts";
import { nextCabinetId, resolvedNodeOf, updateNode, type EditResult } from "./edit.ts";
import { designStructureIssues, type ResolvedCabinet } from "./normalize.ts";
import { insertOnFloor, insertRaised, placeBeside, type PlaceRefusal } from "./place-cabinet.ts";
import type { CompanyProfile } from "./profile.ts";
import { freshId, lookup, nodeIds, type DesignRef } from "./tree.ts";
import { round1 } from "./units.ts";

/** What was copied: a cabinet, or a niche's content with the size it had. Plain data, good for any design. */
export type Clip =
  | { kind: "cabinet"; cabinet: Cabinet }
  | { kind: "niche"; content: Omit<Compartment, "id" | "size">; width: number; height: number };

export function copyCabinet(design: Design, cabinetId: string): Clip | null {
  const cabinet = design.cabinets.find((c) => c.id === cabinetId);
  return cabinet ? { kind: "cabinet", cabinet: cabinet } : null;
}

/** A niche's content: its shelves, drawers, divisions, and its own front. Null for an empty one. */
export function copyNiche(design: Design, ref: DesignRef, profile: CompanyProfile): Clip | null {
  const node = lookup(design, ref).hit?.node;
  const size = resolvedNodeOf(design, ref, profile);
  if (!node || !size) return null;
  const { id: _id, size: _size, ...content } = node;
  return content.split || content.elements?.length || content.front ? { kind: "niche", content, width: size.width, height: size.height } : null;
}

/**
 * Pastes a cabinet beside `target`: one from the floor in the row, on its right; a wall unit at the same height beside
 * another wall unit, else above the cabinet.
 */
export function pasteCabinet(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, target: string, clip: Extract<Clip, { kind: "cabinet" }>, name?: string): EditResult & { refused?: PlaceRefusal } {
  const id = nextCabinetId(design);
  const { placement, name: own, ...rest } = clip.cabinet;
  const cabinet: Cabinet = { ...rest, id, ...(name ?? own ? { name: name ?? own! } : {}) };
  const to = design.cabinets.find((c) => c.id === target);
  if (!to) return { design };
  if (!placement?.z) {
    if (!to.placement?.z && !to.placement?.rotation) {
      // The plinth front board is a piece of the unit: the copy does not start or leave out one.
      if (cabinet.base) {
        const { front: _front, split: _split, ...base } = cabinet.base;
        cabinet.base = base;
      }
      return insertOnFloor(design, target, "right", cabinet);
    }
    // On the floor after everything, when the target is not in the row.
    return { design: { ...design, cabinets: [...design.cabinets, cabinet] }, ref: { cabinetId: id } };
  }
  const place = placeBeside(design, cabinets, profile, target, to.placement?.z ? "right" : "above");
  if ("refused" in place) return { design, refused: place.refused };
  if (place.floor) return { design };
  const at = { ...place.at, y: round1(place.at.y + place.size.depth - cabinet.depth) };
  return insertRaised(design, target, { ...cabinet, placement: at });
}

/**
 * Pastes a niche's content into `ref` in place of what is there. In a niche of another size, divisions keep their
 * proportions, and what stood at a height that is gone spreads evenly. A niche behind a door keeps that door and takes
 * none. The design itself when it cannot go there.
 */
export function pasteNiche(design: Design, ref: DesignRef, clip: Extract<Clip, { kind: "niche" }>, profile: CompanyProfile): Design {
  const { column, hit } = lookup(design, ref);
  const size = resolvedNodeOf(design, ref, profile);
  if (!column || !hit || !size) return design;
  const used = nodeIds(column);
  const behind = hit.ancestors.some((a) => a.front);
  const [kw, kh] = [size.width / clip.width, size.height / clip.height];
  const fit = (n: Omit<Compartment, "id">, w: number, h: number): Omit<Compartment, "id"> => {
    const out = { ...n };
    if (behind) delete out.front;
    if (out.elements) {
      const same = Math.abs(h * kh - h) < 1;
      const spread = !same && out.elements.some((e) => "at" in e && e.at !== undefined && e.at > h * kh - 20);
      out.elements = out.elements.map((e): Element => {
        if (e.type === "cutout") return { ...e, u: round1(e.u * kw), v: round1(e.v * kh) };
        if (!spread || !("at" in e)) return e;
        const { at: _at, ...rest } = e;
        return rest as Element;
      });
    }
    if (out.split) {
      const high = out.split.along === "height";
      const k = high ? kh : kw;
      const children = out.split.children.map((c): Compartment => {
        const id = freshId(used, "sec");
        used.add(id);
        const inner = fit(c, high ? w : c.size ?? w, high ? c.size ?? h : h);
        return { ...inner, id, ...(c.size === undefined ? {} : { size: round1(c.size * k) }) };
      });
      // One part takes what the rounding and the boards leave.
      if (Math.abs(k - 1) > 1e-6 && children.every((c) => c.size !== undefined)) delete children[children.length - 1]!.size;
      out.split = { ...out.split, children };
    }
    return out;
  };
  const content = fit(clip.content, clip.width, clip.height);
  const next = updateNode(design, ref, { split: undefined, elements: undefined, materials: undefined, handle: undefined, front: undefined, ...content });
  return designStructureIssues(next).length ? design : next;
}
