import { keepApart, parseDesign, wallUnitsFollow, type CompanyProfile, type Design, type DesignInput } from "@timbr/engine";
import { toast, type ExternalToast } from "sonner";
import type { Messages } from "../../i18n";
import type { Made } from "../history-store";
import { undoToast } from "../undo-toast";

export interface Apart<D> {
  design: D;
  /** Cabinets moved to a free place, and those put at the right end for want of one. */
  moved: string[];
  ended: string[];
}

/**
 * `after`, an edit of `before` made outside the Design step (null: a whole reading), without two cabinets newly in the
 * same place. A design that is not valid yet (a value being corrected) is left as it is.
 */
export function apart(before: DesignInput | null, after: DesignInput, profile: CompanyProfile): Apart<DesignInput> {
  const asIs = { design: after, moved: [], ended: [] };
  if (!after.cabinets.some((c) => c.placement)) return asIs;
  // A reference was retyped: nothing moved.
  if (before && before.cabinets.length === after.cabinets.length && before.cabinets.some((c, i) => c.id !== after.cabinets[i]!.id)) return asIs;
  try {
    parseDesign(after);
    if (before) parseDesign(before);
    const next = before ? wallUnitsFollow(before as Design, after as Design) : after as Design;
    return keepApart(before as Design | null, next, profile);
  } catch {
    return asIs;
  }
}

/** Says which cabinets were moved so that none is inside another, with Undo when there is one; or drops the last message. */
export function tellApart(r: Apart<DesignInput | Design>, t: Messages, undo?: (() => void) | Made): void {
  const o = t.ed.overlaps;
  const names = (ids: readonly string[]) => ids.map((id) => {
    const k = r.design.cabinets.findIndex((c) => c.id === id);
    return r.design.cabinets[k]?.name || `${t.ed.menu.cabinet} ${k + 1}`;
  }).join(", ");
  if (typeof undo === "object") {
    // A change of the project's history: the message goes by itself once something else is changed.
    if (r.ended.length || r.moved.length) undoToast(undo, (x) => say(r, t, names, x), o.undo);
    return;
  }
  const more = { id: "overlaps", ...(undo ? { action: { label: o.undo, onClick: undo } } : {}) };
  if (r.ended.length || r.moved.length) say(r, t, names, more);
  else toast.dismiss("overlaps");
}

function say(r: Apart<DesignInput | Design>, t: Messages, names: (ids: readonly string[]) => string, more: ExternalToast) {
  const o = t.ed.overlaps;
  if (r.ended.length) toast.warning(o.ended(names(r.ended)), { ...more, description: r.moved.length ? `${o.full} ${o.moved(names(r.moved))}.` : o.full });
  else toast.info(o.moved(names(r.moved)), { ...more, description: o.why });
}
