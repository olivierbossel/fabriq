import { useRef } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import type { FlatView } from "../lib/session";
import { ariaKeys, type Keys } from "../lib/shortcuts";
import { Segmented } from "./Field";

export const FLAT_VIEWS: readonly FlatView[] = ["front", "side", "top"];
export const nextView = (v: FlatView): FlatView => FLAT_VIEWS[(FLAT_VIEWS.indexOf(v) + 1) % FLAT_VIEWS.length]!;

/** From where a 2D drawing shows the furniture. `narrow`: a menu, where the three do not fit side by side. */
export function ViewSwitch({ value, onChange, keys, className, narrow = false }: {
  value: FlatView;
  onChange: (v: FlatView) => void;
  keys?: Keys;
  className?: string;
  narrow?: boolean;
}) {
  const { t } = useI18n();
  const v = t.views2d;
  // Chosen with the pointer, the menu does not keep the focus: it would take the letters typed next (U, T, F…).
  const byPointer = useRef(false);
  if (narrow) {
    return (
      <Select value={value} onValueChange={(x) => onChange(x as FlatView)}>
        <SelectTrigger size="sm" onPointerDown={() => { byPointer.current = true; }} onKeyDown={() => { byPointer.current = false; }} aria-label={v.label} {...(keys ? { "aria-keyshortcuts": ariaKeys(keys) } : {})} className={cn("shadow-none", className)}><SelectValue /></SelectTrigger>
        <SelectContent onKeyDown={() => { byPointer.current = false; }} onCloseAutoFocus={(e) => byPointer.current && e.preventDefault()}>{FLAT_VIEWS.map((x) => <SelectItem key={x} value={x}>{v[x]}</SelectItem>)}</SelectContent>
      </Select>
    );
  }
  return <Segmented label={v.label} value={value} onChange={onChange} className={cn(className)} options={FLAT_VIEWS.map((x) => ({ value: x, label: v[x], ...(keys ? { keys } : {}) }))} />;
}
