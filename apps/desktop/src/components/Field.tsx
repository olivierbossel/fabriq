import { useEffect, useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { parseNumber } from "../lib/design-edit";
import { ariaKeys, type Keys } from "../lib/shortcuts";
import { TipWithKeys } from "./shell/Keys";

/** Dashed border of a field whose value the AI guessed (DESIGN.md: guess mark). */
const guessedClass = "border-dashed border-faint";

/** A field's guess mark: the tag shown after its label (with its own confirm control), and the dashed border. */
export interface Guess {
  tag: ReactNode;
}

/** Label above a control, with the error under it; a guess tag after the label. */
function Labelled({ label, inputId, error, errorId, guess, className, hideLabel = false, children }: {
  label: string;
  /** In a table row the column head names the field: the label stays for screen readers only. */
  hideLabel?: boolean | undefined;
  inputId: string;
  error?: string | undefined;
  errorId: string;
  guess?: Guess | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      {guess ? (
        <span className="flex min-w-0 items-center gap-1">
          <Label htmlFor={inputId} className="min-w-0 truncate" data-tip-cut={label}>{label}</Label>
          {guess.tag}
        </span>
      ) : (
        <Label htmlFor={inputId} className={cn("min-w-0 truncate", hideLabel && "sr-only")} data-tip-cut={label}>{label}</Label>
      )}
      {children}
      {error && <span id={errorId} className="text-xs font-medium text-foreground" role="alert">{error}</span>}
    </div>
  );
}

/**
 * A number typed as text: dot or comma as decimal mark, shown in the interface language's style.
 * Keeps what the user typed while it means the same number, so "12," is not rewritten under the cursor.
 * Empty gives undefined; text that is not a number gives NaN (the schema rejects it).
 */
export function NumberField({ label, value, onChange, placeholder, error, unit, integer = false, decimals = 1, className, guess, hideLabel, revert = false }: {
  label: string;
  hideLabel?: boolean;
  /** Most decimals shown once the field is left (lengths: 1; prices and rates need more). */
  decimals?: number;
  guess?: Guess | undefined;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  placeholder?: string | undefined;
  error?: string | undefined;
  unit?: string;
  integer?: boolean;
  className?: string;
  /** A value the owner refused (a blocked move) is not kept: leaving the field or ↵ shows the real value again. */
  revert?: boolean;
}) {
  const { intl } = useI18n();
  const errorId = useId();
  const inputId = useId();
  const format = (v: number | undefined) =>
    v === undefined || Number.isNaN(v) ? "" : new Intl.NumberFormat(intl, { maximumFractionDigits: integer ? 0 : decimals, useGrouping: false }).format(v);
  const [text, setText] = useState(() => format(value));
  useEffect(() => {
    if (!Object.is(parseNumber(text), value)) setText(format(value));
    // Only an outside change (undo, another field) rewrites the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className} hideLabel={hideLabel}>
      <span className="relative">
        <Input id={inputId} type="text" inputMode={integer ? "numeric" : "decimal"} autoComplete="off" spellCheck={false}
          className={cn("text-right tabular-nums", unit && "pr-10", guess && guessedClass)}
          // Longer units (CHF/sheet) need more room than mm.
          style={unit && unit.length > 2 ? { paddingRight: `${unit.length * 0.5 + 1.1}rem` } : undefined}
          value={text} placeholder={placeholder} data-applied=""
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseNumber(e.target.value));
          }}
          onKeyDown={revert ? (e) => { if (e.key === "Enter") setText(format(value)); } : undefined}
          onBlur={() => {
            if (revert) return setText(format(value));
            const v = parseNumber(text);
            if (v !== undefined && !Number.isNaN(v)) setText(format(v));
          }} />
        {unit && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-faint">{unit}</span>}
      </span>
    </Labelled>
  );
}

export function TextField({ label, value, onChange, error, tip, className, guess, hideLabel, placeholder, autoFocus }: {
  label: string;
  autoFocus?: boolean;
  hideLabel?: boolean;
  placeholder?: string | undefined;
  guess?: Guess | undefined;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** Shown in a tooltip over the field. */
  tip?: string;
  className?: string;
}) {
  const errorId = useId();
  const inputId = useId();
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className} hideLabel={hideLabel}>
      <Input id={inputId} type="text" className={cn(guess && guessedClass)} value={value} data-tip={tip} data-applied="" spellCheck={false} placeholder={placeholder} autoFocus={autoFocus}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)} />
    </Labelled>
  );
}

export interface Choice {
  value: string;
  label: string;
  /** Shown before the label, in the trigger too (for example a decor chip). */
  before?: ReactNode;
}

/**
 * Radix Select reserves the empty string; a field whose value is "" (workshop default, not set) uses this instead.
 */
const EMPTY = "__empty__";

/** A labelled select (shadcn Select) over a list of choices; `placeholder` shows while the value matches none. */
export function SelectField({ label, value, onChange, error, choices, placeholder, className, guess, hideLabel }: {
  label: string;
  hideLabel?: boolean;
  guess?: Guess | undefined;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  choices: Choice[];
  placeholder?: string;
  className?: string;
}) {
  const errorId = useId();
  const inputId = useId();
  const known = choices.some((c) => c.value === value);
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className} hideLabel={hideLabel}>
      <Select value={known ? value || EMPTY : ""} onValueChange={(v) => onChange(v === EMPTY ? "" : v)}>
        <SelectTrigger id={inputId} className={cn("w-full min-w-0", guess && guessedClass)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper">
          {choices.map((c) => (
            <SelectItem key={c.value || EMPTY} value={c.value || EMPTY}>
              {c.before}
              <span className="truncate">{c.label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Labelled>
  );
}

/** A small set of exclusive options side by side (shadcn ToggleGroup, single): 2D | 3D, a section's kind… */
export function Segmented<T extends string>({ label, value, options, onChange, className, size = "sm", disabled }: {
  label: string;
  value: T;
  /** `keys`: the option's shortcut, shown with its name in a tooltip. */
  options: ReadonlyArray<{ value: T; label: ReactNode; title?: string; keys?: Keys }>;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "default";
  disabled?: boolean | undefined;
}) {
  return (
    <ToggleGroup type="single" value={value} aria-label={label} size={size} disabled={disabled}
      // A single toggle group can be emptied by clicking the pressed item: keep one chosen.
      onValueChange={(v) => v && onChange(v as T)}
      className={cn("shrink-0 gap-0.5 rounded-lg border bg-muted p-0.5", className)}>
      {options.map((o) => {
        // aria-checked marks the chosen option: a tooltip trigger overrides the item's data-state.
        const item = (
          <ToggleGroupItem key={o.value} value={o.value} data-tip={o.keys ? undefined : o.title} aria-keyshortcuts={o.keys ? ariaKeys(o.keys) : undefined}
            className="rounded-md! px-3 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs dark:aria-checked:bg-input">
            {o.label}
          </ToggleGroupItem>
        );
        if (!o.keys) return item;
        return (
          <Tooltip key={o.value}>
            <TooltipTrigger asChild>{item}</TooltipTrigger>
            <TooltipContent><TipWithKeys label={o.title ?? (typeof o.label === "string" ? o.label : "")} keys={o.keys} /></TooltipContent>
          </Tooltip>
        );
      })}
    </ToggleGroup>
  );
}
