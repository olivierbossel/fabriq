import { lookup, merge, remove, type CompanyProfile, type Design } from "@timbr/engine";
import { cabinetSelection, parentSelection, selectionExists, type Selection } from "./selection";

/**
 * Delete what is selected (the Delete key and the inspector's delete): an element or a front goes, a board merges the
 * niches on either side, a niche gives its space to a neighbour, a column goes when another remains. Uprights and a
 * cabinet's last column stay. Returns null when nothing can be deleted.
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
    case "upright":
    case "cabinet":
      return null;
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
