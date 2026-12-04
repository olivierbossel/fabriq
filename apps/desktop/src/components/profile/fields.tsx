import type { Board, InputIssue } from "@timbr/engine";
import { X } from "lucide-react";
import { createContext, useContext, useId, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { issueAt, type Profile } from "../../lib/profile-edit";
import { fieldUnit, PERCENT_FIELDS, profileIssueText } from "../../lib/profile-labels";
import { Chip } from "../Chip";
import { NumberField, SelectField, TextField, type Choice } from "../Field";

/** What every field of the profile editor needs: the profile shown, its problems and how to change it. */
export interface ProfileEditing {
  profile: Profile;
  issues: InputIssue[];
  /** Applies a pure edit to the draft (creating it on the first edit). Never called while read-only. */
  edit: (f: (p: Profile) => Profile) => void;
  readOnly: boolean;
  currency: string;
}

export const EditingContext = createContext<ProfileEditing | null>(null);

export function useEditing(): ProfileEditing {
  const ctx = useContext(EditingContext);
  if (!ctx) throw new Error("useEditing outside the profile editor");
  return ctx;
}

/** The problem at a path, in the interface language. */
export function useError() {
  const { t } = useI18n();
  const { issues } = useEditing();
  return (path: string) => {
    const i = issueAt(issues, path);
    return i ? profileIssueText(t, i) : undefined;
  };
}

/** The last key of a dotted path names the field (and its unit). */
const keyOf = (path: string) => path.slice(path.lastIndexOf(".") + 1);

const round = (v: number) => Math.round(v * 1e9) / 1e9;

/**
 * A number of the profile, with its unit from the field. Ratios (waste, VAT) are edited in percent. `optional` fields
 * become unset when emptied; required ones keep NaN so that the schema reports the missing value.
 */
export function Num({ path, value, onChange, label, optional = false, integer = false, decimals = 2, unit, className, hideLabel }: {
  path: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  label?: string;
  optional?: boolean;
  integer?: boolean;
  decimals?: number;
  unit?: string;
  className?: string;
  hideLabel?: boolean;
}) {
  const { t } = useI18n();
  const { currency } = useEditing();
  const error = useError();
  const key = keyOf(path);
  const pct = PERCENT_FIELDS.has(key);
  const shown = value === undefined || value === null ? undefined : pct ? round(Number(value) * 100) : Number(value);
  return (
    <NumberField label={label ?? t.profileEditor.field[key] ?? key} hideLabel={hideLabel} className={className}
      unit={unit ?? fieldUnit(t, key, currency)} integer={integer} decimals={decimals}
      placeholder={optional ? t.profileEditor.optional : undefined}
      value={shown} error={error(path)}
      onChange={(v) => onChange(v === undefined ? (optional ? undefined : Number.NaN) : pct ? round(v / 100) : v)} />
  );
}

export function Text({ path, value, onChange, label, optional = false, className, hideLabel, placeholder }: {
  path: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  label?: string;
  optional?: boolean;
  className?: string;
  hideLabel?: boolean;
  placeholder?: string;
}) {
  const { t } = useI18n();
  const error = useError();
  const key = keyOf(path);
  return (
    <TextField label={label ?? t.profileEditor.field[key] ?? key} hideLabel={hideLabel} className={className} placeholder={placeholder}
      value={value ?? ""} error={error(path)} onChange={(v) => onChange(optional && v.trim() === "" ? undefined : v)} />
  );
}

export function Pick({ path, value, onChange, choices, label, className, hideLabel }: {
  path: string;
  value: string;
  onChange: (v: string) => void;
  choices: Choice[];
  label?: string;
  className?: string;
  hideLabel?: boolean;
}) {
  const { t } = useI18n();
  const error = useError();
  const key = keyOf(path);
  return (
    <SelectField label={label ?? t.profileEditor.field[key] ?? key} hideLabel={hideLabel} className={className}
      value={value} error={error(path)} choices={choices} onChange={onChange} />
  );
}

/** A longer text of the profile (conditions), with its problem under it. */
export function LongText({ path, value, onChange, label, hideLabel, rows = 4 }: {
  path: string;
  value: string | undefined;
  onChange: (v: string) => void;
  label: string;
  hideLabel?: boolean;
  rows?: number;
}) {
  const { readOnly } = useEditing();
  const error = useError();
  const id = useId();
  const errorId = useId();
  const err = error(path);
  return (
    <div className="grid min-w-0 content-start gap-1">
      <Label htmlFor={id} className={cn("truncate", hideLabel && "sr-only")}>{label}</Label>
      <Textarea id={id} rows={rows} value={value ?? ""} readOnly={readOnly} className="field-sizing-fixed min-h-24 resize-y text-[13px] leading-5 md:text-[13px]"
        aria-invalid={err ? true : undefined} aria-describedby={err ? errorId : undefined} onChange={(e) => onChange(e.target.value)} />
      {err && <span id={errorId} className="text-xs font-medium text-foreground" role="alert">{err}</span>}
    </div>
  );
}

/** A yes/no setting with its explanation beside the box. */
export function Flag({ path, value, onChange, hint }: { path: string; value: boolean | undefined; onChange: (v: boolean) => void; hint?: string }) {
  const { t } = useI18n();
  const id = useId();
  const key = keyOf(path);
  return (
    <div className="flex items-start gap-2 pt-1">
      <Checkbox id={id} checked={!!value} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
      <span className="grid min-w-0 gap-0.5">
        <Label htmlFor={id} className="text-foreground">{t.profileEditor.field[key] ?? key}</Label>
        {hint && <span className="text-2xs text-muted-foreground">{hint}</span>}
      </span>
    </div>
  );
}

/** The board's decor colour: a chip that opens the system colour picker, the hex value, and a way to clear it. */
export function ColorField({ path, value, onChange }: { path: string; value: string | undefined; onChange: (v: string | undefined) => void }) {
  const { t } = useI18n();
  const { readOnly } = useEditing();
  const error = useError();
  const id = useId();
  const errorId = useId();
  const err = error(path);
  const valid = value !== undefined && /^#[0-9a-fA-F]{6}$/.test(value);
  return (
    <div className="grid min-w-0 content-start gap-1">
      <Label htmlFor={id} className="truncate">{t.profileEditor.field.color}</Label>
      <span className="flex items-center gap-1.5">
        <label className={cn("relative grid shrink-0 place-items-center rounded-md p-1 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50", !readOnly && "cursor-pointer hover:bg-accent")}
          title={t.profileEditor.colorPick}>
          <Chip color={valid ? value : undefined} size="legend" />
          <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default" aria-label={t.profileEditor.colorPick}
            value={valid ? value.toLowerCase() : "#d6d2c9"} onChange={(e) => onChange(e.target.value)} />
        </label>
        <Input id={id} value={value ?? ""} placeholder={t.profileEditor.colorClear} spellCheck={false} className="min-w-0 font-mono text-xs uppercase placeholder:font-sans placeholder:normal-case"
          aria-invalid={err ? true : undefined} aria-describedby={err ? errorId : undefined}
          onChange={(e) => onChange(e.target.value.trim() === "" ? undefined : e.target.value.trim())} />
        {value !== undefined && !readOnly && (
          <button type="button" onClick={() => onChange(undefined)} aria-label={t.profileEditor.colorClear} title={t.profileEditor.colorClear}
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </span>
      {err && <span id={errorId} className="text-xs font-medium text-foreground" role="alert">{err}</span>}
    </div>
  );
}

/** Choices of a kind enum from its translated names. */
export const kindChoices = (names: Record<string, string>, values: readonly string[]): Choice[] =>
  values.map((v) => ({ value: v, label: names[v] ?? v }));

/** Board choices with their decor chip. */
export const boardChoices = (boards: ReadonlyArray<Pick<Board, "id" | "name" | "thickness" | "color">>): Choice[] =>
  boards.map((b) => ({ value: b.id, label: `${b.id} · ${b.name}`, before: <Chip color={b.color} /> }));

/** A titled group of fields inside a section. */
export function Group({ title, hint, children, className }: { title?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid content-start gap-2.5", className)}>
      {title && <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>}
      {hint && <p className="-mt-1.5 text-2xs text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}

/** Fields side by side, as many as fit (at least 9.5rem each). */
export function FieldGrid({ children, min = "9.5rem", className }: { children: ReactNode; min?: string; className?: string }) {
  return <div className={cn("grid gap-x-3 gap-y-2.5", className)} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))` }}>{children}</div>;
}
