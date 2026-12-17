import { SwatchBook } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { ariaKeys, KEYMAP } from "../lib/shortcuts";
import { TipWithKeys } from "./shell/Keys";

/** Textures and grain on the 2D drawings and the cutting plan: one setting, the same button over each of them. */
export function TexturesToggle({ on, onChange, className, labelClass }: {
  on: boolean;
  onChange: (on: boolean) => void;
  className?: string;
  /** Hides the name where there is no room for it. */
  labelClass?: string;
}) {
  const { t } = useI18n();
  // The look goes by `aria-pressed`: the tooltip puts its own state in `data-state`.
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle size="sm" pressed={on} onPressedChange={onChange} aria-label={t.flat.textures} aria-keyshortcuts={ariaKeys(KEYMAP.build.flatTextures)} className={cn("gap-1.5 px-2 text-xs aria-pressed:bg-primary-soft! aria-pressed:text-primary!", className)}>
          <SwatchBook /><span className={labelClass}>{t.flat.textures}</span>
        </Toggle>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={t.flat.hint} keys={KEYMAP.build.flatTextures} /></TooltipContent>
    </Tooltip>
  );
}
