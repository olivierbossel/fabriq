import { ChevronRight, Keyboard, PanelLeft, Search } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { TipWithKeys } from "./Keys";

export interface Crumb {
  label: string;
  onClick?: () => void;
}


/**
 * The 56 px top bar (48 px on short windows) of a screen (DESIGN.md: Top bar): the sidebar button, the breadcrumb (the last crumb is the screen's
 * heading) and a status; the project's step tabs in the centre; the screen's actions, the shortcuts and search on the
 * right. In the macOS desktop app it is also the window's title bar: empty parts drag the window and the left inset
 * leaves room for the window buttons.
 */
export function TopBar({ crumbs, status, center, children }: { crumbs: Crumb[]; status?: ReactNode; center?: ReactNode; children?: ReactNode }) {
  const { t } = useI18n();
  const nav = useNav();
  const inset = useTitleBarInset();
  const last = crumbs.length - 1;
  return (
    // Three columns: the tabs sit on the window's centre line whatever the name, the status or the actions.
    <header data-tauri-drag-region="deep"
      className={cn(
        "@container/top grid h-14 min-w-0 shrink-0 items-center gap-4 border-b bg-card pr-5 select-none short:h-12",
        center ? "grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)]" : "grid-cols-[minmax(0,1fr)_auto]",
        inset ? "pl-[84px]" : "pl-5",
        // Actions take the 36 px size (32 px on short windows), aligned with the step tabs.
        "[&_[data-slot=button][data-size=default]]:h-9 [&_[data-slot=button][data-size=default]]:px-3.5 [&_[data-slot=button][data-size=icon]]:size-9",
        "short:[&_[data-slot=button][data-size=default]]:h-8 short:[&_[data-slot=button][data-size=icon]]:size-8",
      )}>
      <div className="flex min-w-0 items-center gap-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t.keys.a.sidebar} aria-keyshortcuts={ariaKeys(KEYMAP.global.sidebar)} onClick={nav.openSidebar}
              className={cn("shrink-0 text-muted-foreground", !inset && "-ml-1.5")}>
              <PanelLeft />
            </Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={t.keys.a.sidebar} keys={KEYMAP.global.sidebar} /></TooltipContent>
        </Tooltip>
        <nav aria-label={t.shell.breadcrumb} className="flex min-w-0 shrink items-center">
          <ol className="flex min-w-0 items-center gap-1">
            {crumbs.map((c, i) => (
              <Fragment key={i}>
                {/* In a narrow top bar only the current crumb stays; the parents are in the sidebar and the palette. */}
                {i > 0 && <ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 text-faint @[64rem]/top:block" />}
                <li className={cn("min-w-0", i < last ? "hidden max-w-40 shrink-[2] @[64rem]/top:list-item" : "shrink")}>
                  {i === last ? (
                    <h1 className="truncate px-1 text-lg font-semibold" aria-current="page" title={c.label}>{c.label}</h1>
                  ) : (
                    <button type="button" onClick={c.onClick} title={c.label}
                      className="block max-w-full truncate rounded-sm px-1 text-muted-foreground transition-colors hover:text-foreground">
                      {c.label}
                    </button>
                  )}
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>
        {status && <div className="flex shrink-0 items-center">{status}</div>}
      </div>
      {center && <div className="justify-self-center">{center}</div>}
      <div className="flex items-center justify-end gap-4">
        {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
        <div className="-mr-1.5 flex shrink-0 items-center gap-0.5">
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
        </div>
      </div>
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

/**
 * A screen: its top bar, then its work area. `full` work areas (project steps) run edge to edge; the others (lists,
 * settings, profile) keep a 12 px margin around their cards.
 */
export function Screen({ top, children, className, full = false }: { top: ReactNode; children: ReactNode; className?: string; full?: boolean }) {
  return (
    <main className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}>
      {top}
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !full && "gap-3 p-3")}>{children}</div>
    </main>
  );
}

/** A scrolling page of panels under the top bar (lists, settings). */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-auto", className)}>{children}</div>;
}
