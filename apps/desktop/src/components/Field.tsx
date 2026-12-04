import { useEffect, useId, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { parseNumber } from "../lib/design-edit";

export const fieldClass =
  "w-full min-w-0 rounded-md border border-line bg-sheet px-2 py-1 text-sm text-ink hover:border-ink-faint aria-invalid:border-ink";

/** Label above a control, with the error under it. */
function Labelled({ label, error, errorId, className = "", children }: { label: string; error?: string | undefined; errorId: string; className?: string; children: ReactNode }) {
  return (
    <label className={`grid min-w-0 content-start gap-1 text-xs text-ink-muted ${className}`}>
      {label}
      {children}
      {error && <span id={errorId} className="font-medium text-ink" role="alert">{error}</span>}
    </label>
  );
}

/**
 * A number typed as text: dot or comma as decimal mark, shown in the interface language's style.
 * Keeps what the user typed while it means the same number, so "12," is not rewritten under the cursor.
 * Empty gives undefined; text that is not a number gives NaN (the schema rejects it).
 */
export function NumberField({ label, value, onChange, placeholder, error, unit, integer = false, className }: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  placeholder?: string | undefined;
  error?: string | undefined;
  unit?: string;
  integer?: boolean;
  className?: string;
}) {
  const { intl } = useI18n();
  const errorId = useId();
  const format = (v: number | undefined) =>
    v === undefined || Number.isNaN(v) ? "" : new Intl.NumberFormat(intl, { maximumFractionDigits: integer ? 0 : 1, useGrouping: false }).format(v);
  const [text, setText] = useState(() => format(value));
  useEffect(() => {
    if (!Object.is(parseNumber(text), value)) setText(format(value));
    // Only an outside change (undo, another field) rewrites the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Labelled label={label} error={error} errorId={errorId} className={className}>
      <span className="relative">
        <input type="text" inputMode={integer ? "numeric" : "decimal"} autoComplete="off" spellCheck={false}
          className={`${fieldClass} text-right tabular-nums ${unit ? "pr-8" : ""}`}
          value={text} placeholder={placeholder}
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseNumber(e.target.value));
          }}
          onBlur={() => {
            const v = parseNumber(text);
            if (v !== undefined && !Number.isNaN(v)) setText(format(v));
          }} />
        {unit && <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-2xs text-ink-faint">{unit}</span>}
      </span>
    </Labelled>
  );
}

export function TextField({ label, value, onChange, error, title, className }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  title?: string;
  className?: string;
}) {
  const errorId = useId();
  return (
    <Labelled label={label} error={error} errorId={errorId} className={className}>
      <input type="text" className={fieldClass} value={value} title={title} spellCheck={false}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)} />
    </Labelled>
  );
}

export function SelectField({ label, value, onChange, error, before, className, children }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** Shown left of the select, for example a decor chip. */
  before?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const errorId = useId();
  return (
    <Labelled label={label} error={error} errorId={errorId} className={className}>
      <span className="flex min-w-0 items-center gap-2">
        {before}
        <select className={`${fieldClass} pr-6`} value={value} onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}>
          {children}
        </select>
      </span>
    </Labelled>
  );
}

/** A small set of exclusive options shown side by side (a radio group). */
export function Switch<T extends string>({ label, value, options, onChange, className = "" }: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <span role="radiogroup" aria-label={label} className={`inline-flex shrink-0 rounded-md border border-line bg-sheet p-0.5 ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className="rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap text-ink-muted hover:text-ink aria-checked:bg-accent-soft aria-checked:text-accent-ink">
          {o.label}
        </button>
      ))}
    </span>
  );
}
