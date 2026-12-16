import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * For a dialog whose title has an explanation (`onOpenAutoFocus`): the dialog itself gets the focus, unless a field
 * asks for it. Otherwise the info icon would, and its tooltip would open over the dialog.
 */
export function focusDialog(e: Event) {
  e.preventDefault();
  const dialog = e.currentTarget as HTMLElement;
  if (!dialog.contains(document.activeElement)) dialog.focus();
}

/** An explanation kept out of the way: an info icon, with the text in a tooltip. */
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label}
          className="inline-grid size-6 shrink-0 place-items-center rounded-full font-normal text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <Info className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 leading-relaxed">{children}</TooltipContent>
    </Tooltip>
  );
}
