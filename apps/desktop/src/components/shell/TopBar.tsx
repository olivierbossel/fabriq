import { ChevronRight, Keyboard, Search } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { TipWithKeys } from "./Keys";

export interface Crumb {
  label: string;
  onClick?: () => void;
}


/**
 * The top bar panel of a screen: breadcrumb (the last crumb is the screen's heading), an optional status, the screen's
 * actions and the search button that opens the command palette.
 */
export function TopBar({ crumbs, status, center, children }: { crumbs: Crumb[]; status?: ReactNode; center?: ReactNode; children?: ReactNode }) {
  const { t } = useI18n();
  const nav = useNav();
  const last = crumbs.length - 1;
  return (
    <header className="panel @container/top flex h-16 min-w-0 shrink-0 items-center gap-2.5 pr-3 pl-6 short:h-14">
      <nav aria-label={t.shell.breadcrumb} className="flex min-w-0 shrink items-center">
        <ol className="flex min-w-0 items-center gap-1.5">
          {crumbs.map((c, i) => (
            <Fragment key={i}>
              {/* In a narrow top bar only the parent and the current crumb stay; the rest is reachable from the sidebar. */}
              {i > 0 && <ChevronRight aria-hidden="true" className={cn("size-4 shrink-0 text-faint", i < last && "hidden @[60rem]/top:block")} />}
              <li className={cn("min-w-0", i < last ? "max-w-48 shrink-[2]" : "shrink", i < last - 1 && "hidden @[60rem]/top:list-item")}>
                {i === last ? (
                  <h1 className="truncate text-lg font-semibold" aria-current="page" title={c.label}>{c.label}</h1>
                ) : (
                  <button type="button" onClick={c.onClick} title={c.label}
                    className="block max-w-full truncate rounded-sm text-muted-foreground transition-colors hover:text-foreground">
                    {c.label}
                  </button>
                )}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>
      {status}
      <span className="min-w-2 flex-1" />
      {center}
      {center && <span className="min-w-2 flex-1" />}
      {children}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t.keys.title} aria-keyshortcuts={ariaKeys(KEYMAP.global.shortcuts)} onClick={nav.openShortcuts}
            className="shrink-0 text-muted-foreground">
            <Keyboard />
          </Button>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={t.keys.title} keys={KEYMAP.global.shortcuts} /></TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t.shell.search} aria-keyshortcuts={ariaKeys(KEYMAP.global.palette)} onClick={nav.openPalette}
            className="shrink-0 text-muted-foreground">
            <Search />
          </Button>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={t.shell.search} keys={KEYMAP.global.palette} /></TooltipContent>
      </Tooltip>
    </header>
  );
}

/** An icon button with its name in a tooltip (and as its accessible name). */
export function IconButton({ label, hint, children, className, ...props }: React.ComponentProps<typeof Button> & { label: string; hint?: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className={cn("shrink-0 text-muted-foreground hover:text-foreground", className)} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{hint ?? label}</TooltipContent>
    </Tooltip>
  );
}

/** A screen: its top bar panel, then its work area. */
export function Screen({ top, children, className }: { top: ReactNode; children: ReactNode; className?: string }) {
  return (
    <main className={cn("flex min-h-0 min-w-0 flex-1 flex-col gap-3", className)}>
      {top}
      {children}
    </main>
  );
}

/** A scrolling page of panels under the top bar (lists, settings). */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-auto rounded-xl", className)}>{children}</div>;
}
