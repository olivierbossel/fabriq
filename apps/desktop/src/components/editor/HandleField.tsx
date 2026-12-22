import { resolvedNodeOf, setHandle, setHandleOffset, withHandleOffset, type ApplyScope, type DesignRef, type HandleRef, type HandleScope } from "@timbr/engine";
import { Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";
import { elevationGeometry } from "../../lib/elevation-geometry";
import { isMacPlatform } from "../../lib/shortcuts/store";
import { handleValue, sameHandle } from "../../lib/editor/finish";
import { InfoTip } from "../InfoTip";
import { useEditor } from "./context";
import { MmField } from "./fields";
import { Group, OptionCards } from "./OptionCards";
import { Picture, type PictureName } from "./pictures";

/** The key that moves every handle of a kind, as each system names it (Shift while dragging a handle). */
export const MOVE_ALL_KEY = isMacPlatform() ? "⇧" : "Shift";

export const HANDLE_FINISHES = ["steel", "black", "brass", "white"] as const;
/** Display colours of the handle finishes (data, the same in both themes). */
export const FINISH_COLORS: Record<string, string> = { steel: "#9ea3a6", black: "#2b2d2e", brass: "#b08d57", white: "#f4f4f2" };

const pictureOf = (h: HandleRef): PictureName =>
  h.kind === "model" ? (`handle_${h.style ?? "bar"}` as PictureName) : h.kind === "push" ? "handle_push" : h.kind === "predrill" ? "handle_predrill" : "handle_none";

/** Opens the handle catalogue of what is selected. */
export const OPEN_HANDLES_EVENT = "timbr:editor-handles";

/** Short name of a handle choice. */
export function handleName(t: Messages, h: HandleRef, hardwareName: (id: string | undefined) => string | undefined): string {
  if (h.kind !== "model") return t.ed.handle.modes[h.kind];
  const parts = [hardwareName(h.hardwareId) ?? t.ed.handle.modes.model, t.ed.handle.styles[h.style ?? "bar"]];
  if (h.finish) parts.push(t.ed.handle.finishes[h.finish as keyof Messages["ed"]["handle"]["finishes"]] ?? h.finish);
  return parts.join(" · ");
}

/**
 * The handle of a front or drawers: the choice in use (with a "Default" badge when inherited), recent handles as
 * one-click circles, and the catalogue.
 */
export function HandleField({ target }: { target: DesignRef }) {
  const api = useEditor();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  // The right-click menu of a front or a drawer opens its catalogue.
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN_HANDLES_EVENT, on);
    return () => window.removeEventListener(OPEN_HANDLES_EVENT, on);
  }, []);
  const cabinetLevel = !target.front && target.elementId === undefined;
  const resolved = handleValue(api.design, target, api.profile);
  if (!resolved) return null;
  // The cabinet's own handle is its own when set on it; else it comes from the design or the profile.
  const v = cabinetLevel ? { ...resolved, inherited: !api.design.cabinets.find((c) => c.id === target.cabinetId)?.handle } : resolved;
  const hw = (id: string | undefined) => api.profile.hardware.find((h) => h.id === (id ?? api.profile.construction.handleId))?.name;
  const apply = (h: HandleRef | undefined, scope: ApplyScope) => {
    // Another model keeps the handle where it was moved to; recent handles are remembered without a position.
    const placed = h && (h.kind === "model" || h.kind === "predrill") && !h.offset && (v.handle.kind === "model" || v.handle.kind === "predrill") ? withHandleOffset(h, v.handle.offset) : h;
    api.apply(setHandle(api.design, target, placed, cabinetLevel ? "cabinet" : scope));
    if (h) api.rememberHandle(withHandleOffset(h, undefined));
  };
  const recent = api.recentHandles.filter((h) => !sameHandle(h, v.handle)).slice(0, 4);
  return (
    <div role="group" aria-label={t.ed.handle.title} className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{t.ed.handle.title}</span>
      <button type="button" onClick={() => setOpen(true)}
        className="flex h-12 min-w-0 items-center gap-3 rounded-md border bg-card px-2 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Picture name={pictureOf(v.handle)} className="h-8! w-11! shrink-0" />
        <span className="min-w-0 flex-1 truncate text-sm">{handleName(t, v.handle, hw)}</span>
        {v.inherited && <Badge variant="count" data-tip={t.ed.colour.defaultHint}>{t.ed.colour.default}</Badge>}
        <Pencil aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">{t.ed.handle.change}</span>
      </button>
      <span className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.ed.colour.recent}>
        {recent.map((h, i) => (
          <Tooltip key={i}>
            <TooltipTrigger asChild>
              <button type="button" aria-label={handleName(t, h, hw)} onClick={() => apply(h, "element")}
                className="grid size-7 place-items-center rounded-full border bg-card transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <Picture name={pictureOf(h)} className="h-4! w-6!" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{handleName(t, h, hw)}</TooltipContent>
          </Tooltip>
        ))}
        <Button type="button" variant="outline" size="icon-xs" className="rounded-full" aria-label={t.ed.handle.catalogue} onClick={() => setOpen(true)}><Plus /></Button>
      </span>
      <HandlePosition target={target} handle={v.handle} inherited={v.inherited} cabinetLevel={cabinetLevel} />
      {open && <HandleCatalogue current={v.handle} inherited={v.inherited} scoped={!cabinetLevel} onClose={() => setOpen(false)} onApply={apply} />}
    </div>
  );
}

