import { Minimize2 } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Layout, PanelImperativeHandle } from "react-resizable-panels";
import { Button } from "@/components/ui/button";
import { ResizablePanelGroup } from "@/components/ui/resizable";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useSession } from "../../lib/session";
import { KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { Keys } from "./Keys";

/** The project screen's layout state shared with its steps: focus mode hides the top bar and folds the side panels. */
export const WorkLayoutContext = createContext<{ focus: boolean; setFocus: (focus: boolean) => void }>({ focus: false, setFocus: () => {} });

export function useWorkLayout() {
  return useContext(WorkLayoutContext);
}

/** Sizes are kept to one decimal: the session changes only when a panel really moved. */
function rounded(layout: Layout): Layout {
  return Object.fromEntries(Object.entries(layout).map(([k, v]) => [k, Math.round(v * 10) / 10]));
}

/**
 * The panels of a step, side by side, with the sizes the user left them at (kept in the session under `layoutId`; a
 * folded panel stays folded). Nothing is saved while focus mode has folded them.
 */
export function WorkPanels({ layoutId, className, children }: { layoutId: string; className?: string; children: ReactNode }) {
  const session = useSession();
  const { focus } = useWorkLayout();
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const [initial] = useState(() => session.current().panes[layoutId]);
  return (
    <ResizablePanelGroup id={layoutId} orientation="horizontal" defaultLayout={initial} className={cn("min-h-0 flex-1 overflow-hidden bg-card", className)}
      onLayoutChanged={(layout) => {
        if (focusRef.current) return;
        const panes = session.current().panes;
        session.update({ panes: { ...panes, [layoutId]: rounded(layout) } });
      }}>
      {children}
    </ResizablePanelGroup>
  );
}

type PanelRef = RefObject<PanelImperativeHandle | null>;
/** A foldable panel and the size (px) it opens to when it has never been open (a step first shown in focus mode). */
export interface Pane {
  ref: PanelRef;
  size: number;
}

const unfold = ({ ref, size }: Pane) => {
  const p = ref.current;
  if (!p) return;
  p.expand();
  if (p.isCollapsed()) p.resize(size);
};

const toggle = (pane: Pane) => {
  const p = pane.ref.current;
  if (!p) return false;
  if (p.isCollapsed()) unfold(pane);
  else p.collapse();
};

/**
 * ⌘\ folds or unfolds the step's side panel and ⌥⌘\ its second panel; focus mode folds both and gives back the
 * ones it folded when it ends. Without a side panel (`null`) nothing is registered.
 */
export function usePanelKeys(scopeName: string, primary: Pane | null, secondary?: Pane) {
  const { t } = useI18n();
  const { focus } = useWorkLayout();
  const folded = useRef<Pane[]>([]);
  const panes = useRef<Pane[]>([]);
  panes.current = [primary, secondary].filter((p): p is Pane => !!p);
  useEffect(() => {
    if (focus) {
      // A panel folded before stays folded after; one first shown in focus mode opens to its default size.
      // The effect can run twice in focus mode (a remount): what it folded the first time stays on the list.
      const open = panes.current.filter((p) => p.ref.current && !p.ref.current.isCollapsed());
      for (const p of open) p.ref.current?.collapse();
      folded.current = [...folded.current.filter((f) => !open.some((p) => p.ref === f.ref)), ...open];
    } else {
      for (const p of folded.current) unfold(p);
      folded.current = [];
    }
  }, [focus, primary === null]); // eslint-disable-line react-hooks/exhaustive-deps
  useShortcuts("step", primary && [
    { id: "panel", keys: KEYMAP.project.panel, label: t.keys.a.panel, group: "view", run: () => toggle(primary) },
    ...(secondary ? [{ id: "panel2", keys: KEYMAP.project.panel2, label: t.keys.a.panel2, group: "view" as const, run: () => toggle(secondary) }] : []),
  ], scopeName);
}

/**
 * Focus mode's only chrome: a quiet "Leave focus mode" pill at the top centre (Esc or ⇧⌘F also leave), and in the
 * macOS window a 44 px strip to drag it by, under the window buttons.
 */
export function FocusChrome() {
  const { t } = useI18n();
  const { setFocus } = useWorkLayout();
  const inset = useTitleBarInset();
  return (
    <>
      {inset && <div data-tauri-drag-region className="h-11 shrink-0 border-b bg-card" />}
      <div className={cn("pointer-events-none fixed inset-x-0 z-40 flex justify-center", inset ? "top-14" : "top-3")}>
        <Button type="button" variant="outline" size="sm" onClick={() => setFocus(false)}
          className="pointer-events-auto h-9 gap-2 rounded-full bg-card/90 text-muted-foreground shadow-sm backdrop-blur hover:text-foreground">
          <Minimize2 />
          {t.keys.focus.leave}
          <Keys keys={KEYMAP.project.leaveFocus} />
        </Button>
      </div>
    </>
  );
}
