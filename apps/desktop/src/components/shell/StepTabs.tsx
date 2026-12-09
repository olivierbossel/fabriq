import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import type { Step } from "../../lib/session";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { Keys } from "./Keys";

const STEPS: readonly Step[] = ["drawing", "design", "render", "build"];

/** The steps of a project in the centre of the top bar: a Muted track with the current step on a Card pill. */
export function StepTabs({ value, onChange }: { value: Step; onChange: (step: Step) => void }) {
  const { t } = useI18n();
  const s = t.keys.steps;
  const hint: Record<Step, string> = { drawing: s.drawingHint, design: s.designHint, render: s.renderHint, build: s.buildHint };
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as Step)} aria-label={s.label}
      className="h-10 shrink-0 gap-0.5 rounded-lg bg-muted p-0.5">
      {STEPS.map((step) => (
        <Tooltip key={step}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={step} aria-keyshortcuts={ariaKeys(KEYMAP.project[step])}
              className="h-9 min-w-0 rounded-md px-3.5 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-xs dark:data-[state=on]:bg-accent">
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
