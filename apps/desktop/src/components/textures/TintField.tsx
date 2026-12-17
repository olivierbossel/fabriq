import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { InfoTip } from "../InfoTip";

/** An optional colour: a swatch opening the system picker, the hex, and clear. */
export function TintField({ label, hint, value, onChange, clearLabel, readOnly = false }: {
  label: string;
  hint?: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  clearLabel: string;
  readOnly?: boolean | undefined;
}) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{label}{hint && <InfoTip label={label}>{hint}</InfoTip>}</span>
      <span className="flex items-center gap-1.5">
        <label className={cn("relative grid shrink-0 place-items-center rounded-md p-1 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50", !readOnly && "cursor-pointer hover:bg-accent")}>
          <span className={cn("block h-5 w-[30px] rounded-chip border border-chip-border", !value && "border-dashed bg-muted")} style={value ? { backgroundColor: value } : undefined} />
          <input type="color" disabled={readOnly} className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default" aria-label={label} value={value ?? "#ffffff"} onChange={(e) => onChange(e.target.value)} />
        </label>
        <Input key={value ?? ""} readOnly={readOnly} defaultValue={value ?? ""} placeholder="—" spellCheck={false} aria-label={label} className="min-w-0 font-mono text-xs uppercase"
          onBlur={(e) => { const v = e.target.value.trim(); onChange(/^#[0-9a-fA-F]{6}$/.test(v) ? v : v === "" ? undefined : value); }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        {value && !readOnly && (
          <button type="button" onClick={() => onChange(undefined)} aria-label={clearLabel} data-tip={clearLabel}
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
        )}
      </span>
    </div>
  );
}
