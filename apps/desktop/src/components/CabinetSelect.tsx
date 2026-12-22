import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { ariaKeys, type Keys } from "../lib/shortcuts";

/**
 * What a cabinet's line in a list needs so the views light that cabinet while it is pointed at (or reached with the
 * arrows): the list gives the focus to the line under the pointer. Close the list with `onPoint(null)`.
 */
export const pointing = (onPoint: ((cabinetId: string | null) => void) | undefined, cabinetId: string) =>
  onPoint ? { onFocus: () => onPoint(cabinetId), onBlur: () => onPoint(null) } : {};

/** Which cabinet a view shows: the whole unit (null) first, then each cabinet. Its open list tells the line pointed at, or reached with the arrows, so the views can light that cabinet. */
export function CabinetSelect({ cabinets, value, onChange, onPoint, keys, className }: {
  cabinets: readonly { id: string; name?: string | undefined }[];
  value: string | null;
  onChange: (cabinetId: string | null) => void;
  /** The cabinet pointed at in the open list; null on "Whole unit", between lines and once closed. */
  onPoint: (cabinetId: string | null) => void;
  keys?: Keys;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <Select value={value ?? "all"} onValueChange={(v) => onChange(v === "all" ? null : v)} onOpenChange={(open) => !open && onPoint(null)}>
      <SelectTrigger size="sm" aria-label={t.editor.cabinet} {...(keys ? { "aria-keyshortcuts": ariaKeys(keys) } : {})} className={cn("min-w-0 shadow-none", className)}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t.project.wholeUnit}</SelectItem>
        {cabinets.map((c, i) => <SelectItem key={c.id} value={c.id} {...pointing(onPoint, c.id)}>{t.editor.cabinetOption(i + 1, c.name || c.id)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
