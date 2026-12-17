import { History, Redo2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import type { ChangeLabel, ChangeTarget } from "../../lib/history-labels";
import { ariaKeys, KEYMAP, useShortcuts, type Scope } from "../../lib/shortcuts";
import type { Entry, StepView } from "../../lib/step-history";
import { TipWithKeys } from "./Keys";
import { IconButton } from "./TopBar";

export interface HistoryActions {
  view: StepView;
  /** Nothing can be undone for now: someone else has the project, a render runs. */
  disabled: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** To the point after a change; null: before the first. */
  onGo: (id: number | null) => void;
}

/**
 * Undo, Redo and the history of the step shown (DESIGN.md: Undo and history), with their keys. The list is newest
 * first, undone changes greyed above the current point; pointing at a line, or reaching it with the arrows, tells what
 * it is about so the views can light it.
 */
export function HistoryControls({ view, disabled, onUndo, onRedo, onGo, labelOf, onPoint, scope, context, hidden = false, profile = false }: HistoryActions & {
  labelOf: (e: Entry) => ChangeLabel;
  onPoint?: ((target: ChangeTarget | null) => void) | undefined;
  scope: Scope;
  context: string;
  /** Focus mode: the keys alone. */
  hidden?: boolean;
  /** Of the profile rather than of a step. */
  profile?: boolean;
}) {
  const { t } = useI18n();
  const h = t.history;
  const k = KEYMAP.history;
  const [open, setOpen] = useState(false);
  const canUndo = !disabled && view.done.length > 0;
  const canRedo = !disabled && view.undone.length > 0;
  useShortcuts(scope, [
    { id: "undo", keys: k.undo, label: h.undo, group: "edit", inFields: "applied", inDialog: open, run: () => (canUndo ? onUndo() : false) },
    { id: "redo", keys: k.redo, label: h.redo, group: "edit", inFields: "applied", inDialog: open, run: () => (canRedo ? onRedo() : false) },
    { id: "history", keys: k.list, label: h.title, group: "edit", inDialog: open, when: () => !hidden, run: () => setOpen((o) => !o) },
  ], context);

  const [next, prev] = [view.undone[0], view.done[0]];
  const point = useRef(onPoint);
  point.current = onPoint;
  useEffect(() => {
    if (!open) point.current?.(null);
  }, [open]);
  useEffect(() => () => point.current?.(null), []);
  if (hidden) return null;
  return (
    <div role="group" aria-label={h.title} className="flex shrink-0 items-center gap-0.5">
      <IconButton label={h.undo} hint={<TipWithKeys label={prev ? h.undoOf(labelOf(prev).text) : h.undo} keys={k.undo} />} aria-keyshortcuts={ariaKeys(k.undo)} disabled={!canUndo} onClick={onUndo}><Undo2 /></IconButton>
      <IconButton label={h.redo} hint={<TipWithKeys label={next ? h.redoOf(labelOf(next).text) : h.redo} keys={k.redo} />} aria-keyshortcuts={ariaKeys(k.redo)} disabled={!canRedo} onClick={onRedo}><Redo2 /></IconButton>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={h.title} aria-keyshortcuts={ariaKeys(k.list)} className="shrink-0 text-muted-foreground hover:text-foreground @max-[1023px]/top:sr-only"><History /></Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent className="max-w-64"><TipWithKeys label={h.title} keys={k.list} /></TooltipContent>
        </Tooltip>
        <PopoverContent align="end" collisionPadding={12} className="w-80 p-0" onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[aria-current]")?.focus();
        }}>
          <HistoryList view={view} disabled={disabled} labelOf={labelOf} onGo={onGo} onPoint={onPoint} hint={profile ? h.profileHint : h.hint} empty={profile ? h.emptyProfile : h.empty} />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function HistoryList({ view, disabled, labelOf, onGo, onPoint, hint, empty }: Pick<HistoryActions, "view" | "disabled" | "onGo"> & {
  labelOf: (e: Entry) => ChangeLabel;
  onPoint?: ((target: ChangeTarget | null) => void) | undefined;
  hint: string;
  empty: string;
}) {
  const { t, intl } = useI18n();
  const h = t.history;
  const time = useMemo(() => new Intl.DateTimeFormat(intl, { hour: "2-digit", minute: "2-digit" }), [intl]);
  const list = useRef<HTMLDivElement>(null);
  const rows: Array<{ entry: Entry | null; label: ChangeLabel }> = [
    ...[...view.undone].reverse().map((entry) => ({ entry, label: labelOf(entry) })),
    ...view.done.map((entry) => ({ entry, label: labelOf(entry) })),
    { entry: null, label: { text: h.start, target: null } },
  ];
  const at = view.done[0]?.id ?? null;
  const step = (by: number) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[Math.min(all.length - 1, Math.max(0, i + by))]?.focus();
  };
  return (
    <>
      <div className="border-b border-border-soft px-4 py-3">
        <h2 className="text-sm font-semibold">{h.title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{rows.length > 1 ? hint : empty}</p>
      </div>
      {rows.length > 1 && (
        <div ref={list} role="group" aria-label={h.title} className="grid max-h-96 gap-px overflow-y-auto p-1.5" onPointerLeave={() => onPoint?.(null)}
          onKeyDown={(e) => {
            const by = { ArrowDown: 1, ArrowUp: -1, Home: -rows.length, End: rows.length }[e.key];
            if (by === undefined) return;
            e.preventDefault();
            step(by);
          }}>
          {rows.map(({ entry, label }) => {
            const current = (entry?.id ?? null) === at;
            return (
              <button key={entry?.id ?? "start"} type="button" aria-current={current || undefined} aria-disabled={disabled || undefined}
                onClick={() => !disabled && !current && onGo(entry?.id ?? null)}
                // The arrows go on from the line pointed at; a pointer at rest where the list opens points at nothing.
                onPointerMove={(e) => {
                  if (!e.movementX && !e.movementY) return;
                  e.currentTarget.focus({ preventScroll: true });
                  onPoint?.(label.target);
                }} onFocus={() => onPoint?.(label.target)} onBlur={() => onPoint?.(null)}
                className={cn("flex min-h-9 min-w-0 items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-sm outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                  entry?.undone && "text-faint", current && "bg-primary-soft font-medium text-primary-ink hover:bg-primary-soft")}>
                <span className="min-w-0 flex-1 truncate" data-tip-cut={label.text}>{label.text}</span>
                {entry?.undone && <span className="sr-only">{h.undone}</span>}
                {entry && <span className={cn("shrink-0 text-2xs tabular-nums", !current && "text-faint")}>{time.format(entry.at)}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