/**
 * Where the handle sits: X and Y offsets from its preset position, applied to this front, its kind, the cabinet or every
 * cabinet. A handle that a front's edge stops shows the offset in use under the fields.
 */
function HandlePosition({ target, handle, inherited, cabinetLevel }: { target: DesignRef; handle: HandleRef; inherited: boolean; cabinetLevel: boolean }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const h = t.ed.handle;
  const scopes: HandleScope[] = cabinetLevel ? ["cabinet", "design"] : ["element", "type", "cabinet", "design"];
  const [scope, setScope] = useState<HandleScope>(scopes[0]!);
  if (handle.kind !== "model" && handle.kind !== "predrill") return null;
  const offset = handle.offset ?? {};
  const moved = !!(offset.x || offset.z);
  const commit = (next: { x?: number; z?: number } | undefined) => api.apply(setHandleOffset(api.design, target, next, scope, api.profile));
  const used = cabinetLevel ? undefined : usedOffset(api, target);
  const stopped = used && (Math.abs(used.x - (offset.x ?? 0)) > 0.05 || Math.abs(used.z - (offset.z ?? 0)) > 0.05) ? used : undefined;
  const fmt = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(v);
  return (
    <div role="group" aria-label={h.offset} className="grid gap-2 pt-1">
      <span className="flex items-center gap-1">
        <span className="text-xs font-medium text-muted-foreground">{h.offset}</span>
        <InfoTip label={h.offset}>{h.offsetHint(MOVE_ALL_KEY)}</InfoTip>
        {moved && inherited && <Badge variant="count" data-tip={t.ed.colour.defaultHint}>{t.ed.colour.default}</Badge>}
        <Button type="button" variant="ghost" size="icon-xs" className="ml-auto" disabled={!moved} aria-label={t.cm.resetHandle} data-tip={t.cm.resetHandle} onClick={() => commit(undefined)}><RotateCcw /></Button>
      </span>
      <div className="grid grid-cols-2 gap-2">
        <MmField label={h.offsetX} name="handle-offset-x" value={offset.x ?? 0} min={-2000} max={2000} onCommit={(x) => commit({ ...offset, x })} />
        <MmField label={h.offsetZ} name="handle-offset-z" value={offset.z ?? 0} min={-2000} max={2000} onCommit={(z) => commit({ ...offset, z })} />
      </div>
      {stopped && <p className="text-2xs text-muted-foreground" role="status">{h.offsetStopped(fmt(stopped.x), fmt(stopped.z))}</p>}
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="text-xs text-muted-foreground">{h.offsetScope}</span>
        <Select value={scope} onValueChange={(v) => setScope(v as HandleScope)}>
          <SelectTrigger size="sm" aria-label={h.offsetScope} className="min-w-0 flex-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            {scopes.map((s) => <SelectItem key={s} value={s}>{s === "design" ? h.scopeDesign : t.ed.colour.scopes[s]}</SelectItem>)}
          </SelectContent>
        </Select>
      </span>
    </div>
  );
}

