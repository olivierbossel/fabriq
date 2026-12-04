import { useEffect, useId, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { parseNumber } from "../lib/design-edit";

export const fieldClass =
  "w-full min-w-0 rounded-md border border-line bg-sheet px-2 py-1 text-sm text-ink hover:border-ink-faint aria-invalid:border-ink";

/** Dashed border of a field whose value the AI guessed (DESIGN.md: guess mark). */
const guessedClass = "border-dashed border-ink-faint";

/** A field's guess mark: the tag shown after its label (with its own confirm control), and the dashed border. */
export interface Guess {
  tag: ReactNode;
}

/** Label above a control, with the error under it; a guess tag after the label. */
function Labelled({ label, inputId, error, errorId, guess, className = "", children }: {
  label: string;
  inputId: string;
  error?: string | undefined;
  errorId: string;
  guess?: Guess | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={`grid min-w-0 content-start gap-1 text-xs text-ink-muted ${className}`}>
      {guess ? (
        <span className="flex min-w-0 items-center gap-1">
          <label htmlFor={inputId} className="min-w-0 truncate" title={label}>{label}</label>
          {guess.tag}
        </span>
      ) : (
        <label htmlFor={inputId}>{label}</label>
      )}
      {children}
      {error && <span id={errorId} className="font-medium text-ink" role="alert">{error}</span>}
    </div>
  );
}

/**
 * A number typed as text: dot or comma as decimal mark, shown in the interface language's style.
 * Keeps what the user typed while it means the same number, so "12," is not rewritten under the cursor.
 * Empty gives undefined; text that is not a number gives NaN (the schema rejects it).
 */
export function NumberField({ label, value, onChange, placeholder, error, unit, integer = false, className, guess }: {
  label: string;
  guess?: Guess | undefined;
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
  const inputId = useId();
  const format = (v: number | undefined) =>
    v === undefined || Number.isNaN(v) ? "" : new Intl.NumberFormat(intl, { maximumFractionDigits: integer ? 0 : 1, useGrouping: false }).format(v);
  const [text, setText] = useState(() => format(value));
  useEffect(() => {
    if (!Object.is(parseNumber(text), value)) setText(format(value));
    // Only an outside change (undo, another field) rewrites the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className}>
      <span className="relative">
        <input id={inputId} type="text" inputMode={integer ? "numeric" : "decimal"} autoComplete="off" spellCheck={false}
          className={`${fieldClass} text-right tabular-nums ${unit ? "pr-8" : ""} ${guess ? guessedClass : ""}`}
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

export function TextField({ label, value, onChange, error, title, className, guess }: {
  label: string;
  guess?: Guess | undefined;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  title?: string;
  className?: string;
}) {
  const errorId = useId();
  const inputId = useId();
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className}>
      <input id={inputId} type="text" className={`${fieldClass} ${guess ? guessedClass : ""}`} value={value} title={title} spellCheck={false}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)} />
    </Labelled>
  );
}

export function SelectField({ label, value, onChange, error, before, className, guess, children }: {
  label: string;
  guess?: Guess | undefined;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  /** Shown left of the select, for example a decor chip. */
  before?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const errorId = useId();
  const inputId = useId();
  return (
    <Labelled label={label} inputId={inputId} error={error} errorId={errorId} guess={guess} className={className}>
      <span className="flex min-w-0 items-center gap-2">
        {before}
        <select id={inputId} className={`${fieldClass} pr-6 ${guess ? guessedClass : ""}`} value={value} onChange={(e) => onChange(e.target.value)}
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
