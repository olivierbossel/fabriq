import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";

/**
 * Notices over the work, at the bottom right of the window (DESIGN.md: Notices): the warnings of the build and the
 * values to check from a drawing. Each can be closed; it comes back when what it says changes.
 */
export function NoticeStack({ children }: { children: ReactNode }) {
  return (
    <div role="region" aria-label={useI18n().t.project.notices.label}
      className="pointer-events-none fixed right-4 bottom-4 z-40 flex max-w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2">
      {children}
    </div>
  );
}

/** One notice: its content (a button opening what it is about) and a close button. */
export function Notice({ tone = "neutral", onClose, children }: { tone?: "neutral" | "warn" | "block"; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={cn("floating pointer-events-auto flex min-w-0 items-center gap-1 py-1 pr-1 pl-1 text-sm",
      tone === "warn" && "border-warn-border bg-warn-soft text-warn-foreground",
      tone === "block" && "border-block-border bg-block-soft text-block-foreground",
      tone === "neutral" && "border-dashed border-faint")}>
      {children}
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={t.project.notices.hide} onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-md opacity-70 outline-hidden hover:bg-foreground/10 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>{t.project.notices.hideHint}</TooltipContent>
      </Tooltip>
    </div>
  );
}

/** The clickable body of a notice. */
export const noticeBody = "flex h-7 min-w-0 items-center gap-2 rounded-md px-2 outline-hidden hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring";
