import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import type { Step } from "../../lib/session";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { Keys } from "./Keys";

const STEPS: readonly Step[] = ["drawing", "design", "hardware", "render", "build"];

/** The steps of a project in the centre of the top bar: a Muted track with the current step on a Card pill. */
export function StepTabs({ value, onChange }: { value: Step; onChange: (step: Step) => void }) {
  const { t } = useI18n();
  const s = t.keys.steps;
  const hint: Record<Step, string> = { drawing: s.drawingHint, design: s.designHint, hardware: s.hardwareHint, render: s.renderHint, build: s.buildHint };
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as Step)} aria-label={s.label}
      className="h-10 shrink-0 gap-0.5 rounded-lg bg-muted p-0.5 short:h-9">
      {STEPS.map((step) => (
        <Tooltip key={step}>
          <TooltipTrigger asChild>
            {/* The tooltip trigger overrides the item's data-state; the radio item's aria-checked marks the current step. */}
            <ToggleGroupItem value={step} aria-keyshortcuts={ariaKeys(KEYMAP.project[step])}
              className="h-9 min-w-0 rounded-md px-3.5 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-checked:bg-card aria-checked:font-medium aria-checked:text-foreground aria-checked:shadow-xs short:h-8 dark:aria-checked:bg-input">
              {s[step]}
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            <span>{hint[step]}</span>
            <Keys keys={KEYMAP.project[step]} />
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
