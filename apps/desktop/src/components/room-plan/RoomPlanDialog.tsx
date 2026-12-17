import { ROOM_PRESETS, type RoomPlan, type RoomPreset } from "@timbr/project-file";
import { Check, Plus, Redo2, TriangleAlert, Undo2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { planMenu } from "../../lib/context-menu/plan";
import { addInner, addObstacle, addOpening, dragPiece, piecesOf, turnPiece, type Piece } from "../../lib/scene/plan-pieces";
import { addSpot, type PlanUnit } from "../../lib/scene/plan-scene";
import { planProblems, removePiece, wallLine, type Pt } from "../../lib/scene/room-plan";
import { ariaKeys, KEYMAP, useShortcuts, type ShortcutDef } from "../../lib/shortcuts";
import { NumberField, SelectField } from "../Field";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";
import { PlanCanvas } from "./PlanCanvas";
import { PlanInspector } from "./PlanInspector";

/** What the window edits: the plan, and the room's settings it shows with it. */
export interface PlanDraft {
  plan: RoomPlan;
  height: number;
  preset: RoomPreset;
}

/**
 * The room plan window (DESIGN.md: Render, Room plan): the sketch on the left when there is one, the plan in the
 * middle, the chosen piece's sizes on the right. Nothing changes in the scene before "Use this room".
 */
export function RoomPlanDialog({ start, units, sketch, aside, checks, dirty = false, onUse, onClose }: {
  start: PlanDraft;
  units: readonly PlanUnit[];
  /** The sketch's panel. */
  sketch?: ReactNode;
  /** Shown over the sizes (reading again). */
  aside?: ReactNode;
  /** Lines about the units that do not fit. */
  checks?: ((draft: PlanDraft) => ReadonlyArray<{ key: string; text: string; item: string | null }>) | undefined;
  /** The draft is new (a sketch just read): leaving asks first. */
  dirty?: boolean;
  onUse: (draft: PlanDraft) => void;
  onClose: () => void;
}) {
  const { t, intl } = useI18n();
  const r = t.roomPlan;
  const [history, setHistory] = useState<{ past: PlanDraft[]; now: PlanDraft; next: PlanDraft[] }>({ past: [], now: start, next: [] });
  // The plan while a piece is dragged.
  const [live, setLive] = useState<RoomPlan | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const draft = history.now;
  const plan = live ?? draft.plan;
  const pieces = useMemo(() => piecesOf(plan), [plan]);
  const problems = useMemo(() => planProblems(plan), [plan]);
  const chosen = pieces.find((p) => p.id === selected) ?? null;
  const fmt = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);

  const change = (patch: Partial<PlanDraft>) => setHistory((h) => ({ past: [...h.past.slice(-99), h.now], now: { ...h.now, ...patch }, next: [] }));
  const edit = (next: RoomPlan) => next !== draft.plan && change({ plan: next });
  const undo = () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1]!, next: [h.now, ...h.next] } : h));
  const redo = () => setHistory((h) => (h.next.length ? { past: [...h.past, h.now], now: h.next[0]!, next: h.next.slice(1) } : h));
  const name = (p: Piece) => (p.kind === "spot" ? units.find((u) => u.id === plan.spots.find((s) => s.id === p.id)?.meuble)?.name ?? r.numbered(r.kinds.spot, p.n) : r.numbered(r.kinds[p.kind], p.n));
  const nameOf = (id: string | null) => {
    const p = pieces.find((x) => x.id === id);
    return p ? name(p) : r.plan;
  };
  const names = new Map(pieces.map((p) => {
    const w = p.kind === "wall" || p.kind === "inner" ? wallLine(plan, p.id) : null;
    return [p.id, w ? r.named(r.kinds[p.kind], p.n, fmt(w.length)) : name(p)];
  }));
  const remove = () => {
    if (!chosen) return false;
    edit(removePiece(draft.plan, chosen.id));
    setSelected(null);
  };
  const add = (made: { plan: RoomPlan; id: string }) => {
    edit(made.plan);
    setSelected(made.id);
  };
  const unplaced = units.filter((u) => !plan.spots.some((s) => s.meuble === u.id));
  const menu = (id: string | null, at: Pt | null) => {
    const piece = pieces.find((p) => p.id === id) ?? null;
    flushSync(() => setSelected(piece?.id ?? null));
    return planMenu({
      t, plan: draft.plan, unplaced, name, canUndo: history.past.length > 0, canRedo: history.next.length > 0, onUndo: undo, onRedo: redo,
      onChange: (made) => {
        edit(made.plan);
        setSelected(made.id);
      },
      onRemove: (gone) => {
        edit(removePiece(draft.plan, gone));
        setSelected(null);
      },
    }, piece, at);
  };
  const canUse = problems.length === 0 && live === null;
  const use = () => {
    if (canUse) onUse(draft);
  };
  const close = () => (history.past.length || dirty ? setLeaving(true) : onClose());

  const km = KEYMAP.roomPlan;
  const nudge = (id: string, keys: string, by: Pt): ShortcutDef => ({
    id: `plan.${id}`, keys, label: r.plan, group: "edit", inDialog: true, noPalette: true,
    when: () => chosen !== null && !leaving,
    run: () => {
      if (chosen) edit(dragPiece(draft.plan, chosen, by));
    },
  });
  const inWindow = { inDialog: true, when: () => !leaving } as const;
  useShortcuts("tool", [
    { id: "plan.use", keys: km.use, label: r.apply, group: "file", ...inWindow, run: use },
    { id: "plan.undo", keys: km.undo, label: r.undo, group: "edit", inFields: false, ...inWindow, run: undo },
    { id: "plan.redo", keys: km.redo, label: r.redo, group: "edit", inFields: false, ...inWindow, run: redo },
    { id: "plan.remove", keys: km.remove, label: r.remove, group: "edit", inDialog: true, when: () => chosen !== null && !leaving, run: remove },
    { id: "plan.turn", keys: km.turn, label: r.turn, group: "edit", inDialog: true, when: () => chosen !== null && !leaving, run: () => {
      if (chosen) edit(turnPiece(draft.plan, chosen.id));
    } },
    nudge("left", km.left, [-10, 0]), nudge("right", km.right, [10, 0]), nudge("up", km.up, [0, -10]), nudge("down", km.down, [0, 10]),
    nudge("farLeft", km.farLeft, [-100, 0]), nudge("farRight", km.farRight, [100, 0]), nudge("farUp", km.farUp, [0, -100]), nudge("farDown", km.farDown, [0, 100]),
  ], r.scope);

  const lines = useMemo(() => (checks && canUse ? checks(draft) : []), [checks, canUse, draft]);
  const addMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm"><Plus />{r.add}</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-48">
        {(["window", "door", "opening"] as const).map((k) => <DropdownMenuItem key={k} onSelect={() => add(addOpening(draft.plan, k, selected))}>{r.kinds[k]}</DropdownMenuItem>)}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => add(addInner(draft.plan, selected))}>{r.kinds.inner}</DropdownMenuItem>
        {(["pillar", "beam", "radiator", "chimney", "slope"] as const).map((k) => <DropdownMenuItem key={k} onSelect={() => add(addObstacle(draft.plan, k, selected))}>{r.kinds[k]}</DropdownMenuItem>)}
        <DropdownMenuSeparator />
        {unplaced.map((u) => <DropdownMenuItem key={u.id} onSelect={() => add(addSpot(draft.plan, u))}>{u.name}</DropdownMenuItem>)}
        {unplaced.length === 0 && <DropdownMenuItem onSelect={() => add(addSpot(draft.plan, null))}>{r.kinds.spot}</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const iconButton = (label: string, keys: Parameters<typeof ariaKeys>[0], icon: ReactNode, run: () => void, disabled: boolean) => (
    <Tooltip>
      <TooltipTrigger asChild><Button type="button" variant="ghost" size="icon-sm" aria-label={label} aria-keyshortcuts={ariaKeys(keys)} disabled={disabled} onClick={run}>{icon}</Button></TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
  const Line = ({ text, item, icon = false, action }: { text: string; item: string | null; icon?: boolean; action?: ReactNode }) => (
    <li className="flex min-w-0 items-start gap-2 text-xs">
      {icon && <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />}
      <button type="button" disabled={!item} onClick={() => setSelected(item)} className="min-w-0 flex-1 rounded-sm text-left outline-hidden enabled:hover:underline focus-visible:ring-2 focus-visible:ring-ring">{text}</button>
      {action}
    </li>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent closeLabel={r.cancel} className="flex h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,1600px)]"
        // Esc leaves the chosen piece first, then the window.
        onEscapeKeyDown={(e) => {
          if (!selected) return;
          e.preventDefault();
          setSelected(null);
        }}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border-soft pr-12 pl-5">
          <DialogTitle className="text-base">{r.title}</DialogTitle>
          <DialogDescription className="sr-only">{r.description}</DialogDescription>
          <InfoTip label={r.title}>{r.description}</InfoTip>
          <Separator orientation="vertical" className="mx-1 h-5!" />
          {addMenu}
          {iconButton(r.undo, km.undo, <Undo2 />, undo, history.past.length === 0)}
          {iconButton(r.redo, km.redo, <Redo2 />, redo, history.next.length === 0)}
          {pieces.some((p) => p.origin === "added") && <span className="ml-auto truncate text-xs text-muted-foreground">{r.legend}</span>}
        </header>
        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          {sketch && (
            <>
              <ResizablePanel id="plan-sketch" defaultSize="36%" minSize={240} className="flex min-h-0 flex-col">{sketch}</ResizablePanel>
              <ResizableHandle />
            </>
          )}
          <ResizablePanel id="plan-canvas" minSize={320} className="flex min-h-0 flex-col">
            <PlanCanvas plan={plan} pieces={pieces} names={names} selected={selected} problems={new Set(problems.map((p) => p.item))} unitName={(id) => units.find((u) => u.id === id)?.name ?? null}
              menu={menu} onSelect={setSelected} onDrag={setLive} onDrop={(p) => {
                setLive(null);
                if (p) edit(p);
              }} />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="plan-sizes" defaultSize={300} minSize={260} maxSize={400} className="flex min-h-0 flex-col">
            <ScrollArea className="min-h-0 flex-1">
              <div className="grid gap-4 px-5 py-4">
                {aside}
                {chosen ? (
                  <PlanInspector plan={plan} piece={chosen} pieces={pieces} name={name} height={draft.height} units={units} onChange={edit} onSelect={setSelected} onRemove={remove} />
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                      <NumberField label={r.ceiling} unit="mm" integer revert value={draft.height} onChange={(v) => v !== undefined && v >= 2200 && v <= 5000 && Math.round(v) !== draft.height && change({ height: Math.round(v) })} />
                      <SelectField label={r.roomType} value={draft.preset} choices={ROOM_PRESETS.filter((p) => p !== "studio").map((p) => ({ value: p, label: t.present.room.presets[p] }))} onChange={(v) => change({ preset: v as RoomPreset })} />
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <Label htmlFor="plan-cutaway" className="min-w-0 truncate">{r.cutaway}</Label>
                      <InfoTip label={r.cutaway}>{r.cutawayHint}</InfoTip>
                      <Switch id="plan-cutaway" className="ml-auto" checked={plan.cutaway} onCheckedChange={(v) => edit({ ...draft.plan, cutaway: v })} />
                    </div>
                    <p className="text-xs text-muted-foreground">{r.none}</p>
                  </>
                )}
                {(problems.length > 0 || lines.length > 0) && (
                  <ul aria-label={r.fit.label} className="grid gap-2 border-t border-border-soft pt-3">
                    {problems.map((p) => <Line key={`${p.kind}${p.item}`} icon text={r.problems[p.kind](nameOf(p.item))} item={p.item} />)}
                    {lines.map((l) => <Line key={l.key} icon text={l.text} item={l.item} />)}
                  </ul>
                )}
                {plan.notes.length > 0 && (
                  <section aria-label={r.toCheck} className="grid gap-2 border-t border-border-soft pt-3">
                    <h3 className="text-sm font-semibold">{r.toCheck}</h3>
                    <ul className="grid gap-2">
                      {plan.notes.map((n, i) => (
                        <Line key={i} item={n.item} text={`${nameOf(n.item)}: ${n.text || (n.kind === "conflict" && n.written !== null && n.plan !== null ? r.conflict(fmt(n.written), fmt(n.plan)) : r.guess)}`}
                          action={(
                            <Tooltip>
                              <TooltipTrigger asChild><Button type="button" variant="ghost" size="icon-sm" className="-my-1 size-6" aria-label={`${r.dismiss}: ${nameOf(n.item)}`} onClick={() => edit({ ...draft.plan, notes: draft.plan.notes.filter((x) => x !== n) })}><Check /></Button></TooltipTrigger>
                              <TooltipContent>{r.dismiss}</TooltipContent>
                            </Tooltip>
                          )} />
                      ))}
                    </ul>
                  </section>
                )}
                {unplaced.length > 0 && <ul className="grid gap-1 border-t border-border-soft pt-3 text-xs text-muted-foreground">{unplaced.map((u) => <li key={u.id}>{r.unplaced(u.name)}</li>)}</ul>}
              </div>
            </ScrollArea>
          </ResizablePanel>
        </ResizablePanelGroup>
        <footer className="flex h-14 shrink-0 items-center justify-end gap-2 border-t border-border-soft px-5">
          <Button type="button" variant="ghost" onClick={close}>{r.cancel}</Button>
          <Tooltip>
            <TooltipTrigger asChild><Button type="button" disabled={!canUse} aria-keyshortcuts={ariaKeys(km.use)} onClick={use}>{r.apply}</Button></TooltipTrigger>
            <TooltipContent><TipWithKeys label={r.apply} keys={km.use} /></TooltipContent>
          </Tooltip>
        </footer>
        <AlertDialog open={leaving} onOpenChange={setLeaving}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{r.discardTitle}</AlertDialogTitle>
              <AlertDialogDescription>{r.discardHint}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{r.keep}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onClose}>{r.discard}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
