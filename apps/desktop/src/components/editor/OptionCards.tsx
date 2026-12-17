import { GuessTag } from "../DesignEditor";
import { useGuess } from "./context";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { Picture, type PictureName } from "./pictures";

export interface OptionCard<T extends string> {
  value: T;
  label: string;
  picture: PictureName;
  /** Why the option cannot be chosen (shown in a tooltip; the card stays focusable). */
  disabled?: string | undefined;
}

/** Card classes shared with the add popover's cards: a picture over a short label; the chosen one takes the selection ring. */
export const cardClass = cn(
  "group/card flex h-auto min-w-0 flex-col items-center justify-start gap-1 rounded-lg border bg-card px-1.5 pt-1.5 pb-2 text-xs leading-tight text-foreground",
  "transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
  "data-[state=on]:border-highlight data-[state=on]:bg-primary-soft data-[state=on]:ring-1 data-[state=on]:ring-highlight",
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-card",
);

/**
 * A choice among a few kinds, as picture cards instead of a select (door kind, front position, runners, base, rail…):
 * a single toggle group that cannot be emptied.
 */
export function OptionCards<T extends string>({ label, value, options, onChange, columns = 3, className }: {
  label: string;
  value: T | undefined;
  options: ReadonlyArray<OptionCard<T>>;
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  return (
    // A non-zero spacing keeps every card's own corners and border (spacing 0 joins the items into one bar).
    <ToggleGroup type="single" value={value ?? ""} aria-label={label} spacing={1.5}
      onValueChange={(v) => {
        const o = options.find((x) => x.value === v);
        if (o && !o.disabled) onChange(o.value);
      }}
      className={cn("grid w-full items-stretch gap-1.5", columns === 2 ? "grid-cols-2" : columns === 4 ? "grid-cols-4" : "grid-cols-3", className)}>
      {options.map((o) => (
        <Wrap key={o.value} reason={o.disabled}>
          <ToggleGroupItem value={o.value} aria-disabled={o.disabled ? true : undefined} aria-label={o.label} className={cardClass}>
            <Picture name={o.picture} className="h-8! w-12! shrink-0" />
            <span className="line-clamp-2 w-full text-center text-balance break-words" data-tip-cut={o.label}>{o.label}</span>
          </ToggleGroupItem>
        </Wrap>
      ))}
    </ToggleGroup>
  );
}

function Wrap({ reason, children }: { reason: string | undefined; children: ReactNode }) {
  if (!reason) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="max-w-64">{reason}</TooltipContent>
    </Tooltip>
  );
}

/** A labelled group in an inspector: a label (with an optional info tip) over its control. */
export function Group({ label, info, children, className, guess }: {
  label: string; info?: ReactNode; children: ReactNode; className?: string;
  /** Schema path: marked while a drawing conversion's guess there is still to check. */
  guess?: string | null | undefined;
}) {
  const g = useGuess(guess);
  return (
    <div role="group" aria-label={label} className={cn("grid gap-1.5", className)}>
      <span className="flex min-h-6 items-center gap-1 text-xs font-medium text-muted-foreground">{label}{info}{g.marked && <span className="ml-auto"><GuessTag what={label} onConfirm={g.confirm} /></span>}</span>
      {children}
    </div>
  );
}
