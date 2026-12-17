import { toast, type ExternalToast } from "sonner";
import type { Made } from "./history-store";

/**
 * A message that offers to undo the change it tells about, and that one only: it goes away once something else changed
 * what the change touched. Returns its id.
 */
export function undoToast(made: Made, show: (o: ExternalToast) => void, label: string): string {
  const id = `undo-${made.id}`;
  show({ id, action: { label, onClick: made.undo } });
  made.onGone(() => toast.dismiss(id));
  return id;
}