/** The offset a front's edges let the handle have, as drawn; undefined when it is drawn as asked or not drawn. */
function usedOffset(api: ReturnType<typeof useEditor>, target: DesignRef): { x: number; z: number } | undefined {
  const cab = api.build.cabinets.find((c) => c.id === target.cabinetId);
  const node = target.nodeId ? resolvedNodeOf(api.design, target, api.profile) : undefined;
  if (!cab || !node) return undefined;
  const drawers = target.elementId !== undefined;
  const fronts = elevationGeometry(cab).fronts.filter((f) => f.source.startsWith(`${node.path}/`) && (drawers ? f.kind === "drawer" : f.kind === "door" || f.kind === "flap"));
  return fronts.map((f) => f.handlePlace?.offset).find((o) => o !== undefined);
}

function HandleCatalogue({ current, inherited, scoped, onClose, onApply }: {
  current: HandleRef;
  inherited: boolean;
  /** Offers the apply scope (not for the cabinet's own handle). */
  scoped: boolean;
  onClose: () => void;
  onApply: (h: HandleRef | undefined, scope: ApplyScope) => void;
}) {
  const api = useEditor();
  const { t } = useI18n();
  const h = t.ed.handle;
  const models = api.profile.hardware.filter((x) => x.kind === "handle");
  const [draft, setDraft] = useState<HandleRef>(current);
  const [scope, setScope] = useState<ApplyScope>("element");
  const model = draft.kind === "model" ? draft : null;
  const setModel = (patch: Partial<Extract<HandleRef, { kind: "model" }>>) =>
    setDraft((d) => {
      const base: Extract<HandleRef, { kind: "model" }> = d.kind === "model" ? d : { kind: "model" };
      const next = { ...base, ...patch } as Record<string, unknown>;
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
      return next as HandleRef;
    });
  const selectedModel = models.find((m) => m.id === (model?.hardwareId ?? api.profile.construction.handleId));
  const inUse = usedHandles(api.design, api.cabinetId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusChosen} className="grid max-h-[calc(100vh-4rem)] max-w-[min(54rem,calc(100vw-4rem))] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 sm:max-w-[min(54rem,calc(100vw-4rem))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{h.catalogue}<InfoTip label={h.catalogue}>{h.catalogueHint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{h.catalogueHint}</DialogDescription>
        </DialogHeader>
        <Tabs value={draft.kind} orientation="vertical" onValueChange={(k) => setDraft(k === "model" ? (current.kind === "model" ? current : { kind: "model" }) : ({ kind: k } as HandleRef))}
          className="grid min-h-0 grid-cols-[11rem_minmax(0,1fr)_14rem] gap-5">
          <TabsList className="h-auto flex-col items-stretch gap-1 self-start">
            {(["model", "push", "predrill", "none"] as const).map((k) => (
              <TabsTrigger key={k} value={k} className="h-10 justify-start gap-2 px-2">
                <Picture name={k === "model" ? "handle_bar" : `handle_${k}` as PictureName} className="h-5! w-7!" />{h.modes[k]}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="grid min-h-0 content-start gap-4 overflow-auto pr-1">
            {model ? (
              <>
                <Group label={h.model}>
                  {models.length === 0 ? <p className="text-muted-foreground">{h.noModel}</p> : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2" role="radiogroup" aria-label={h.model}>
                      {models.map((m) => (
                        <button key={m.id} type="button" role="radio" aria-checked={selectedModel?.id === m.id} onClick={() => setModel({ hardwareId: m.id })}
                          className={cn("grid gap-0.5 rounded-lg border p-2.5 text-left transition-colors hover:border-input hover:bg-accent", selectedModel?.id === m.id && "border-highlight bg-primary-soft ring-1 ring-highlight")}>
                          <span className="truncate text-sm">{m.name}</span>
                          <span className="text-2xs text-muted-foreground">{m.holeSpacing ? h.spacing(String(m.holeSpacing)) : h.oneHole}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </Group>
                <Group label={h.style}>
                  <OptionCards label={h.style} value={model.style ?? "bar"} onChange={(v) => setModel({ style: v === "bar" ? undefined : v })}
                    options={(["bar", "knob", "edge"] as const).map((s) => ({ value: s, label: h.styles[s], picture: `handle_${s}` as PictureName }))} />
                </Group>
                <Group label={h.finish}>
                  <div className="flex gap-2" role="radiogroup" aria-label={h.finish}>
                    {HANDLE_FINISHES.map((f) => (
                      <Tooltip key={f}>
                        <TooltipTrigger asChild>
                          <button type="button" role="radio" aria-checked={(model.finish ?? "steel") === f} aria-label={h.finishes[f]}
                            onClick={() => setModel({ finish: f === "steel" ? undefined : f })}
                            className={cn("size-8 rounded-full border border-chip-border transition-transform hover:scale-110", (model.finish ?? "steel") === f && "ring-2 ring-highlight ring-offset-2 ring-offset-popover")}
                            style={{ backgroundColor: FINISH_COLORS[f] }} />
                        </TooltipTrigger>
                        <TooltipContent>{h.finishes[f]}</TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                </Group>
                <div className="grid grid-cols-2 gap-4">
                  <Group label={h.orientation}>
                    <OptionCards label={h.orientation} columns={2} value={model.orientation ?? "vertical"} onChange={(v) => setModel({ orientation: v })}
                      options={[{ value: "vertical", label: h.vertical, picture: "hinged_left" }, { value: "horizontal", label: h.horizontal, picture: "drawers_1" }]} />
                  </Group>
                  <Group label={h.position}>
                    <OptionCards label={h.position} value={model.position ?? "middle"} onChange={(v) => setModel({ position: v })}
                      options={(["top", "middle", "bottom"] as const).map((p) => ({ value: p, label: h.positions[p], picture: p === "top" ? "drop_down" : p === "bottom" ? "lift_up" : "hinged_left" }))} />
                  </Group>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">{draft.kind === "push" ? h.pushNote : draft.kind === "predrill" ? h.predrillNote : h.noneNote}</p>
            )}
            {inUse.length > 0 && (
              <Group label={h.inUse}>
                <div className="flex flex-wrap gap-1.5">
                  {inUse.map((u, i) => (
                    <Button key={i} type="button" variant="outline" size="sm" onClick={() => setDraft(u)}>
                      <Picture name={pictureOf(u)} className="h-4! w-6!" />{handleName(t, u, (id) => models.find((m) => m.id === (id ?? api.profile.construction.handleId))?.name)}
                    </Button>
                  ))}
                </div>
              </Group>
            )}
          </div>
          <aside className="grid content-start gap-4 rounded-xl bg-muted/60 p-4">
            <Picture name={pictureOf(draft)} className="h-20! w-full!" />
            <span className="text-sm font-semibold">{handleName(t, draft, (id) => models.find((m) => m.id === (id ?? api.profile.construction.handleId))?.name)}</span>
            {scoped && <RadioGroup value={scope} onValueChange={(v) => setScope(v as ApplyScope)} aria-label={t.ed.colour.scope} className="gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t.ed.colour.scope}</span>
              {(["element", "type", "cabinet"] as const).map((s) => (
                <Label key={s} className="flex items-center gap-2 text-sm font-normal text-foreground"><RadioGroupItem value={s} />{t.ed.colour.scopes[s]}</Label>
              ))}
            </RadioGroup>}
          </aside>
        </Tabs>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <Button type="button" variant="ghost" disabled={inherited} onClick={() => { onApply(undefined, scope); onClose(); }}>{t.ed.colour.reset}</Button>
          <span className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t.ed.width.cancel}</Button>
            <Button type="button" onClick={() => { onApply(draft, scope); onClose(); }}>{h.apply}</Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Handles set anywhere in a cabinet (the "in this cabinet" strip). */
function usedHandles(design: ReturnType<typeof useEditor>["design"], cabinetId: string): HandleRef[] {
  const out: HandleRef[] = [];
  const add = (h: HandleRef | undefined) => { if (h && !out.some((x) => sameHandle(x, h))) out.push(h); };
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return out;
  add(cab.handle);
  const visit = (n: (typeof cab.columns)[number]["root"]) => {
    add(n.handle);
    add(n.front?.handle);
    for (const e of n.elements ?? []) if (e.type === "drawers") add(e.handle);
    n.split?.children.forEach(visit);
  };
  for (const col of cab.columns) { add(col.handle); visit(col.root); }
  return out.slice(0, 6);
}

/** Opens a picker on the current choice rather than on the title's info tip. */
function focusChosen(e: Event) {
  const root = e.currentTarget as HTMLElement | null;
  const target = root?.querySelector<HTMLElement>('[aria-checked="true"], [data-state="on"], [data-state="checked"]');
  if (target) {
    e.preventDefault();
    target.focus();
  }
}
