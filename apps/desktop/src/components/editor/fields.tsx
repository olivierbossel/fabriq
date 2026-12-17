import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { parseNumber } from "../../lib/design-edit";
import { GuessTag } from "../DesignEditor";
import { useGuess } from "./context";

/**
 * A length in mm typed in the inspector: applied on Enter or when the field is left (not on every key, so a width is
 * not applied half typed). Arrow keys step by 1 mm, Shift by 10 mm. Out-of-range values show the range under the field.
 */
export function MmField({ label, value, onCommit, min = 1, max = 5000, placeholder, readOnly = false, info, className, unit, guess, name, suggestions }: {
  label: string;
  /** Sizes offered in the field's list (the workshop's size grid); typing any other size still works. */
  suggestions?: readonly number[] | undefined;
  /** Name of the input, for keys that focus it (`column-height`). */
  name?: string;
  /** Schema path: marked while a drawing conversion's guess there is still to check. */
  guess?: string | null | undefined;
  value: number | undefined;
  onCommit: (v: number) => void;
  min?: number;
  max?: number;
  placeholder?: string | undefined;
  readOnly?: boolean;
  info?: ReactNode;
  className?: string;
  unit?: string;
}) {
  const { t, intl } = useI18n();
  const id = useId();
  const hintId = useId();
  const listId = useId();
  const g = useGuess(guess);
  const offered = suggestions?.filter((x) => x >= min && x <= max) ?? [];
  const fmt = (v: number | undefined) => (v === undefined ? "" : new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v));
  const [text, write] = useState(() => fmt(value));
  // Typed since the text was last set from the design: only that is applied on leaving the field. Without it, leaving
  // right after Enter would write the old value back over the one just applied.
  const typed = useRef(false);
  const setText = (next: string, byHand = false) => {
    typed.current = byHand;
    write(next);
  };
  useEffect(() => setText(fmt(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = parseNumber(text);
  const bad = text !== "" && (v === undefined || Number.isNaN(v) || v < min || v > max);
  const commit = (next = v) => {
    if (next === undefined || Number.isNaN(next) || next < min || next > max) return;
    if (next === value) return;
    onCommit(Math.round(next * 10) / 10);
    // The field shows the design's value: the new one when the change is applied, the old one when it is not (a
    // dialog cancelled, an operation that does not apply).
    setText(fmt(value));
  };
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <span className="flex min-w-0 items-center gap-1">
        <Label htmlFor={id} className="min-w-0 truncate" data-tip-cut={label}>{label}</Label>
        {info}
        {g.marked && <span className="ml-auto"><GuessTag what={label} onConfirm={g.confirm} /></span>}
      </span>
      <span className="relative">
        <Input id={id} name={name} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} readOnly={readOnly}
          list={offered.length && !readOnly ? listId : undefined}
          className={cn("pr-10 text-right tabular-nums", readOnly && "border-dashed bg-muted/50 text-muted-foreground", g.marked && "border-dashed border-faint")}
          value={text} placeholder={placeholder} aria-invalid={bad || undefined} aria-describedby={bad ? hintId : undefined} data-applied={typed.current ? undefined : ""}
          onChange={(e) => setText(e.target.value, true)}
          onBlur={() => { if (!typed.current) return; if (!bad) commit(); else setText(fmt(value)); }}
          onKeyDown={(e) => {
            if (readOnly) return;
            if (e.key === "Enter") commit();
            else if (e.key === "Escape") setText(fmt(value));
            else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.altKey && offered.length) {
              // ⌥↑ / ⌥↓ (Alt on Windows): the next grid size above or below.
              e.preventDefault();
              const at = v !== undefined && !Number.isNaN(v) ? v : value ?? 0;
              const next = e.key === "ArrowUp" ? offered.find((x) => x > at) : [...offered].reverse().find((x) => x < at);
              if (next !== undefined) { setText(fmt(next)); commit(next); }
            } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const base = v !== undefined && !Number.isNaN(v) ? v : value ?? 0;
              const next = Math.min(max, Math.max(min, base + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1)));
              setText(fmt(next));
              commit(next);
            }
          }} />
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-faint">{unit ?? t.editor.mm}</span>
      </span>
      {offered.length > 0 && !readOnly && (
        <datalist id={listId}>{offered.map((x) => <option key={x} value={fmt(x)} />)}</datalist>
      )}
      {bad && <span id={hintId} className="text-xs font-medium text-foreground" role="alert">{t.ed.invalid(fmt(min), fmt(max))}</span>}
    </div>
  );
}

/** A small whole number with − and + buttons (drawer count, dividers). */
export function Stepper({ label, value, min, max, onChange, guess }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
  /** Schema path: marked while a drawing conversion's guess there is still to check. */
  guess?: string | null | undefined;
}) {
  const { t } = useI18n();
  const g = useGuess(guess);
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <span className="flex min-w-0 items-center gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {g.marked && <span className="ml-auto"><GuessTag what={label} onConfirm={g.confirm} /></span>}
      </span>
      <span className={cn("flex h-10 items-center gap-1 rounded-md border px-1", g.marked && "border-dashed border-faint")}>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`${label} −`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus /></Button>
        <span className="min-w-8 flex-1 text-center tabular-nums" aria-live="polite">{value}</span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`${label} +`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></Button>
      </span>
      <span className="sr-only">{t.ed.invalid(String(min), String(max))}</span>
    </div>
  );
}

/** A read-only measure: a label and a figure, muted. */
export function Measure({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="flex h-10 items-center justify-end rounded-md bg-muted/60 px-3 text-muted-foreground tabular-nums">{value}</span>
    </div>
  );
}
