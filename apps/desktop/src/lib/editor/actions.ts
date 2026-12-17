import { lookup, merge, remove, removeCabinet, removeUpright, type CompanyProfile, type Design } from "@timbr/engine";
import { cabinetSelection, parentSelection, selectionExists, type Selection } from "./selection";

/**
 * Delete what is selected (the Delete key and the inspector's delete): an element or a front goes, a board merges the
 * niches on either side, a niche gives its space to a neighbour, a column goes when another remains, an upright
 * joins the columns beside it, a cabinet goes when another remains. A cabinet's last column stays. Returns null when nothing can be deleted.
 */
export function deleteSelection(design: Design, sel: Selection, profile: CompanyProfile): { design: Design; select: Selection } | null {
  const up = parentSelection(design, sel) ?? cabinetSelection(sel.ref.cabinetId);
  let next: Design = design;
  switch (sel.kind) {
    case "element":
    case "front":
      next = remove(design, sel.ref, profile);
      break;
    case "board":
      next = merge(design, sel.ref, profile);
      return next === design ? null : { design: next, select: { kind: "compartment", ref: sel.ref } };
    case "compartment": {
      const { hit } = lookup(design, sel.ref);
      if (!hit?.parent) return null;
      next = remove(design, sel.ref, profile);
      break;
    }
    case "column": {
      const { cabinet } = lookup(design, sel.ref);
      if (!cabinet || cabinet.columns.length < 2) return null;
      next = remove(design, sel.ref, profile);
      break;
    }
    case "upright": {
      next = removeUpright(design, sel.ref.cabinetId, sel.index, profile);
      const left = next === design ? undefined : lookup(next, sel.ref).cabinet?.columns[sel.index - 1];
      return left ? { design: next, select: { kind: "column", ref: { cabinetId: sel.ref.cabinetId, columnId: left.id } } } : null;
    }
    case "cabinet": {
      const r = removeCabinet(design, sel.ref.cabinetId, profile);
      return r && { design: r.design, select: cabinetSelection(r.next) };
    }
  }
  if (next === design) return null;
  return { design: next, select: settle(next, up) };
}

/** The selection itself when it still exists, else its nearest ancestor that does, else the first cabinet. */
export function settle(design: Design, sel: Selection): Selection {
  for (let s: Selection | null = sel; s; s = parentSelection(design, s)) {
    if (selectionExists(design, s)) return s;
  }
  return cabinetSelection(design.cabinets.find((c) => c.id === sel.ref.cabinetId)?.id ?? design.cabinets[0]!.id);
}
