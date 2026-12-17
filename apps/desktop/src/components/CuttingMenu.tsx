import { profileCutting, type CompanyProfile, type CuttingChoice, type CuttingPriority, type MaxRecuts } from "@timbr/engine";
import { SlidersHorizontal } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../i18n";
import { limitText, PRIORITIES, RECUT_LIMITS } from "../lib/cutting";

const WORKSHOP = "workshop";

/**
 * How this project's sheets are cut (DESIGN.md: Sheets): the recut limit and the priority, each the workshop's unless
 * the project says otherwise. The button names what the project changed. Stays open, so the plan is seen changing.
 */
export function CuttingMenu({ profile, choice, onChange }: {
  profile: Pick<CompanyProfile, "machines">;
  choice: CuttingChoice | undefined;
  /** Absent while the project is read only. */
  onChange?: ((next: CuttingChoice | undefined) => void) | undefined;
}) {
  const { t } = useI18n();
  const c = t.cutting;
  const workshop = profileCutting(profile);
  const { maxRecuts, priority } = choice ?? {};
  const own = [maxRecuts !== undefined && limitText(t, maxRecuts), priority !== undefined && c.priorities[priority]].filter(Boolean).join(" · ");
  const set = (patch: CuttingChoice) => {
    const next = Object.fromEntries(Object.entries({ ...choice, ...patch }).filter(([, v]) => v !== undefined)) as CuttingChoice;
    onChange?.(Object.keys(next).length ? next : undefined);
  };
  // Closing gives the focus back to the button: its tooltip must not open then, over Undo and Redo.
  const closing = useRef(false);
  const stay = (e: Event) => e.preventDefault();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild onFocus={(e) => {
          if (closing.current) e.preventDefault();
          closing.current = false;
        }}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={!onChange} aria-label={own ? `${c.title} · ${own}` : c.title} className="gap-1.5 px-2 text-xs">
              <SlidersHorizontal /><span className="hidden @[560px]/canvas:inline">{own || c.title}</span>
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{c.hint}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-60" onCloseAutoFocus={() => { closing.current = true; }}>
        <DropdownMenuLabel>{c.limit}</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-label={c.limit} value={maxRecuts === undefined ? WORKSHOP : String(maxRecuts)}
          onValueChange={(v) => set({ maxRecuts: v === WORKSHOP ? undefined : RECUT_LIMITS.find((x): x is MaxRecuts => String(x) === v) })}>
          <DropdownMenuRadioItem value={WORKSHOP} onSelect={stay}>{c.workshop(limitText(t, workshop.maxRecuts))}</DropdownMenuRadioItem>
          {RECUT_LIMITS.map((v) => <DropdownMenuRadioItem key={v} value={String(v)} onSelect={stay}>{limitText(t, v)}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{c.priority}</DropdownMenuLabel>
        <DropdownMenuRadioGroup aria-label={c.priority} value={priority ?? WORKSHOP}
          onValueChange={(v) => set({ priority: v === WORKSHOP ? undefined : (v as CuttingPriority) })}>
          <DropdownMenuRadioItem value={WORKSHOP} onSelect={stay}>{c.workshop(c.priorities[workshop.priority])}</DropdownMenuRadioItem>
          {PRIORITIES.map((v) => <DropdownMenuRadioItem key={v} value={v} onSelect={stay}>{c.priorities[v]}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
