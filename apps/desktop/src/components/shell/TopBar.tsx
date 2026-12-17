import { ChevronDown, ChevronLeft, ChevronRight, Keyboard, Search } from "lucide-react";
import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { showSplash } from "../../lib/splash";
import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { BrandMark } from "../BrandMark";
import { TipWithKeys } from "./Keys";
import { OverlayActions, useOverlayTab } from "./Overlay";

export interface Crumb {
  label: string;
  onClick?: () => void;
}


/**
 * The 56 px top bar (48 px on short windows) of the project in the main window (DESIGN.md: Top bar): the logo, the project's name
 * (a button that opens Projects) and a status; the step tabs in the centre; the actions, the shortcuts and search on
 * the right. In the macOS desktop app it is also the window's title bar: empty parts drag the window and the left inset
 * leaves room for the window buttons.
 *
 * Inside an overlay tab the same call puts the status and actions in the overlay's header, and parent crumbs become a
 * back link over the page (the tab names the screen).
 */
export function TopBar(props: { crumbs: Crumb[]; status?: ReactNode; center?: ReactNode; children?: ReactNode }) {
  const tab = useOverlayTab();
  return tab ? <TabBar {...props} /> : <WindowBar {...props} />;
}

function WindowBar({ crumbs, status, center, children }: { crumbs: Crumb[]; status?: ReactNode; center?: ReactNode; children?: ReactNode }) {
  const { t } = useI18n();
  const nav = useNav();
  const inset = useTitleBarInset();
  const title = crumbs[crumbs.length - 1]?.label ?? "";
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
        {/* In a narrow window (1280 px inside the bar) the cupboard alone: the project's name needs the room. */}
        <BrandMark className="@max-[1279px]/top:w-[30px]" />
        <h1 className="min-w-0 text-lg font-semibold">
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" onClick={() => nav.openOverlay("projects")} aria-keyshortcuts={ariaKeys(KEYMAP.global.projects)}
                className="group flex max-w-full min-w-0 items-center gap-1 rounded-md py-1 pr-1.5 pl-1.5 outline-hidden transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                <span className="truncate" title={title}>{title}</span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
              </button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={t.overlay.projectsHint} keys={KEYMAP.global.projects} /></TooltipContent>
          </Tooltip>
        </h1>
        {status && <div className="flex shrink-0 items-center">{status}</div>}
      </div>
      {center && <div className="justify-self-center">{center}</div>}
      <div className="flex items-center justify-end gap-4">
        {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
        {/* Temporary: to see the splash screen again while it is being designed. */}
        <Button variant="outline" size="sm" onClick={showSplash}>Splashscreen</Button>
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

/** A screen's bar inside an overlay tab: status and actions in the header, a back link to the parent crumb. */
function TabBar({ crumbs, status, children }: { crumbs: Crumb[]; status?: ReactNode; children?: ReactNode }) {
  const { t } = useI18n();
  const parent = crumbs.length > 1 ? crumbs[crumbs.length - 2] : undefined;
  const title = crumbs[crumbs.length - 1]?.label ?? "";
  return (
    <>
      {(status || children) && (
        <OverlayActions>
          {status && <div className="flex min-w-0 shrink items-center">{status}</div>}
          {children}
        </OverlayActions>
      )}
      {parent && (
        <nav aria-label={t.shell.breadcrumb} className="flex min-w-0 shrink-0 items-center gap-1 px-4 pt-3">
          <button type="button" onClick={parent.onClick}
            className="flex shrink-0 items-center gap-1 rounded-md py-1 pr-2 pl-1 text-muted-foreground outline-hidden transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft aria-hidden="true" className="size-4" />
            <span className="sr-only">{t.overlay.back(parent.label)}</span>
            <span aria-hidden="true">{parent.label}</span>
          </button>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
          <h2 className="min-w-0 truncate px-1 text-base font-semibold" aria-current="page" title={title}>{title}</h2>
        </nav>
      )}
    </>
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
  // In an overlay tab the screen is the tab's body (its landmark is the overlay's dialog).
  const Tag = useOverlayTab() ? "div" : "main";
  return (
    <Tag className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}>
      {top}
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !full && "gap-3 p-3")}>{children}</div>
    </Tag>
  );
}

/** A scrolling page of panels under the top bar (lists, settings). */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-h-0 flex-1 overflow-auto", className)}>{children}</div>;
}
