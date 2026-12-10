import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import type { LibraryTab } from "../../lib/session";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { Keys } from "./Keys";

/** Jobs | Textures in the centre of the Library's top bar, styled like the project steps. */
export function LibraryTabs({ value, onChange }: { value: LibraryTab; onChange: (tab: LibraryTab) => void }) {
  const { t } = useI18n();
  const x = t.textures.tabs;
  const tabs = [
    { id: "jobs", label: x.jobs, hint: x.jobsHint, keys: KEYMAP.global.library },
    { id: "textures", label: x.textures, hint: x.texturesHint, keys: KEYMAP.global.textures },
  ] as const;
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as LibraryTab)} aria-label={x.label}
      className="h-10 shrink-0 gap-0.5 rounded-lg bg-muted p-0.5 short:h-9">
      {tabs.map((tab) => (
        <Tooltip key={tab.id}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={tab.id} aria-keyshortcuts={ariaKeys(tab.keys)}
              className="h-9 min-w-0 rounded-md px-3.5 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-checked:bg-card aria-checked:font-medium aria-checked:text-foreground aria-checked:shadow-xs short:h-8 dark:aria-checked:bg-input">
              {tab.label}
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            <span>{tab.hint}</span>
            <Keys keys={tab.keys} />
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
