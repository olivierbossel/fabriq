import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { createContext, Suspense, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { cycledTab, SHOWN_OVERLAY_TABS, type OverlayTab } from "../../lib/nav";
import { ariaKeys, KEYMAP, leftBy, ScreenScopeContext, useShortcuts, type Keys } from "../../lib/shortcuts";
import { ContextMenuHost } from "../context-menu/ContextMenu";
import { ScreenLoading } from "../ScreenLoading";
import { WorkspaceMenu } from "../workspace/WorkspaceMenu";
import { Keys as KeyCaps, TipWithKeys } from "./Keys";

/** The tab a screen is shown in, while it is shown in the overlay: whether it is the active tab, and its header slot. */
export interface OverlayTabState {
  tab: OverlayTab;
  label: string;
  active: boolean;
  /** The overlay header's slot for the active tab's status and actions. */
  actions: HTMLElement | null;
}

export const OverlayTabContext = createContext<OverlayTabState | null>(null);

/** The overlay tab the calling screen is shown in; null in the main window. */
export function useOverlayTab(): OverlayTabState | null {
  return useContext(OverlayTabContext);
}

/** Puts its children in the overlay's header while their tab is the active one (a screen's status and actions). */
export function OverlayActions({ children }: { children: ReactNode }) {
  const tab = useOverlayTab();
  if (!tab?.active || !tab.actions) return null;
  return createPortal(children, tab.actions);
}

/** Each tab's key (DESIGN.md: Keyboard). */
export const TAB_KEYS: Record<OverlayTab, Keys> = {
  projects: KEYMAP.global.projects,
  library: KEYMAP.global.library,
  textures: KEYMAP.global.textures,
  mtextur: KEYMAP.global.browseMtextur,
  profile: KEYMAP.global.profile,
  settings: KEYMAP.global.settings,
};

/**
 * The overlay over the project (DESIGN.md: Overlay): one near-fullscreen panel with the tabs Projects, Library,
 * Textures, mtextur, Profile and Settings. Esc, the close button or a click in the margin closes it (inner sheets and
 * menus first); without a project it cannot be closed. A tab loads on its first visit and stays mounted while the
 * overlay is open. The strip over the title bar keeps the window draggable.
 */
export function Overlay({ tab, dismissible, onTab, onClose, render, tabHints }: {
  tab: OverlayTab | null;
  dismissible: boolean;
  onTab: (tab: OverlayTab) => void;
  onClose: () => void;
  render: (tab: OverlayTab) => ReactNode;
  /** Tooltip lines that replace a tab's hint (the profile in use). */
  tabHints?: Partial<Record<OverlayTab, ReactNode>>;
}) {
  const { t } = useI18n();
  const o = t.overlay;
  const open = tab !== null;
  const [visited, setVisited] = useState<ReadonlySet<OverlayTab>>(new Set());
  const [actions, setActions] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // Tabs stay mounted while the overlay is open; closing it lets them go (each reloads on the next visit).
    setVisited((v) => (tab === null ? (v.size ? new Set() : v) : v.has(tab) ? v : new Set(v).add(tab)));
  }, [tab]);

  const a = t.keys.a;
  useShortcuts("overlay", open ? [
    // Esc is Radix's (inner layers close first): listed here, and the key goes on.
    { id: "overlay.close", keys: KEYMAP.overlay.close, label: a.closeOverlay, group: "general", noPalette: true, run: () => false, when: () => dismissible },
    { id: "overlay.nextTab", keys: KEYMAP.overlay.nextTab, label: a.nextTab, group: "goTo", onControls: true, run: () => onTab(cycledTab(SHOWN_OVERLAY_TABS, tab!, 1)) },
    { id: "overlay.previousTab", keys: KEYMAP.overlay.previousTab, label: a.previousTab, group: "goTo", onControls: true, run: () => onTab(cycledTab(SHOWN_OVERLAY_TABS, tab!, -1)) },
  ] : null, open ? o.tabs[tab] : undefined);

  const states = useMemo(() => new Map(SHOWN_OVERLAY_TABS.map((id) => [id, {
    state: { tab: id, label: o.tabs[id], active: id === tab, actions } satisfies OverlayTabState,
    scope: { scope: "overlay" as const, active: id === tab, context: o.tabs[id] },
  }])), [o, tab, actions]);

  // The keyboard goes to the tab's page when the overlay opens and when a key changes the tab (the page's own keys,
  // ↑ ↓ on Projects, work at once); a click on a tab keeps the focus on it.
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tab) return;
    const frame = requestAnimationFrame(() => {
      const panel = body.current?.querySelector<HTMLElement>(`[data-overlay-tab="${tab}"]`);
      const active = document.activeElement;
      const onTab = active instanceof HTMLElement && active.getAttribute("role") === "tab" && active.getAttribute("aria-selected") === "true";
      if (panel && !onTab && !panel.contains(active)) panel.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [tab]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && dismissible && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 duration-150 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none dark:bg-black/55" />
        <DialogPrimitive.Content data-overlay aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            if (!dismissible) return e.preventDefault();
            // The mouse's forward button opens the same tab again.
            const was = tab;
            if (was) leftBy(() => onTab(was));
          }}
          // Toasts and the native title bar are outside: a click there never closes the overlay.
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onClick={(e) => e.target === e.currentTarget && dismissible && onClose()}
          className="fixed inset-0 z-50 outline-none duration-150 ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-1 motion-reduce:animate-none">
          <DialogPrimitive.Title className="sr-only">{o.label}</DialogPrimitive.Title>
          {/* Over the window's title bar: drags the window, as the top bar under it would. */}
          <div data-tauri-drag-region className="absolute inset-x-0 top-0 h-(--top-bar)" onClick={(e) => e.stopPropagation()} />
          {open && (
            <Tabs value={tab} onValueChange={(v) => onTab(v as OverlayTab)} activationMode="manual"
              className="absolute inset-x-6 top-(--top-bar) bottom-6 gap-0 overflow-hidden rounded-xl border bg-background shadow-2xl max-[1100px]:inset-x-4 max-[1100px]:bottom-4 dark:shadow-none">
              <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-card pr-3 pl-3 short:h-12">
                <TabsList aria-label={o.label} className="h-10 shrink-0 gap-0.5 rounded-lg bg-muted p-0.5 short:h-9">
                  {SHOWN_OVERLAY_TABS.map((id) => (
                    <Tooltip key={id}>
                      <TooltipTrigger asChild>
                        <TabsTrigger value={id} aria-keyshortcuts={ariaKeys(TAB_KEYS[id])}
                          className="h-9 flex-none rounded-md px-3.5 text-sm max-[1100px]:px-2.5 font-normal text-muted-foreground shadow-none hover:text-foreground aria-selected:bg-card aria-selected:font-medium aria-selected:text-foreground aria-selected:shadow-xs short:h-8 dark:aria-selected:border-transparent dark:aria-selected:bg-input">
                          {o.tabs[id]}
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent className="flex max-w-72 items-center gap-2">
                        <span>{tabHints?.[id] ?? o.hints[id]}</span>
                        <KeyCaps keys={TAB_KEYS[id]} />
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </TabsList>
                <div ref={setActions}
                  className={cn("ml-auto flex min-w-0 items-center justify-end gap-2",
                    "[&_[data-slot=button][data-size=default]]:h-9 [&_[data-slot=button][data-size=default]]:px-3.5 [&_[data-slot=button][data-size=icon]]:size-9",
                    "short:[&_[data-slot=button][data-size=default]]:h-8 short:[&_[data-slot=button][data-size=icon]]:size-8")} />
                <WorkspaceMenu />
                {dismissible && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={o.close} aria-keyshortcuts="Escape" onClick={onClose}
                        className="size-9 shrink-0 text-muted-foreground hover:text-foreground short:size-8">
                        <X />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="flex items-center gap-2">
                      <TipWithKeys label={o.close} keys={KEYMAP.overlay.close} />
                      {/* From the mtextur site Esc may not reach the page: ⌘W (File › Close) always does. */}
                      {tab === "mtextur" && <><span aria-hidden="true" className="opacity-60">/</span><KeyCaps keys="mod+w" /></>}
                    </TooltipContent>
                  </Tooltip>
                )}
              </header>
              <div ref={body} className="relative min-h-0 flex-1">
                {SHOWN_OVERLAY_TABS.filter((id) => visited.has(id) || id === tab).map((id) => (
                  <TabsContent key={id} value={id} forceMount tabIndex={-1} data-overlay-tab={id}
                    className="absolute inset-0 flex min-h-0 flex-col outline-none data-[state=inactive]:hidden">
                    <OverlayTabContext.Provider value={states.get(id)!.state}>
                      <ScreenScopeContext.Provider value={states.get(id)!.scope}>
                        <Suspense fallback={<div className="flex min-h-0 flex-1 p-3"><ScreenLoading /></div>}>
                          {render(id)}
                        </Suspense>
                      </ScreenScopeContext.Provider>
                    </OverlayTabContext.Provider>
                  </TabsContent>
                ))}
              </div>
            </Tabs>
          )}
          <ContextMenuHost />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
