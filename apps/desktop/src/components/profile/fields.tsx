import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { issueAt } from "../../lib/profile-edit";
import { useEditing } from "./editing";
import { fieldUnit, PERCENT_FIELDS, profileIssueText } from "../../lib/profile-labels";
import { Chip } from "../Chip";
import { InfoTip } from "../InfoTip";
import { NumberField, SelectField, TextField, type Choice } from "../Field";

/** The problem at a path, in the interface language. */
function useError() {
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
      <Textarea id={id} rows={rows} value={value ?? ""} readOnly={readOnly} className="field-sizing-fixed min-h-24 resize-y"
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
    <div className="flex items-center gap-2.5 pt-1">
      <Checkbox id={id} checked={!!value} onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className="text-sm font-normal text-foreground">{t.profileEditor.field[key] ?? key}</Label>
      {hint && <InfoTip label={t.profileEditor.field[key] ?? key}>{hint}</InfoTip>}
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
          data-tip={t.profileEditor.colorPick}>
          <Chip color={valid ? value : undefined} size="legend" />
          <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default" aria-label={t.profileEditor.colorPick}
            value={valid ? value.toLowerCase() : "#d6d2c9"} onChange={(e) => onChange(e.target.value)} />
        </label>
        <Input id={id} value={value ?? ""} placeholder={t.profileEditor.colorClear} spellCheck={false} className="min-w-0 font-mono text-xs uppercase placeholder:font-sans placeholder:normal-case"
          aria-invalid={err ? true : undefined} aria-describedby={err ? errorId : undefined}
          onChange={(e) => onChange(e.target.value.trim() === "" ? undefined : e.target.value.trim())} />
        {value !== undefined && !readOnly && (
          <button type="button" onClick={() => onChange(undefined)} aria-label={t.profileEditor.colorClear} data-tip={t.profileEditor.colorClear}
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </span>
      {err && <span id={errorId} className="text-xs font-medium text-foreground" role="alert">{err}</span>}
    </div>
  );
}

/** A titled group of fields inside a section. */
export function Group({ title, hint, children, className }: { title?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid content-start gap-2.5", className)}>
      {title && (
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          {title}{hint && <InfoTip label={title}>{hint}</InfoTip>}
        </h3>
      )}
      {children}
    </div>
  );
}

/** Fields side by side, as many as fit (at least 9.5rem each). */
export function FieldGrid({ children, min = "10.5rem", className }: { children: ReactNode; min?: string; className?: string }) {
  return <div className={cn("grid gap-x-4 gap-y-4", className)} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}, 100%), 1fr))` }}>{children}</div>;
}
