import { setMaterial, setPanel, setTexture, type ApplyScope, type Board, type MaterialSlot } from "@timbr/engine";
import { Check, Pencil, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { boardGroups, boardsForSlot, materialRef, slotValue } from "../../lib/editor/finish";
import type { Selection } from "../../lib/editor/selection";
import { Chip } from "../Chip";
import { GenericPanelsDialog } from "../GenericPanelsDialog";
import { recentTextures, TextureButton, TexturePickerDialog } from "../textures/TexturePicker";
import { withTexture } from "../../lib/textures/decor";
import { textureLabel, textureThumb, useTexturesVersion } from "../../lib/textures/service";
import { InfoTip } from "../InfoTip";
import { useEditor } from "./context";

/**
 * What one slot of the selection is made of: the panel in use with a "Default" badge when it is inherited, the recent
 * ones as one-click circles, and the picker (swatches by kind, a preview and the apply scope); then its texture.
 */
export function ColourField({ sel, slot, label }: { sel: Selection; slot: MaterialSlot; label?: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const v = slotValue(api.design, sel, slot, api.profile);
  const choices = boardsForSlot(api.profile.boards, slot);
  const recent = api.recentBoards.map((id) => choices.find((b) => b.id === id)).filter((b): b is Board => !!b && b.id !== v.boardId).slice(0, 5);
  const title = label ?? t.ed.colour.slots[slot];
  const apply = (boardId: string | undefined, scope: ApplyScope) => {
    const ref = materialRef(api.design, sel);
    // Another panel keeps the texture; back to the default, both go.
    api.apply(boardId ? setPanel(api.design, ref, boardId, scope, api.profile, slot) : setMaterial(api.design, ref, undefined, scope, slot));
    if (boardId) api.rememberBoard({ boardId });
  };
  return (
    <div role="group" aria-label={title} className="grid gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{title}</span>
      <button type="button" onClick={() => setOpen(true)} disabled={choices.length === 0}
        className="flex h-12 min-w-0 items-center gap-3 rounded-md border bg-card px-3 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
        <Chip color={v.board?.color} textureId={v.finish?.textureId ?? v.board?.finish?.textureId} size="legend" />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm">{v.board?.name ?? t.ed.colour.none}</span>
          {v.board && <span className="truncate text-2xs text-muted-foreground">{v.board.supplierRef ?? v.board.id} · {v.board.thickness} {t.editor.mm}</span>}
        </span>
        {v.inherited && <Badge variant="count" data-tip={t.ed.colour.defaultHint}>{t.ed.colour.default}</Badge>}
        <Pencil aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">{t.ed.colour.change}</span>
      </button>
      {(recent.length > 0 || choices.length > 0) && (
        <span className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.ed.colour.recent}>
          {recent.map((b) => (
            <Tooltip key={b.id}>
              <TooltipTrigger asChild>
                <button type="button" aria-label={`${b.name} · ${t.ed.colour.scopes.element}`} onClick={() => apply(b.id, "element")}
                  className="size-7 rounded-full border border-chip-border shadow-[inset_0_-1px_0_rgb(0_0_0/0.08)] transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  style={{ backgroundColor: b.color ?? "#d6d2c9" }} />
              </TooltipTrigger>
              <TooltipContent>{b.name}</TooltipContent>
            </Tooltip>
          ))}
          <Button type="button" variant="outline" size="icon-xs" className="rounded-full" aria-label={t.ed.colour.pick} onClick={() => setOpen(true)} disabled={choices.length === 0}><Plus /></Button>
        </span>
      )}
      {slot !== "glass" && v.boardId && <TextureOverride sel={sel} slot={slot} title={title} />}
      {open && <ColourPicker sel={sel} slot={slot} title={title} current={v.boardId} inherited={v.inherited} boards={choices} onClose={() => setOpen(false)} onApply={apply} />}
    </div>
  );
}

/** The panel picker: swatches by kind, a preview and, for a selection inside a cabinet, the apply scope (none without `sel`). */
export function ColourPicker({ sel, slot, title, current, inherited, boards, onClose, onApply }: {
  sel: Selection | null;
  slot: MaterialSlot;
  title: string;
  current: string | null;
  inherited: boolean;
  boards: Board[];
  onClose: () => void;
  onApply: (boardId: string | undefined, scope: ApplyScope) => void;
}) {
  const { t } = useI18n();
  const c = t.ed.colour;
  const [pick, setPick] = useState<string | null>(current);
  const [scope, setScope] = useState<ApplyScope>("element");
  const api = useEditor();
  const [adding, setAdding] = useState(false);
  const board = boards.find((b) => b.id === pick);
  const groupName = (kind: string) => (kind === "generic" ? t.panels.group : t.profileEditor.boardKind[kind] ?? kind);
  const whole = !sel || sel.kind === "cabinet" || sel.kind === "upright";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusChosen} className="grid max-h-[calc(100vh-4rem)] max-w-[min(52rem,calc(100vw-4rem))] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 sm:max-w-[min(52rem,calc(100vw-4rem))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{c.title} · {title}<InfoTip label={c.pick}>{c.pickHint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{c.pickHint}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_15rem] gap-6">
          <div className="min-h-0 overflow-auto pr-1">
            {boards.length === 0 && <p className="text-muted-foreground">{c.noBoards}</p>}
            {slot !== "glass" && !boards.some((b) => b.generic) && (
              <p className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                {t.panels.empty}
                <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}><Plus />{t.panels.add}</Button>
              </p>
            )}
            {boardGroups(boards).map((g) => (
              <section key={g.kind} className="mb-4 grid gap-2" aria-label={groupName(g.kind)}>
                <h3 className="text-xs font-medium text-muted-foreground">{groupName(g.kind)}</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" role="radiogroup" aria-label={groupName(g.kind)}>
                  {g.boards.map((b) => (
                    <button key={b.id} type="button" role="radio" aria-checked={pick === b.id} onClick={() => setPick(b.id)}
                      className={cn("grid content-start gap-1.5 rounded-lg border p-1.5 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        pick === b.id && "border-highlight bg-primary-soft ring-1 ring-highlight")}>
                      <span className="relative block h-12 rounded-md border border-chip-border" style={{ backgroundColor: b.color ?? "#d6d2c9" }}>
                        {current === b.id && <Check aria-hidden="true" className="absolute top-1 right-1 size-4 rounded-full bg-card p-0.5 text-foreground" />}
                      </span>
                      <span className="line-clamp-2 text-xs leading-tight break-words" data-tip-cut={b.name}>{b.name}</span>
                      <span className="truncate text-2xs text-muted-foreground">{b.thickness} {t.editor.mm}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          <aside className="grid content-start gap-4 rounded-xl bg-muted/60 p-4">
            <span className="block h-28 rounded-lg border border-chip-border" style={{ backgroundColor: board?.color ?? "#d6d2c9" }} aria-hidden="true" />
            <div className="grid gap-0.5">
              <span className="font-semibold">{board?.name ?? c.none}</span>
              {board && <span className="text-xs text-muted-foreground">{board.supplierRef ?? board.id} · {board.thickness} {t.editor.mm}</span>}
            </div>
            {!whole && (
              <RadioGroup value={scope} onValueChange={(v) => setScope(v as ApplyScope)} aria-label={c.scope} className="gap-2">
                <span className="text-xs font-medium text-muted-foreground">{c.scope}</span>
                {(["element", "type", "cabinet"] as const).map((s) => (
                  <Label key={s} className="flex items-center gap-2 text-sm font-normal text-foreground">
                    <RadioGroupItem value={s} />{c.scopes[s]}
                  </Label>
                ))}
              </RadioGroup>
            )}
          </aside>
        </div>
        {adding && <GenericPanelsDialog own={new Set(api.profile.boards.map((b) => b.id))} onAdd={api.addGenericPanels} onClose={() => setAdding(false)} />}
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <Button type="button" variant="ghost" disabled={inherited} onClick={() => { onApply(undefined, whole ? "element" : scope); onClose(); }}>{c.reset}</Button>
          <span className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t.ed.width.cancel}</Button>
            <Button type="button" disabled={!pick} onClick={() => { if (pick) onApply(pick, whole ? "element" : scope); onClose(); }}>{c.apply}</Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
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

/**
 * The texture of one slot of the selection: the board's own finish ("From the board") or an override the design sets
 * with the same board, for the element, its type or the whole cabinet. Recent textures apply in one click.
 */
function TextureOverride({ sel, slot, title }: { sel: Selection; slot: MaterialSlot; title: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const x = t.textures.finish;
  useTexturesVersion();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<ApplyScope>("element");
  // An import finishes later: it applies to the design as it is then.
  const latest = useRef(api);
  latest.current = api;
  const v = slotValue(api.design, sel, slot, api.profile);
  const own = v.finish?.textureId;
  const shown = own ?? v.board?.finish?.textureId;
  const whole = sel.kind === "cabinet" || sel.kind === "upright";
  const apply = (textureId: string | undefined, sc: ApplyScope) => {
    const a = latest.current;
    const cur = slotValue(a.design, sel, slot, a.profile);
    if (!cur.boardId) return;
    a.apply(setTexture(a.design, materialRef(a.design, sel), withTexture(cur.finish, textureId), whole ? "element" : sc, a.profile, slot));
  };
  const recent = recentTextures().filter((id) => id !== shown).slice(0, 4);
  return (
    <div className="grid gap-1.5 pt-1">
      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">{x.override}<InfoTip label={x.override}>{x.overrideHint}</InfoTip></span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="grid min-w-0 flex-1"><TextureButton textureId={shown} boardColor={v.board?.color} onOpen={() => setOpen(true)} /></span>
        {!own && shown && <Badge variant="count" data-tip={x.fromBoard}>{x.fromBoard}</Badge>}
      </span>
      {recent.length > 0 && (
        <span className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t.ed.colour.recent}>
          {recent.map((id) => {
            const name = textureLabel(id, (b) => x[b]) ?? x.missing;
            return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <button type="button" aria-label={`${name} · ${t.ed.colour.scopes.element}`} onClick={() => apply(id, "element")}
                  className="size-7 rounded-full border border-chip-border bg-muted bg-cover bg-center transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  style={textureThumb(id) ? { backgroundImage: `url("${textureThumb(id)}")` } : undefined} />
              </TooltipTrigger>
              <TooltipContent>{name} · {t.ed.colour.scopes.element}</TooltipContent>
            </Tooltip>
            );
          })}
          <Button type="button" variant="outline" size="icon-xs" className="rounded-full" aria-label={x.choose} onClick={() => setOpen(true)}><Plus /></Button>
        </span>
      )}
      {open && (
        <TexturePickerDialog title={title} target={title} current={shown} boardColor={v.board?.color} onClose={() => setOpen(false)}
          onPick={(id) => apply(id, scope)}
          onReset={own ? () => apply(undefined, scope) : undefined} resetLabel={x.reset}
          aside={!whole && (
            <RadioGroup value={scope} onValueChange={(s) => setScope(s as ApplyScope)} aria-label={t.ed.colour.scope} className="gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t.ed.colour.scope}</span>
              {(["element", "type", "cabinet"] as const).map((s) => (
                <Label key={s} className="flex items-center gap-2 text-sm font-normal text-foreground">
                  <RadioGroupItem value={s} />{t.ed.colour.scopes[s]}
                </Label>
              ))}
            </RadioGroup>
          )} />
      )}
    </div>
  );
}
