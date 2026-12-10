import type { DesignRef } from "@timbr/engine";
import type { Selection } from "./selection";

/** The column a selection is in (the column itself, a niche, an element or a front inside it); null for the rest. */
export function selectionColumn(sel: Selection): (DesignRef & { columnId: string }) | null {
  if (sel.kind === "cabinet" || sel.kind === "upright") return null;
  const columnId = sel.ref.columnId;
  return columnId ? { cabinetId: sel.ref.cabinetId, columnId } : null;
}

/** Focuses (and selects the text of) an inspector field by input name once the inspector has rendered it. */
export function focusField(name: string): void {
  if (typeof document === "undefined") return;
  // The field may appear a few frames later (a panel opening first): try for about half a second.
  let tries = 30;
  const go = () => {
    const el = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (el) {
      el.focus();
      el.select();
    } else if (--tries > 0) requestAnimationFrame(go);
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
}
