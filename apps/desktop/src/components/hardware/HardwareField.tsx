import type { HardwareRole } from "@timbr/engine";
import { Pencil, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { useEditor } from "../editor/context";
import { Stepper } from "../editor/fields";
import { HardwarePicker, modelName } from "./HardwarePicker";

/**
 * The model of one piece's fitting in Design's side panel (a door's hinges, a flap's lift system, a drawer's runners):
 * the model in use, with a "Default" badge while it comes from the furniture or the workshop, opening the picker.
 */
export function ModelField({ role, label, aside, value, inherited, onChange }: {
  role: HardwareRole;
  label: string;
  /** Beside the label, on the right (a count, a rule). */
  aside?: ReactNode;
  /** The piece's own choice. */
  value: string | undefined;
  /** The model it gets without one (from the build). */
  inherited: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  const api = useEditor();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const id = value ?? inherited;
  const name = modelName(t, api.profile, role, id) ?? id ?? t.hw.picker.default;
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      {aside ? (
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{label}<span className="ml-auto flex items-center gap-1">{aside}</span></span>
      ) : <span className="text-xs font-medium text-muted-foreground">{label}</span>}
      <button type="button" onClick={() => setOpen(true)}
        className="flex h-10 min-w-0 items-center gap-2 rounded-md border bg-card px-3 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
        {value === undefined && <Badge variant="count" data-tip={t.ed.colour.defaultHint}>{t.ed.colour.default}</Badge>}
        <Pencil aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">{t.hw.picker.change}</span>
      </button>
      {open && <HardwarePicker role={role} profile={api.profile} current={id} scopes={[]} onPick={(next) => onChange(next)} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** A count with its rule: the stepper, and "rule N" with a reset while the count differs from the rule. */
export function CountField({ label, value, rule, max, onChange }: {
  label: string;
  value: number;
  rule: number | undefined;
  max: number;
  onChange: (n: number | undefined) => void;
}) {
  const { t } = useI18n();
  const changed = rule !== undefined && rule !== value;
  return (
    <div className="grid gap-1">
      <Stepper label={label} value={value} min={1} max={max} onChange={onChange} />
      {changed && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Tooltip>
            <TooltipTrigger asChild><span>{t.hw.rule(rule)}</span></TooltipTrigger>
            <TooltipContent>{t.hw.ruleHint}</TooltipContent>
          </Tooltip>
          <Button type="button" variant="ghost" size="xs" className="ml-auto text-muted-foreground" onClick={() => onChange(undefined)}>
            <RotateCcw />{t.hw.reset}
          </Button>
        </span>
      )}
    </div>
  );
}
