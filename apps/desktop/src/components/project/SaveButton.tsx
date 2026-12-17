import { Check, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { TipWithKeys } from "../shell/Keys";

/** `dirty`: there is something to save; `invalid`: the design cannot be saved as it is. */
export type SaveState = "saved" | "dirty" | "saving" | "invalid";

/**
 * Save, at the right end of the top bar (DESIGN.md: Saving): the accent while there are changes to save, quiet
 * otherwise. It keeps its place, its width and the focus in every state.
 */
export function SaveButton({ state, onSave }: { state: SaveState; onSave: () => void }) {
  const { t } = useI18n();
  const s = t.files.saving;
  const dirty = state === "dirty" || state === "invalid";
  const Icon = state === "saving" ? Loader2 : dirty ? Save : Check;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={dirty ? "default" : "ghost"} aria-keyshortcuts={ariaKeys(KEYMAP.project.save)} aria-disabled={state !== "dirty"}
          onClick={() => state === "dirty" && onSave()}
          className={cn("min-w-32 shrink-0 gap-1.5 @max-[1279px]/top:min-w-28 @max-[1279px]/top:px-2", !dirty && "font-normal text-muted-foreground", state === "invalid" && "opacity-50")}>
          <Icon className={cn(state === "saving" && "animate-spin motion-reduce:animate-none")} />
          <span aria-live="polite">{dirty ? t.files.save : state === "saving" ? s.saving : s.saved}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        {state === "invalid" ? s.invalid : dirty ? <TipWithKeys label={s.hint} keys={KEYMAP.project.save} /> : s.savedHint}
      </TooltipContent>
    </Tooltip>
  );
}
