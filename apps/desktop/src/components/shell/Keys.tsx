import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ariaKeys, keyParts, type Keys as KeySpec } from "../../lib/shortcuts";

/** A shortcut as key caps (⇧ ⌘ S); nothing for a command without a key. */
export function Keys({ keys, className }: { keys: KeySpec; className?: string }) {
  const parts = keyParts(keys);
  if (!parts.length) return null;
  return (
    <KbdGroup className={cn("shrink-0", className)}>
      {parts.map((p, i) => <Kbd key={i} className="text-2xs">{p}</Kbd>)}
    </KbdGroup>
  );
}

/** A tooltip line: the label, then the key caps. */
export function TipWithKeys({ label, keys }: { label: string; keys: KeySpec }) {
  return (
    <span className="flex items-center gap-2">
      <span>{label}</span>
      <Keys keys={keys} />
    </span>
  );
}

/** A tab with its name and key in a tooltip (the tabs style the active one by aria-selected: the tooltip owns data-state). */
export function KeyTab({ value, label, keys }: { value: string; label: string; keys: KeySpec }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TabsTrigger value={value} aria-keyshortcuts={ariaKeys(keys)}>{label}</TabsTrigger>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}
