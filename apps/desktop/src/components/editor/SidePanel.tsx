import { materialKey, materialsOf } from "@timbr/engine";
import { decorNames, materialName } from "../../lib/textures/decor";
import {
  addColumnAt, columnMinWidth, setTopSlope, slopeHeightRange, slopeOf, columnSizeRange, equaliseColumns, setCabinetSize, setColumnSize, lookup, merge, mirrorCabinet, moveElement, nudgeUpright, remove, resolvedNodeOf, setColumnWidth, setFront, setNodeSize, split,
  addPlinth, isRaised, holdsCarcass, missingBoards, putBoardBack, removeCabinet, fillersOf, joinPlinth, joinTrim, onPlinth, plinthBeside, plinthRun, setPlinthRun, splitPlinth, setFiller, setTrimRun, splitTrim, trimBeside, trimRun, unitSource, updateTrim, worktopOver, pathOfRef, TEMPLATE_IDS, updateCabinet, updateElement, type Design, type PlinthEdit, type TrimRun, type DesignRef, type Element, type Front, type FrontKind, type MaterialSlot,
  PLINTH_SETBACK_MAX, plinthBaseAt, setUnitPieceDepth, unitPieceDepth, type PieceDepth,
  type ResolvedCabinet, type TemplateId, dimensionStandard, gridHeights, gridWidths, type DimensionSystem, depthPositionOf, setDepthPosition, type DepthPosition,
  THICKNESS_KINDS, askedThickness, carcassThickness, setCabinetThickness, unitPieceBoard,
  cornerSpec, cutRect, roundedCorners, VIEW_CORNERS, CORNER_METHODS, PLAN_CORNERS, cornerBlocked, frontAtCurve, frontCanBeSquare, keepCorners, cornerRadiusRange, planRadiusRange, setCorner, setPlanCorner, type AnyCorner, type CornerMethod, type CornerView, type Rounded,
} from "@timbr/engine";
import {
  ArrowLeft, ChevronRight, Copy, FlipHorizontal2, Layers, Move3d, PaintBucket, PanelTop, Plus, Settings2, SquareDashedBottom, SquareRoundCorner, Trash2, Wrench, type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";
import { addCabinet, duplicateCabinet, schemaPathOf } from "../../lib/design-edit";
import { handleRef, slotsOf } from "../../lib/editor/finish";
import { putFascia, putFiller, putWorktop, PIECE_SETBACK, setPlinthBase, type Put } from "../../lib/editor/unit-pieces";
import { frontSlots } from "../../lib/editor/hits";
import { deleteSelection } from "../../lib/editor/actions";
import { cabinetSelection, parentSelection, type Selection } from "../../lib/editor/selection";
import { mm } from "../../lib/format";
import { cornerPlace, radiusOf, viewBox } from "../../lib/editor/corner-grips";
import { Chip } from "../Chip";
import { CornerGrips } from "../CornerGrips";
import { InfoTip } from "../InfoTip";
import { Keys, TipWithKeys } from "../shell/Keys";
import { IconButton } from "../shell/TopBar";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { ColourField } from "./ColourField";
import { useEditor, type CabinetPanel } from "./context";
import { HandleField } from "./HandleField";
import { CabinetHardware } from "../hardware/CabinetHardware";
import { CountField, ModelField } from "../hardware/HardwareField";
import { fittingAt, sourceMatches } from "../../lib/hardware-edit";
import { Measure, MmField, Stepper } from "./fields";
import { OPEN_PANEL_EVENT, slopeBlocked, slopeTop } from "../../lib/editor/slope";
import { Group, OptionCards } from "./OptionCards";
import { Segmented, SelectField } from "../Field";
import { UnitBoardField } from "./UnitPanel";
import { pointing } from "../CabinetSelect";
import { cabinetKindBase, panelToAdd, thicknessChoices } from "../../lib/thicknesses";
import { Picture, type PictureName } from "./pictures";

type Panel = CabinetPanel | "menu";

/**
 * The editor's left column: the cabinet menu while the cabinet itself is selected (with its sub-panels), or the
 * inspector of the selection, with a back arrow one level up, an info tip and delete.
 */
export function SidePanel({ cabinet }: { cabinet: ResolvedCabinet }) {
  const api = useEditor();
  const { panel, setPanel } = api;
  const sel = api.selection;
  // A key may ask for a panel (⇧S: the Top panel's Low side field).
  useEffect(() => {
    const on = (e: Event) => setPanel((e as CustomEvent<CabinetPanel>).detail);
    window.addEventListener(OPEN_PANEL_EVENT, on);
    return () => window.removeEventListener(OPEN_PANEL_EVENT, on);
  }, [setPanel]);
  return (
    <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:block!">
      <div className="grid grid-cols-1 gap-0 pb-6">
        {api.trim ? <TrimPanel key={api.trim} id={api.trim} />
          : sel.kind === "cabinet"
          ? panel === "menu" ? <CabinetMenu cabinet={cabinet} open={setPanel} /> : <CabinetPanelView panel={panel} cabinet={cabinet} back={() => setPanel("menu")} />
          : <Inspector sel={sel} cabinet={cabinet} />}
      </div>
    </ScrollArea>
  );
}

/* Header ---------------------------------------------------------------------------------------------------------- */

function Header({ title, info, onBack, onDelete, deleteReason, after }: {
  title: string;
  info?: string;
  onBack?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  deleteReason?: string | undefined;
  after?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="sticky top-0 z-10 flex min-h-14 items-center gap-1 border-b border-border-soft bg-card px-3 py-2">
      {onBack && <IconButton label={t.ed.back} hint={`${t.ed.back} (Esc)`} size="icon-sm" onClick={onBack}><ArrowLeft /></IconButton>}
      <h2 className={cn("min-w-0 flex-1 truncate text-base font-semibold", !onBack && "pl-2")} data-tip-cut={title}>{title}</h2>
      {after}
      {info && <InfoTip label={title}>{info}</InfoTip>}
      {(onDelete || deleteReason) && (
        <IconButton label={t.ed.delete} hint={deleteReason ?? `${t.ed.delete} (${t.ed.deleteKey})`} size="icon-sm" aria-disabled={!onDelete || undefined}
          className={cn(!onDelete && "opacity-50")} onClick={() => onDelete?.()}><Trash2 /></IconButton>
      )}
    </div>
  );
}

const Body = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-1 gap-5 px-5 pt-4">{children}</div>;

/* Pieces of the unit ------------------------------------------------------------------------------------------------- */

/**
 * A piece of the whole unit, not of a cabinet: a fascia (its height) or a worktop (its thickness, overhangs and board),
 * with the cabinets it runs from and to, cut in two or joined with the next one; a filler (its width, beside which cabinet) or a plinth
 * front (where it runs, and the height of the plinth of every cabinet over it); all but the worktop, their place in depth. Esc goes back to the cabinet.
 */
function TrimPanel({ id }: { id: string }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const u = t.ed.unit;
  const design = api.design;
  const trim = design.trims?.find((x) => x.id === id);
  const back = () => api.selectTrim(null);
  const cabinetName = (cid: string) => {
    const k = design.cabinets.findIndex((c) => c.id === cid);
    return t.editor.cabinetOption(k + 1, design.cabinets[k]?.name || cid);
  };
  const line = api.build.parts.find((p) => p.sources.includes(unitSource(id)));
  const facts = line && (line.quantity > 1 ? u.joined(line.quantity, mm(line.length, intl)) : u.length(mm(line.length, intl)));
  const remove = () => api.removePiece(id);
  const cabinetSelect = (label: string, value: string, options: string[], onChange: (v: string) => void, placeholder?: string) => (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange} onOpenChange={(o) => !o && api.pointCabinet(null)}>
        <SelectTrigger size="sm" aria-label={label} className="w-full min-w-0"><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>{options.map((c) => <SelectItem key={c} value={c} {...pointing(api.pointCabinet, c)}>{cabinetName(c)}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  /** Where a piece runs: from and to which cabinet, cut after one, joined with the piece that follows. */
  const runOf = (run: TrimRun, on: { onRun: (from: string, to: string) => void; onCut: (after: string) => void; onJoin: (() => void) | null }) => {
    const [a, b] = [run.options.indexOf(run.from), run.options.indexOf(run.to)];
    return (
      <>
        <div className="grid grid-cols-2 gap-3">
          {cabinetSelect(u.from, run.from, run.options.slice(0, b + 1), (v) => on.onRun(v, run.to))}
          {cabinetSelect(u.to, run.to, run.options.slice(a), (v) => on.onRun(run.from, v))}
        </div>
        {b > a && (
          <div className="grid gap-1.5">
            {cabinetSelect(u.cut, "", run.options.slice(a, b), on.onCut, u.cutPick)}
            <p className="text-xs text-muted-foreground">{u.cutHint}</p>
          </div>
        )}
        {on.onJoin && <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={on.onJoin}>{u.join}</Button>}
      </>
    );
  };

  if (!trim) {
    // A plinth front: one board under the floor cabinets beside each other on the same plinth.
    const under = api.build.cabinets.filter((c) => c.plinthId === id);
    const first = under[0];
    if (!first) return null;
    const { cabinets } = api.build;
    const run = plinthRun(design, cabinets, id);
    // The board is named after its first cabinet: a new start is a new name.
    const edit = (e: PlinthEdit) => {
      api.apply(e.design);
      api.selectTrim(e.id);
    };
    return (
      <>
        <Header title={u.plinth} info={u.plinthHint} onBack={back} onDelete={remove} />
        <Body>
          <p className="text-sm text-muted-foreground">{u.under(under.length)}{facts ? ` · ${facts}` : ""}</p>
          <MmField label={u.height} value={first.baseHeight} min={1} max={300} onCommit={(v) => api.apply(setPlinthBase(design, under.map((c) => c.id), { height: v }))} />
          <PieceDepthField id={id} />
          {run && runOf(run, {
            onRun: (from, to) => edit(setPlinthRun(design, cabinets, id, from, to)),
            onCut: (after) => edit(splitPlinth(design, cabinets, id, after)),
            onJoin: plinthBeside(design, cabinets, id) ? () => edit(joinPlinth(design, cabinets, id)) : null,
          })}
          <UnitBoardField id={id} />
        </Body>
      </>
    );
  }

  if (trim.kind === "filler") {
    return (
      <>
        <Header title={u.filler} info={u.fillerHint} onBack={back} onDelete={remove} />
        <Body>
          {facts && <p className="text-sm text-muted-foreground">{facts}</p>}
          <MmField label={u.width} value={trim.width} min={1} max={300} onCommit={(v) => api.apply(updateTrim(design, id, { width: v }))} />
          <PieceDepthField id={id} />
          {cabinetSelect(u.beside, trim.cabinet, design.cabinets.map((c) => c.id), (v) => api.apply(updateTrim(design, id, { cabinet: v })))}
          <UnitBoardField id={id} />
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">{u.side}</Label>
            <Segmented label={u.side} value={trim.side} onChange={(side) => api.apply(updateTrim(design, id, { side }))} className="w-full [&>*]:flex-1"
              options={(["left", "right"] as const).map((v) => ({ value: v, label: u[v] }))} />
          </div>
        </Body>
      </>
    );
  }

  const path = `trims.${design.trims!.indexOf(trim)}`;
  // A fascia or a worktop runs along one top line: it starts and ends on cabinets of that run, left to right.
  const run = trimRun(design, trim);
  const runFields = run && runOf(run, {
    onRun: (from, to) => api.apply(setTrimRun(design, id, from, to)),
    onCut: (after) => api.apply(splitTrim(design, id, after)),
    onJoin: trimBeside(design, trim) ? () => api.apply(joinTrim(design, id)) : null,
  });

  if (trim.kind === "worktop") {
    const resolved = api.build.cabinets.find((c) => c.worktop?.id === id)?.worktop;
    const own = api.profile.boards.find((b) => b.id === unitPieceBoard(design, api.build.cabinets, id)?.boardId);
    const overhang = (side: "front" | "back" | "left" | "right", v: number) => {
      const next = { ...trim.overhang, [side]: v };
      if (v === 0) delete next[side];
      api.apply(updateTrim(design, id, { overhang: Object.keys(next).length ? next : undefined }));
    };
    return (
      <>
        <Header title={u.worktop} info={u.worktopHint} onBack={back} onDelete={remove} />
        <Body>
          <p className="text-sm text-muted-foreground">{u.over(trim.cabinets.length)}{facts ? ` · ${facts}` : ""}</p>
          <MmField label={u.thickness} value={resolved?.thickness ?? trim.thickness} min={1} max={200} guess={`${path}.thickness`}
            onCommit={(v) => api.apply(updateTrim(design, id, { thickness: v === own?.thickness ? undefined : v }))} />
          <Group label={u.overhang}>
            <div className="grid grid-cols-2 gap-3">
              {([["front", u.front], ["back", u.rear], ["left", u.left], ["right", u.right]] as const).map(([side, label]) => (
                <MmField key={side} label={label} value={trim.overhang?.[side] ?? 0} min={0} max={1000} guess={`${path}.overhang.${side}`} onCommit={(v) => overhang(side, v)} />
              ))}
            </div>
          </Group>
          <PlanCornersFields owner={{ worktopId: id }} plan={trim.plan} />
          {runFields}
          <UnitBoardField id={id} />
        </Body>
      </>
    );
  }

  return (
    <>
      <Header title={u.fascia} info={u.fasciaHint} onBack={back} onDelete={remove} />
      <Body>
        {facts && <p className="text-sm text-muted-foreground">{facts}</p>}
        <MmField label={u.height} value={trim.height} min={1} max={1000} guess={`${path}.height`} onCommit={(v) => api.apply(updateTrim(design, id, { height: v }))} />
        <PieceDepthField id={id} />
        {runFields}
        <UnitBoardField id={id} />
      </Body>
    </>
  );
}

/* Cabinet menu ------------------------------------------------------------------------------------------------------ */

function CabinetMenu({ cabinet, open }: { cabinet: ResolvedCabinet; open: (p: Panel) => void }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const [templates, setTemplates] = useState(false);
  const cab = api.design.cabinets.find((c) => c.id === cabinet.id)!;
  const m = t.ed.menu;
  const put = (p: Put) => {
    if (p.id === null) return;
    api.apply(p.design);
    api.selectTrim(p.id);
  };
  const filler = putFiller(api.design, cabinet.id);
  // A row whose panel holds values to check shows the editor's "guess" tag (the values are marked inside).
  const cp = schemaPathOf(api.design, { cabinetId: cabinet.id });
  const guessed = (paths: string[]) => !!cp && paths.some((p) => api.guesses?.paths.has(`${cp}.${p}`));
  const item = (p: Panel, icon: LucideIcon, label: string, meta?: string, marked = false) => {
    const Icon = icon;
    return (
      <li key={p}>
        <Tooltip>
        <TooltipTrigger asChild>
        <button type="button" onClick={() => open(p)} aria-keyshortcuts={p === "menu" ? undefined : ariaKeys(KEYMAP.design[`${p}Panel`])}
          className="flex h-11 w-full min-w-0 items-center gap-3 rounded-md px-3 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="shrink-0">{label}</span>
          {marked && <span className="shrink-0 rounded-sm border border-dashed border-faint px-1.5 text-2xs leading-5 text-muted-foreground">{t.editor.guess}</span>}
          {meta ? <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground tabular-nums">{meta}</span> : <span className="flex-1" />}
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
        </button>
        </TooltipTrigger>
        {p !== "menu" && <TooltipContent side="right"><TipWithKeys label={label} keys={KEYMAP.design[`${p}Panel`]} /></TooltipContent>}
        </Tooltip>
      </li>
    );
  };
  const front = api.profile.boards.find((b) => b.id === cabinet.frontBoardId);
  const missing = missingBoards(cabinet);
  const boardName = (b: string) => {
    const [, kind, n] = /^(\D+)(\d*)$/.exec(b)!;
    const name = m.boards[kind as keyof typeof m.boards];
    return n ? `${name} · ${t.ed.kinds.column(Number(n) + 1)}` : name;
  };
  const hardwareCount = api.build.hardware.filter((l) => l.cabinetId === cabinet.id).reduce((n, l) => n + l.quantity, 0);
  return (
    <>
      <div className="flex min-h-14 items-center gap-2 border-b border-border-soft px-5 py-2">
        <Chip color={front?.color} textureId={front?.finish?.textureId} size="legend" />
        {api.design.cabinets.length > 1 ? (
          <Select value={cabinet.id} onValueChange={(id) => api.select(cabinetSelection(id))} onOpenChange={(o) => !o && api.pointCabinet(null)}>
            <SelectTrigger size="sm" aria-label={m.cabinet} className="min-w-0 flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {api.design.cabinets.map((c, k) => <SelectItem key={c.id} value={c.id} {...pointing(api.pointCabinet, c.id)}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{cab.name || m.cabinet}</h2>
        )}
        <InfoTip label={m.cabinet}>{t.ed.hint}</InfoTip>
        <IconButton label={m.deleteCabinet} hint={api.design.cabinets.length < 2 ? m.lastCabinet : m.deleteCabinet} size="icon-sm" aria-disabled={api.design.cabinets.length < 2 || undefined}
          className={cn(api.design.cabinets.length < 2 && "opacity-50")} onClick={() => {
            const r = removeCabinet(api.design, cabinet.id, api.profile);
            if (r) api.apply(r.design, cabinetSelection(r.next));
          }}><Trash2 /></IconButton>
      </div>
      {missing.length > 0 && (
        <div role="group" aria-label={m.removedBoards} className="grid gap-1.5 border-b border-border-soft px-5 py-3">
          <span className="text-xs font-medium text-muted-foreground">{m.removedBoards}</span>
          {missing.map((b) => (
            <div key={b} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate">{boardName(b)}</span>
              <Button type="button" variant="outline" size="xs" aria-label={`${m.putBack}: ${boardName(b)}`} onClick={() => api.apply(putBoardBack(api.design, cabinet.id, b))}>{m.putBack}</Button>
            </div>
          ))}
          {missing.some(holdsCarcass) && <p role="status" className="text-xs text-muted-foreground">{m.boardNeeded}</p>}
        </div>
      )}
      <nav aria-label={m.cabinet} className="grid grid-cols-1 gap-4 px-2 pt-3">
        <div className="grid gap-1">
          <span className="px-3 text-xs font-medium text-muted-foreground">{m.edit}</span>
          <ul className="grid grid-cols-1">
            {item("dimensions", Move3d, m.dimensions, m.summary(mm(cabinet.width, intl), mm(cabinet.height, intl), mm(cabinet.depth, intl)),
              guessed(["width", "height", "depth", ...cab.columns.map((_, k) => `columns.${k}.width`)]))}
            {item("top", PanelTop, m.top, [cabinet.top.kind === "none" ? t.ed.top.none : t.ed.top.board, ...(cabinet.top.slope ? [t.ed.top.sloped] : [])].join(" · "))}
            {item("base", SquareDashedBottom, m.base, t.ed.base[cabinet.base.kind])}
            {item("corners", SquareRoundCorner, m.corners, t.corners.summary(roundedCorners(cab).length))}
            {item("options", Settings2, m.options)}
            {item("hardware", Wrench, m.hardware, hardwareCount ? t.hw.pieces(hardwareCount) : undefined)}
          </ul>
        </div>
        <div className="grid gap-1">
          <span className="px-3 text-xs font-medium text-muted-foreground">{m.finish}</span>
          <ul className="grid grid-cols-1">
            {item("colours", PaintBucket, m.colours)}
            {item("handles", Layers, m.handles)}
          </ul>
        </div>
        <div className="grid gap-4 px-3">
          <Button type="button" variant="outline" className="w-full" onClick={() => setTemplates(true)}><Plus />{m.addCabinet}</Button>
          <div role="group" aria-label={m.unitPieces} className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{m.unitPieces}</span>
            <div className="flex flex-wrap gap-1.5">
              <UnitPiece label={t.ed.unit.worktop} there={!!worktopOver(api.design, cabinet.id)} add={t.keys.a.addWorktop} keys={KEYMAP.design.addWorktop}
                onClick={() => put(putWorktop(api.design, cabinet.id, api.profile, api.build))} />
              <UnitPiece label={t.ed.unit.fascia} there={!!cabinet.fasciaOver} add={t.keys.a.addFascia} keys={KEYMAP.design.addFascia}
                onClick={() => put(putFascia(api.design, cabinet.id, api.build))} />
              <UnitPiece label={t.ed.unit.filler} there={filler.id !== null && filler.design === api.design} add={t.keys.a.addFiller} keys={KEYMAP.design.addFiller}
                why={filler.id === null ? t.ed.unit.noFillerRoom : undefined} onClick={() => put(filler)} />
              {onPlinth(cabinet) && (
                <UnitPiece label={t.ed.unit.plinth} there={!!cabinet.plinthId} add={t.ed.unit.addPlinth} onClick={() => put(addPlinth(api.design, api.build.cabinets, cabinet.id))} />
              )}
            </div>
          </div>
        </div>
      </nav>
      {templates && <TemplateDialog onClose={() => setTemplates(false)} />}
    </>
  );
}

/** A piece of the unit on the cabinet: opens the one that is there, or puts one (`add`, with its key), or says `why` it has no place. */
function UnitPiece({ label, there, add, keys, why, onClick }: { label: string; there: boolean; add?: string; keys?: string; why?: string | undefined; onClick: () => void }) {
  const button = (
    <Button type="button" variant="outline" size="sm" aria-label={there ? label : add} aria-keyshortcuts={keys && ariaKeys(keys)} aria-disabled={why ? true : undefined} className={cn(why && "opacity-50")} onClick={onClick}>
      {!there && <Plus />}{label}{there && <ChevronRight className="text-faint" />}
    </Button>
  );
  if (there || !add || !keys) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{why ?? <TipWithKeys label={add} keys={keys} />}</TooltipContent>
    </Tooltip>
  );
}

function TemplateDialog({ onClose }: { onClose: () => void }) {
  const api = useEditor();
  const { t } = useI18n();
  const pick = (id: TemplateId) => {
    const at = api.design.cabinets.findIndex((c) => c.id === api.cabinetId);
    const r = addCabinet(api.design, at, id, { glass: api.hasGlass });
    const added = r.design.cabinets[r.index]!;
    api.apply(r.design as Design, cabinetSelection(added.id));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      {/* Focus goes to the first card, not to the info tip (whose tooltip would open over the dialog and take the first Escape). */}
      <DialogContent className="max-w-xl sm:max-w-xl" onOpenAutoFocus={(e) => {
        const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-template]");
        if (first) { e.preventDefault(); first.focus(); }
      }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{t.ed.templates.title}<InfoTip label={t.ed.templates.title}>{t.ed.templates.hint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{t.ed.templates.hint}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2">
          {TEMPLATE_IDS.map((id) => (
            <button key={id} type="button" data-template={id} onClick={() => pick(id)}
              className="grid justify-items-center gap-2 rounded-lg border p-3 transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Picture name={`tpl_${id}` as PictureName} className="h-14 w-20" />
              <span className="text-sm">{t.editor.templates[id]}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sizes of the workshop's grid offered in a cabinet's fields: unit widths, heights above its base (the base added, as the
 * cabinet's height includes it), unit depths. Null without a grid.
 */
function gridSuggestions(system: DimensionSystem | undefined, baseHeight: number) {
  if (!system) return null;
  const s = dimensionStandard(system);
  return {
    widths: gridWidths(system),
    heights: gridHeights(system).map((h) => h + baseHeight),
    depths: [...new Set([s.wallUnit.depth, s.baseUnit.depth, s.tallUnit.depth])].sort((a, b) => a - b),
  };
}

/** Where a fascia, a filler or a plinth front stands front to back: with the fronts, with the carcass or set back. */
function PieceDepthField({ id }: { id: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const d = t.ed.unit.depth;
  const now = unitPieceDepth(api.design, api.build.cabinets, api.profile, id);
  if (!now) return null;
  const set = (depth: PieceDepth) => api.apply(setUnitPieceDepth(api.design, api.build.cabinets, api.profile, id, depth));
  return (
    <Group label={d.label} info={<InfoTip label={d.label}>{d.hint}</InfoTip>}>
      <OptionCards label={d.label} value={now.choice} onChange={(v) => set(v === "fronts" ? v : v === "carcass" ? 0 : PIECE_SETBACK)}
        options={[
          { value: "fronts", label: d.fronts, picture: "piece_fronts" },
          { value: "carcass", label: d.carcass, picture: "piece_carcass" },
          { value: "set", label: d.set, picture: "piece_set" },
        ]} />
      {now.choice === "set" && <MmField label={d.by} name="piece-set-back" value={now.at} min={Math.min(now.fronts, now.at)} max={now.max} onCommit={set} />}
    </Group>
  );
}

/** Where a cabinet stands front to back: front flush, back flush (with the deepest one) or set back by a distance. */
function DepthPositionField({ cabinetId }: { cabinetId: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const d = t.ed.dims;
  const cab = api.design.cabinets.find((c) => c.id === cabinetId)!;
  const pos = depthPositionOf(cab);
  const kind = pos === "front" || pos === "back" ? pos : "set";
  const set = (next: DepthPosition) => api.apply(setDepthPosition(api.design, cabinetId, next));
  return (
    <Group label={d.depthPosition} info={<InfoTip label={d.depthPosition}>{d.depthHint}</InfoTip>}>
      <OptionCards label={d.depthPosition} value={kind}
        onChange={(v) => set(v === "set" ? { setBack: typeof pos === "object" ? pos.setBack : 100 } : v)}
        options={[
          { value: "front", label: d.depthFront, picture: "depth_front" },
          { value: "back", label: d.depthBack, picture: "depth_back" },
          { value: "set", label: d.depthSet, picture: "depth_set" },
        ]} />
      {typeof pos === "object" && (
        <MmField label={d.setBack} name="set-back" value={pos.setBack} min={0} max={2000} onCommit={(v) => set({ setBack: v })} />
      )}
    </Group>
  );
}

/** A thickness for each kind of piece of the cabinet, over the workshop's; one the profile has no panel for adds it. */
function ThicknessFields({ cabinetId, columns }: { cabinetId: string; columns: number }) {
  const api = useEditor();
  const { t } = useI18n();
  const th = t.thickness;
  const cab = api.design.cabinets.find((c) => c.id === cabinetId)!;
  const kinds = THICKNESS_KINDS.filter((k) => k !== "upright" || columns > 1);
  return (
    <Group label={th.title} info={<InfoTip label={th.title}>{th.cabinetHint}</InfoTip>}>
      <div className="grid grid-cols-2 gap-3">
        {kinds.map((kind) => {
          const base = cabinetKindBase(api.design, cabinetId, kind, api.profile);
          const workshop = askedThickness(api.profile, undefined, kind) ?? base?.thickness;
          const own = cab.thicknesses?.[kind];
          const choices = [
            { value: "", label: workshop === undefined ? "" : th.workshop(workshop) },
            ...thicknessChoices(api.profile, base).filter((c) => c.mm !== workshop).map((c) => ({ value: String(c.mm), label: c.adds ? th.adds(c.mm, c.adds) : th.mm(c.mm) })),
          ];
          return (
            <SelectField key={kind} label={th.kinds[kind]} value={own === undefined ? "" : String(own)} choices={choices}
              onChange={async (v) => {
                const mm = v === "" ? undefined : Number(v);
                const add = panelToAdd(api.profile, base, mm);
                if (add) await api.addGenericPanels(new Set([add]));
                api.apply(keepCorners(setCabinetThickness(api.design, cabinetId, kind, mm, api.profile), cabinetId, api.profile));
              }} />
          );
        })}
      </div>
    </Group>
  );
}

function CabinetPanelView({ panel, cabinet, back }: { panel: CabinetPanel; cabinet: ResolvedCabinet; back: () => void }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const cab = api.design.cabinets.find((c) => c.id === cabinet.id)!;
  // An edit that makes a rounded corner impossible (an overhang, a plinth…) squares it again (engine: keepCorners).
  const set = (patch: Parameters<typeof updateCabinet>[2]) => api.apply(keepCorners(updateCabinet(api.design, cab.id, patch), cab.id, api.profile));
  const sel = cabinetSelection(cab.id);
  const title = t.ed.menu[panel];
  const cp = schemaPathOf(api.design, { cabinetId: cab.id });
  const grid = gridSuggestions(api.profile.dimensionSystem, cabinet.base.kind === "none" ? 0 : cabinet.base.height);
  let body: ReactNode = null;
  if (panel === "dimensions") {
    body = (
      <>
        <div className="grid grid-cols-2 gap-3">
          <MmField label={t.ed.fields.width} value={cab.width} min={200} max={6000} guess={cp && `${cp}.width`} suggestions={grid?.widths} onCommit={(v) => api.changeWidth(cab.id, v)} />
          <MmField label={t.ed.fields.height} value={cab.height} min={150} max={3000} guess={cp && `${cp}.height`} suggestions={grid?.heights} onCommit={(v) => api.apply(setCabinetSize(api.design, cab.id, "height", v))} />
          <MmField label={t.ed.fields.depth} value={cab.depth} min={100} max={1200} guess={cp && `${cp}.depth`} suggestions={grid?.depths} onCommit={(v) => api.apply(setCabinetSize(api.design, cab.id, "depth", v))} />
          {isRaised(cab) && (["x", "z"] as const).map((k) => (
            // Where a wall unit hangs. A place inside another cabinet becomes the closest free one.
            <MmField key={k} label={k === "x" ? t.ed.fields.fromLeft : t.ed.fields.fromFloor} value={cab.placement![k]} min={k === "x" ? -5000 : 1} max={k === "x" ? 30000 : 3000}
              onCommit={(v) => set({ placement: { ...cab.placement!, [k]: v } })} />
          ))}
          <Stepper label={t.ed.dims.columns} value={cab.columns.length} min={1} max={12} onChange={(n) => {
            if (n > cab.columns.length) {
              const r = addColumnAt(api.design, cab.id, cab.columns.length - 1, api.profile);
              api.apply(r.design);
            } else api.apply(remove(api.design, { cabinetId: cab.id, columnId: cab.columns[cab.columns.length - 1]!.id }, api.profile));
          }} />
        </div>
        {!cab.placement?.rotation && <DepthPositionField cabinetId={cab.id} />}
        <ThicknessFields cabinetId={cab.id} columns={cab.columns.length} />
        <Group label={t.ed.dims.columnWidths} info={<Button type="button" variant="ghost" size="xs" className="ml-auto text-muted-foreground" onClick={() => api.apply(equaliseColumns(api.design, cab.id))}>{t.ed.fields.equalise}</Button>}>
          <div className="grid grid-cols-2 gap-3">
            {cabinet.columns.map((col) => (
              <MmField key={col.id} label={t.ed.kinds.column(col.index + 1)} value={col.width} min={columnMinWidth(api.design, { cabinetId: cab.id, columnId: col.id }, api.profile)} max={cabinet.width}
                guess={cp && `${cp}.columns.${col.index}.width`} readOnly={cabinet.columns.length < 2}
                onCommit={(v) => api.apply(setColumnWidth(api.design, { cabinetId: cab.id, columnId: col.id }, v, "last", api.profile))} />
            ))}
          </div>
        </Group>
      </>
    );
  } else if (panel === "top") {
    const top = cab.top ?? { kind: "board" as const };
    const o = top.overhang ?? {};
    // The slope stays when the top's kind or overhang changes (the engine refuses a slope with an overhang).
    const keep = top.slope ? { slope: top.slope } : {};
    const blocked = slopeBlocked(api.design, cab.id);
    const blockedWhy = blocked === "columns" ? t.ed.top.slopeColumns : blocked === "overhang" ? t.ed.top.slopeOverhang : undefined;
    const range = slopeHeightRange(api.design, cab.id, api.profile);
    const angle = slopeOf(cabinet)?.angle;
    body = (
      <>
        <OptionCards label={t.ed.top.kind} columns={2} value={top.kind} onChange={(k) => set({ top: k === "none" ? { kind: "none", ...keep } : { kind: "board", ...(top.overhang ? { overhang: top.overhang } : {}), ...(top.overhang && top.plan ? { plan: top.plan } : {}), ...keep } })}
          options={[{ value: "board", label: t.ed.top.board, picture: "top_board" }, { value: "none", label: t.ed.top.none, picture: "top_none" }]} />
        <Group label={t.ed.top.slope} info={(
          <InfoTip label={t.ed.top.slope}>
            <span className="grid gap-2">
              <span>{t.ed.top.slopeHint}</span>
              <TipWithKeys label={t.keys.a.slopeLeft} keys={KEYMAP.design.slopeLeft} />
              <TipWithKeys label={t.keys.a.slopeRight} keys={KEYMAP.design.slopeRight} />
              <TipWithKeys label={t.keys.a.slopeHeight} keys={KEYMAP.design.slopeHeight} />
            </span>
          </InfoTip>
        )}>
          <OptionCards label={t.ed.top.slope} value={top.slope?.low ?? "level"}
            onChange={(v) => api.apply(keepCorners(slopeTop(api.design, cab.id, v === "level" ? null : v, api.profile), cab.id, api.profile))}
            options={[
              { value: "level", label: t.ed.top.level, picture: "top_level" },
              { value: "left", label: t.ed.top.lowLeft, picture: "top_slope_left", disabled: blockedWhy },
              { value: "right", label: t.ed.top.lowRight, picture: "top_slope_right", disabled: blockedWhy },
            ]} />
          {top.slope && (
            <div className="grid grid-cols-2 gap-3">
              <MmField name="slope-height" label={t.ed.top.lowSide} value={top.slope.height} min={range.min} max={range.max}
                guess={cp && `${cp}.top.slope.height`}
                onCommit={(v) => api.apply(setTopSlope(api.design, cab.id, { low: top.slope!.low, height: v }, api.profile))} />
              {angle !== undefined && <Measure label={t.ed.top.angle} value={`${new Intl.NumberFormat(intl, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(angle)}°`} />}
            </div>
          )}
        </Group>
        {top.kind === "board" && (
          <Group label={t.ed.top.overhang}>
            <div className="grid grid-cols-2 gap-3">
              {(["front", "back", "left", "right"] as const).map((side) => (
                <MmField key={side} label={t.ed.top[side]} value={o[side] ?? 0} min={0} max={500} readOnly={!!top.slope}
                  onCommit={(v) => {
                    const next = { ...o, [side]: v };
                    if (v === 0) delete next[side];
                    // Rounded corners seen from above stay while the top still overhangs.
                    set({ top: Object.keys(next).length ? { kind: "board", overhang: next, ...keep, ...(top.plan ? { plan: top.plan } : {}) } : { kind: "board", ...keep } });
                  }} />
              ))}
            </div>
          </Group>
        )}
        {top.kind === "board" && <PlanCornersFields owner={{ cabinetId: cab.id }} plan={top.plan} />}
      </>
    );
  } else if (panel === "base") {
    const base = cab.base ?? { kind: cabinet.base.kind };
    const setback = cabinet.pieceDepths?.[cabinet.plinthId ?? ""]?.y ?? cabinet.base.setback;
    body = (
      <>
        <OptionCards label={t.ed.base.kind} value={base.kind} onChange={(k) => {
          const { front: _, split: __, ...own } = base;
          // A base chosen again comes with both its boards.
          const removed = cab.removed?.filter((b) => b !== "plinthRear");
          set({ base: { ...own, kind: k }, removed: removed?.length ? removed : undefined });
        }}
          options={(["plinth", "feet", "none"] as const).map((k) => ({ value: k, label: t.ed.base[k], picture: `base_${k}` as PictureName }))} />
        {base.kind !== "none" && (
          <div className="grid grid-cols-2 gap-3">
            <MmField label={t.ed.base.height} value={cabinet.base.height} min={0} max={400} onCommit={(v) => set({ base: { ...base, height: v } })} />
            {base.kind === "plinth" && <MmField label={t.ed.base.setback} value={setback} min={Math.min(0, setback)} max={PLINTH_SETBACK_MAX} onCommit={(v) => set({ base: plinthBaseAt(base, v) })} />}
          </div>
        )}
        <Label className="flex items-center gap-2 text-sm font-normal text-foreground">
          <Checkbox checked={!!base.skirting} onCheckedChange={(on) => {
            const next = { ...base };
            if (on) next.skirting = { height: 80, depth: 15 };
            else delete next.skirting;
            set({ base: next });
          }} />
          {t.ed.base.skirting}
        </Label>
        {(base.kind === "feet" || cabinet.plinthFeet) && (() => {
          const feet = fittingAt(api.build, ["foot"], (s) => s === cab.id);
          return feet.quantity > 0 && (
            <CountField label={t.hw.field.feet} value={feet.quantity} rule={feet.rule} max={24}
              onChange={(n) => set({ feet: n === undefined ? undefined : { count: n } })} />
          );
        })()}
        {cabinet.hung && (() => {
          const hangers = fittingAt(api.build, ["wallHanger"], (s) => s === cab.id);
          return hangers.quantity > 0 && (
            <CountField label={t.hw.field.hangers} value={hangers.quantity} rule={hangers.rule} max={8}
              onChange={(n) => set({ hangers: n === undefined ? undefined : { count: n } })} />
          );
        })()}
        {base.skirting && (
          <div className="grid grid-cols-2 gap-3">
            <MmField label={t.ed.base.skirtingHeight} value={base.skirting.height} min={1} max={300} onCommit={(v) => set({ base: { ...base, skirting: { ...base.skirting!, height: v } } })} />
            <MmField label={t.ed.base.skirtingDepth} value={base.skirting.depth} min={1} max={100} onCommit={(v) => set({ base: { ...base, skirting: { ...base.skirting!, depth: v } } })} />
          </div>
        )}
      </>
    );
  } else if (panel === "corners") {
    body = <CornersPanel cabinet={cabinet} />;
  } else if (panel === "options") {
    const o = t.ed.options;
    // Fillers are pieces of the unit; these fields add, size or remove the ones beside this cabinet.
    const fillers = fillersOf(api.design, cab.id);
    const setSideFiller = (side: "left" | "right", v: number) => api.apply(setFiller(api.design, cab.id, side, v));
    body = (
      <>
        <Group label={o.back}>
          <OptionCards label={o.back} value={cab.back?.kind ?? cabinet.back.kind} onChange={(k) => set({ back: { kind: k } })}
            options={(["inset", "overlay", "none"] as const).map((k) => ({ value: k, label: o.backs[k], picture: `back_${k}` as PictureName }))} />
        </Group>
        <Group label={o.fillers}>
          <div className="grid grid-cols-2 gap-3">
            <MmField label={o.left} value={fillers.left} min={0} max={300} onCommit={(v) => setSideFiller("left", v)} />
            <MmField label={o.right} value={fillers.right} min={0} max={300} onCommit={(v) => setSideFiller("right", v)} />
          </div>
        </Group>
        <Label className="flex items-center gap-2 text-sm font-normal text-foreground">
          <Checkbox checked={!!cab.doubleSided} onCheckedChange={(on) => set({ doubleSided: on ? true : undefined })} />
          {o.doubleSided}<InfoTip label={o.doubleSided}>{o.doubleSidedHint}</InfoTip>
        </Label>
        <Separator />
        <div className="grid gap-1">
          <Button type="button" variant="ghost" className="justify-start" onClick={() => api.apply(mirrorCabinet(api.design, cab.id, api.profile))}>
            <FlipHorizontal2 />{o.mirror}<span className="ml-auto"><InfoTip label={o.mirror}>{o.mirrorHint}</InfoTip></span>
          </Button>
          <Button type="button" variant="ghost" className="justify-start" onClick={() => {
            const i = api.design.cabinets.findIndex((c) => c.id === cab.id);
            const r = duplicateCabinet(api.design, i, cab.name ? t.editor.copyName(cab.name) : undefined);
            api.apply(r.design as Design, cabinetSelection(r.design.cabinets[r.index]!.id));
          }}><Copy />{o.duplicate}</Button>
          <Button type="button" variant="ghost" className="justify-start" disabled={api.design.cabinets.length <= 1} onClick={() => {
            const rest = api.design.cabinets.filter((c) => c.id !== cab.id);
            api.apply(remove(api.design, { cabinetId: cab.id }, api.profile), cabinetSelection(rest[0]!.id));
          }}><Trash2 />{o.remove}</Button>
        </div>
      </>
    );
  } else if (panel === "colours") {
    const slots: MaterialSlot[] = ["carcass", "front", "shelf", "back", "drawerBox", ...(api.hasGlass ? ["glass" as const] : [])];
    const used = materialsOf(api.build.parts.filter((p) => p.cabinetId === cab.id), api.profile.boards);
    body = (
      <>
        {slots.map((s) => <ColourField key={s} sel={sel} slot={s} />)}
        <Group label={t.ed.colour.inUse}>
          <ul className="grid gap-1.5">
            {used.map(({ board: b, decor }) => (
              <li key={materialKey({ boardId: b.id, decor })} className="flex items-center gap-2 text-sm"><Chip color={b.color} textureId={decor ?? b.finish?.textureId} /><span className="truncate">{materialName(b.name, decor, decorNames(t))}</span><span className="ml-auto text-xs text-muted-foreground tabular-nums">{mm(b.thickness, intl)}</span></li>
            ))}
          </ul>
        </Group>
      </>
    );
  } else if (panel === "hardware") {
    body = <CabinetHardware cabinetId={cab.id} />;
  } else if (panel === "handles") {
    body = <HandleField target={{ cabinetId: cab.id }} />;
  }
  return (
    <>
      <Header title={title} onBack={back} />
      <Body>{body}</Body>
    </>
  );
}

/* Inspector --------------------------------------------------------------------------------------------------------- */

export function selectionTitle(t: Messages, design: Pick<Design, "cabinets">, sel: Selection): string {
  const { cabinet, hit, element } = lookup(design, sel.ref);
  switch (sel.kind) {
    case "cabinet": return cabinet?.name || t.ed.kinds.cabinet;
    case "upright": return t.ed.kinds.upright(sel.index);
    case "column": return t.ed.kinds.column((cabinet?.columns.findIndex((c) => c.id === sel.ref.columnId) ?? 0) + 1);
    case "compartment": return t.ed.kinds.compartment;
    case "board": return hit?.parent?.split?.along === "width" ? t.ed.kinds.boardWidth : t.ed.kinds.boardHeight;
    case "front": {
      const f = hit?.node.front;
      return f ? `${t.ed.doorKinds[f.kind]}${f.glass ? ` · ${t.ed.fields.glass}` : ""}` : t.ed.fields.fronts;
    }
    case "element":
      if (!element) return t.ed.kinds.shelf;
      if (element.type === "shelf" && element.glass) return t.ed.kinds.glassShelf;
      return t.ed.kinds[element.type];
  }
}

function Inspector({ sel, cabinet }: { sel: Selection; cabinet: ResolvedCabinet }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const d = api.design;
  const p = api.profile;
  const f = t.ed.fields;
  const { cabinet: cab, column, hit, element } = lookup(d, sel.ref);
  const up = parentSelection(d, sel);
  const title = selectionTitle(t, d, sel);
  const compRef: DesignRef = { cabinetId: sel.ref.cabinetId, columnId: sel.ref.columnId!, nodeId: sel.ref.nodeId! };
  const resolved = sel.ref.nodeId ? resolvedNodeOf(d, compRef, p) : undefined;
  const fig = (v: number) => mm(v, intl);

  let info = "";
  let onDelete: (() => void) | undefined;
  let deleteReason: string | undefined;
  let body: ReactNode = null;
  const colours = slotsOf(d, sel).map((s) => <ColourField key={s} sel={sel} slot={s} />);
  const handle = handleRef(d, sel);

  switch (sel.kind) {
    case "column": {
      info = t.ed.info.column;
      const rc = cabinet.columns.find((c) => c.id === sel.ref.columnId);
      if (cab && cab.columns.length > 1) onDelete = () => api.apply(remove(d, sel.ref, p), cabinetSelection(cab.id));
      else deleteReason = t.ed.cantDelete;
      body = (
        <>
          <MmField label={f.clearWidth} value={rc?.width} min={columnMinWidth(d, sel.ref, p)} max={cabinet.width} readOnly={cabinet.columns.length < 2}
            guess={schemaPathOf(d, sel.ref) && `${schemaPathOf(d, sel.ref)}.width`}
            onCommit={(v) => api.apply(setColumnWidth(d, sel.ref, v, "last", p))} />
          <div className="grid grid-cols-2 gap-3">
            {(["height", "depth"] as const).map((axis) => {
              const range = columnSizeRange(d, sel.ref, axis, p);
              return (
                <MmField key={axis} name={`column-${axis}`} label={f[axis]} value={rc?.[axis]} min={range.min} max={range.max} readOnly={!!cabinet.top.slope}
                  guess={schemaPathOf(d, sel.ref) && `${schemaPathOf(d, sel.ref)}.${axis}`}
                  info={axis === "height" ? (
                    <span className="-my-1 inline-flex"><InfoTip label={f.height}>
                      <span className="grid gap-2">
                        <span>{f.columnSizes}</span>
                        <TipWithKeys label={t.keys.a.columnHeight} keys={KEYMAP.design.columnHeight} />
                        <TipWithKeys label={t.keys.a.columnDepth} keys={KEYMAP.design.columnDepth} />
                        <span className="flex items-center gap-2">
                          <span>{t.keys.a.columnTaller} · {t.keys.a.columnLower}</span>
                          <Keys keys={KEYMAP.design.columnTaller} /><Keys keys={KEYMAP.design.columnLower} />
                        </span>
                      </span>
                    </InfoTip></span>
                  ) : undefined}
                  onCommit={(v) => api.apply(setColumnSize(d, sel.ref, axis, v))} />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1">
            <Button type="button" variant="outline" size="sm" onClick={() => {
              const r = addColumnAt(d, sel.ref.cabinetId, rc?.index ?? 0, p);
              api.apply(r.design, r.ref ? { kind: "column", ref: r.ref } : undefined);
            }}><Plus />{f.addColumn}</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => api.apply(equaliseColumns(d, sel.ref.cabinetId))}>{f.equalise}</Button>
            {column && (column.height !== undefined || column.depth !== undefined) && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="sm" aria-keyshortcuts={ariaKeys(KEYMAP.design.columnFullSize)}
                    onClick={() => api.apply(setColumnSize(setColumnSize(d, sel.ref, "height", cabinet.height), sel.ref, "depth", cabinet.depth))}>{f.fullSize}</Button>
                </TooltipTrigger>
                <TooltipContent><TipWithKeys label={t.keys.a.columnFullSize} keys={KEYMAP.design.columnFullSize} /></TooltipContent>
              </Tooltip>
            )}
          </div>
          {colours}
        </>
      );
      break;
    }
    case "upright": {
      info = t.ed.info.upright;
      onDelete = () => {
        const r = deleteSelection(d, sel, p);
        if (r) api.apply(r.design, r.select);
      };
      const left = cabinet.columns[sel.index - 1];
      body = left && (
        <>
          <MmField label={`${t.ed.kinds.column(sel.index)} · ${f.clearWidth}`} value={left.width} min={columnMinWidth(d, { cabinetId: sel.ref.cabinetId, columnId: left.id }, p)}
            max={left.width + (cabinet.columns[sel.index]?.width ?? 0) - columnMinWidth(d, { cabinetId: sel.ref.cabinetId, columnId: cabinet.columns[sel.index]?.id }, p)}
            onCommit={(v) => api.apply(nudgeUpright(d, sel.ref.cabinetId, sel.index, v - left.width, p))} />
          <Measure label={f.position} value={fig(left.x + left.width + carcassThickness(cabinet, "upright") / 2)} />
          <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => {
            const r = addColumnAt(d, sel.ref.cabinetId, sel.index, p);
            api.apply(r.design, r.ref ? { kind: "column", ref: r.ref } : undefined);
          }}><Plus />{f.addColumn}</Button>
          <ColourField sel={sel} slot="carcass" />
        </>
      );
      break;
    }
    case "compartment": {
      info = t.ed.info.compartment;
      const node = hit?.node;
      const parentAxis = hit?.parent?.split?.along;
      if (hit?.parent) onDelete = () => api.apply(remove(d, sel.ref, p), up ?? undefined);
      else deleteReason = t.ed.cantDelete;
      const across = node?.split?.along === "width" ? node.split.children.length : 1;
      const next = hit?.parent && hit.index < hit.parent.split!.children.length - 1;
      body = resolved && node && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {parentAxis === "width"
              ? <MmField label={f.clearWidth} value={resolved.width} min={20} max={5000} guess={nodeGuess(d, sel.ref, "size")} onCommit={(v) => api.apply(setNodeSize(d, sel.ref, v, p))} />
              : <Measure label={f.clearWidth} value={fig(resolved.width)} />}
            {parentAxis === "height"
              ? <MmField label={f.clearHeight} value={resolved.height} min={20} max={5000} guess={nodeGuess(d, sel.ref, "size")} onCommit={(v) => api.apply(setNodeSize(d, sel.ref, v, p))} />
              : <Measure label={f.clearHeight} value={fig(resolved.height)} />}
          </div>
          {(!node.split || node.split.along === "width") && (
            <Stepper label={f.dividers} value={across} min={1} max={6} onChange={(n) => api.apply(setAcross(d, sel.ref, n, p))} />
          )}
          {next && <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => api.apply(merge(d, sel.ref, p))}>{f.merge}</Button>}
          {colours}
        </>
      );
      break;
    }
    case "board": {
      info = t.ed.info.board;
      onDelete = () => api.apply(merge(d, sel.ref, p), { kind: "compartment", ref: sel.ref });
      const along = hit?.parent?.split?.along ?? "height";
      body = resolved && (
        <>
          <MmField label={along === "height" ? f.clearHeight : f.clearWidth} value={along === "height" ? resolved.height : resolved.width} min={20} max={5000}
            guess={nodeGuess(d, sel.ref, "size")} info={<InfoTip label={f.position}>{t.ed.info.board}</InfoTip>}
            onCommit={(v) => api.apply(setNodeSize(d, sel.ref, v, p))} />
          {colours}
        </>
      );
      break;
    }
    case "front": {
      info = t.ed.info.front;
      onDelete = () => api.apply(remove(d, sel.ref, p), up ?? undefined);
      const fr = hit?.node.front;
      if (!fr) break;
      const setF = (patch: Partial<Front>) => {
        const nextFront = { ...fr, ...patch } as Record<string, unknown>;
        for (const k of Object.keys(nextFront)) if (nextFront[k] === undefined) delete nextFront[k];
        api.apply(setFront(d, sel.ref, nextFront as Front));
      };
      const slots = frontSlots(d, cabinet, sel.ref);
      const hinged = fr.kind === "hinged_left" || fr.kind === "hinged_right" || fr.kind === "double";
      body = (
        <>
          <Group label={f.doorType} guess={nodeGuess(d, sel.ref, "front.kind")}>
            <OptionCards label={f.doorType} value={fr.kind} onChange={(k: FrontKind) => setF({ kind: k })}
              options={(["hinged_left", "hinged_right", "double", "lift_up", "drop_down", "panel"] as const).map((k) => ({ value: k, label: t.ed.doorKinds[k], picture: k }))} />
          </Group>
          <Group label={f.infill}>
            <OptionCards label={f.infill} columns={2} value={fr.glass ? "glass" : "board"} onChange={(v) => setF({ glass: v === "glass" ? true : undefined })}
              options={[
                { value: "board", label: f.panel, picture: fr.kind === "double" ? "double" : "hinged_left" },
                { value: "glass", label: f.glass, picture: fr.kind === "double" ? "glass_pair" : "glass_door", disabled: api.hasGlass ? undefined : t.ed.add.noGlass },
              ]} />
          </Group>
          <Group label={f.position}>
            <OptionCards label={f.position} columns={2} value={fr.position ?? "overlay"} onChange={(v) => setF({ position: v === "overlay" ? undefined : v })}
              options={[{ value: "overlay", label: f.overlay, picture: "overlay" }, { value: "inset", label: f.inset, picture: "inset" }]} />
          </Group>
          {(() => {
            // A front that reaches a rounded corner follows the curve, unless kept square (and nothing stands in the curve).
            const rc = api.build.cabinets.find((x) => x.id === sel.ref.cabinetId);
            const at = pathOfRef({ ...sel.ref, front: undefined });
            if (!rc || !frontAtCurve(rc, at)) return null;
            // Kept square, an inset door runs into a curve round inside: said under the box (a warning, not refused).
            const warn = fr.followCurve === false && !frontCanBeSquare(rc, at);
            return (
              <div className="grid gap-1">
                <Label className="flex items-center gap-2 text-sm font-normal text-foreground">
                  <Checkbox checked={fr.followCurve !== false} onCheckedChange={(on) => setF({ followCurve: on ? undefined : false })} />
                  {t.corners.follow.label}<InfoTip label={t.corners.follow.label}>{t.corners.follow.hint}</InfoTip>
                </Label>
                {warn && <p role="status" className="pl-6 text-xs text-warn-foreground">{t.corners.follow.inside}</p>}
              </div>
            );
          })()}
          {hinged && (
            <Group label={f.hinges}>
              <OptionCards label={f.hinges} columns={2} value={fr.opening ?? "standard"} onChange={(v) => setF({ opening: v === "standard" ? undefined : v })}
                options={[{ value: "standard", label: f.standard, picture: fr.kind === "hinged_right" ? "hinged_right" : "hinged_left" }, { value: "wide", label: f.wide, picture: "double" }]} />
            </Group>
          )}
          {fr.kind !== "panel" && (() => {
            // The hinges of this front (and a flap's lift system): their model and count per leaf, from the build.
            const at = pathOfRef(sel.ref);
            const role = fr.glass ? "glassHinge" : fr.opening === "wide" ? "wideHinge" : "hinge";
            const hinges = fittingAt(api.build, ["hinge", "wideHinge", "glassHinge"], (s) => s === at);
            const leaves = fr.kind === "double" ? 2 : 1;
            const setHinges = (patch: { hardwareId?: string | undefined; count?: number | undefined }) => {
              const next = { ...(fr.hinges ?? {}), ...patch } as Record<string, unknown>;
              for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
              setF({ hinges: Object.keys(next).length ? next as Front["hinges"] : undefined });
            };
            const flapRole = fr.kind === "lift_up" ? "liftUp" : fr.kind === "drop_down" ? "dropDown" : null;
            const mechanism = flapRole ? fittingAt(api.build, [flapRole], (s) => s === at) : null;
            return (
              <>
                <ModelField role={role} label={t.hw.field.hingeModel} value={fr.hinges?.hardwareId} inherited={hinges.hardwareId}
                  onChange={(id) => setHinges({ hardwareId: id })} />
                {hinges.quantity > 0 && (
                  <CountField label={t.hw.field.hingeCount} value={hinges.quantity / leaves} rule={hinges.rule !== undefined ? hinges.rule / leaves : undefined} max={8}
                    onChange={(n) => setHinges({ count: n })} />
                )}
                {flapRole && (
                  <ModelField role={flapRole} label={t.hw.field.mechanism} value={fr.mechanism?.hardwareId} inherited={mechanism?.hardwareId}
                    onChange={(id) => setF({ mechanism: id ? { hardwareId: id } : undefined })} />
                )}
              </>
            );
          })()}
          {slots && <Measure label={f.span} value={f.slots(slots.last - slots.first + 1)} />}
          {colours}
          {handle && <HandleField target={handle} />}
        </>
      );
      break;
    }
    case "element": {
      info = t.ed.info.element;
      onDelete = () => api.apply(remove(d, sel.ref, p), up ?? undefined);
      body = element && resolved && <ElementBody el={element} at={atOf(element, resolved)} height={resolved.height} floor={resolved.z} colours={colours} handle={handle} />;
      break;
    }
    case "cabinet":
      break;
  }

  return (
    <>
      <Header title={title} info={info} onBack={up ? () => api.select(up) : undefined} onDelete={onDelete} deleteReason={onDelete ? undefined : deleteReason}
        after={column && sel.kind !== "column" ? <span className="hidden truncate text-xs text-muted-foreground @[18rem]:inline">{t.ed.kinds.column((cab?.columns.indexOf(column) ?? 0) + 1)}</span> : null} />
      <Body>{body}</Body>
    </>
  );
}

/** The resolved height (above the compartment's bottom) of a positioned element. */
function atOf(el: Element, n: NonNullable<ReturnType<typeof resolvedNodeOf>>): number | undefined {
  const r = n.elements.find((e) => e.id === el.id);
  return r && "z" in r ? r.z - n.z : undefined;
}

function ElementBody({ el, at, height, floor, colours, handle }: { el: Element; at: number | undefined; height: number; floor: number; colours: ReactNode; handle: DesignRef | null }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const f = t.ed.fields;
  const sel = api.selection;
  const set = (patch: Record<string, unknown>) => api.apply(updateElement(api.design, sel.ref, patch));
  const position = at !== undefined && (
    <div className="grid grid-cols-2 gap-3">
      <MmField label={f.position} value={Math.round(at * 10) / 10} min={0} max={height} onCommit={(v) => api.apply(moveElement(api.design, sel.ref, v, api.profile))} />
      <Measure label={f.fromFloor} value={mm(Math.round((floor + at) * 10) / 10, intl)} />
    </div>
  );
  switch (el.type) {
    case "shelf":
      return (
        <>
          {position}
          <Group label={f.mount}>
            <OptionCards label={f.mount} columns={2} value={el.mount ?? "adjustable"} onChange={(v) => set({ mount: v === "adjustable" ? undefined : v })}
              options={[{ value: "adjustable", label: f.adjustable, picture: "shelf_adjustable" }, { value: "fixed", label: f.fixed, picture: "shelf_fixed" }]} />
          </Group>
          <Group label={f.shelfDepth}>
            <OptionCards label={f.shelfDepth} columns={3} value={el.glass ? "glass" : el.depth ?? "full"}
              onChange={(v) => set(v === "glass" ? { glass: true, depth: undefined } : { glass: undefined, depth: v === "full" ? undefined : v })}
              options={[
                { value: "full", label: f.full, picture: "shelf_adjustable" },
                { value: "half", label: f.half, picture: "shelf_half" },
                { value: "glass", label: f.glass, picture: "shelf_glass", disabled: api.hasGlass ? undefined : t.ed.add.noGlass },
              ]} />
          </Group>
          {colours}
        </>
      );
    case "pullout_shelf":
      return <>{position}{colours}</>;
    case "rail":
      return (
        <>
          {position}
          <Group label={f.railKind}>
            <OptionCards label={f.railKind} value={el.kind ?? "fixed"} onChange={(v) => set({ kind: v === "fixed" ? undefined : v })}
              options={(["fixed", "fold_down", "pull_out"] as const).map((k) => ({ value: k, label: k === "fixed" ? t.ed.add.railFixed : k === "fold_down" ? t.ed.add.railFoldDown : t.ed.add.railPullOut, picture: `rail_${k}` as PictureName }))} />
          </Group>
        </>
      );
    case "drawers":
      return (
        <>
          <Stepper label={f.count} value={el.count ?? 1} min={1} max={8} guess={nodeGuess(api.design, sel.ref, "count")} onChange={(n) => set({ count: n })} />
          <Group label={f.runner}>
            <OptionCards label={f.runner} value={el.runner ?? "standard"} onChange={(v) => set({ runner: v === "standard" ? undefined : v })}
              options={(["standard", "soft_close", "push"] as const).map((k) => ({ value: k, label: f.runners[k], picture: `runner_${k}` as PictureName }))} />
          </Group>
          <ModelField role="slide" label={t.hw.field.series} value={el.slide?.hardwareId}
            inherited={fittingAt(api.build, ["slide"], (s) => sourceMatches(pathOfRef({ ...sel.ref, elementId: undefined }), s)).hardwareId}
            onChange={(id) => set({ slide: id ? { hardwareId: id } : undefined })} />
          <Group label={f.position}>
            <OptionCards label={f.position} columns={2} value={el.inner ? "inset" : "overlay"} onChange={(v) => set({ inner: v === "inset" ? true : undefined })}
              options={[{ value: "overlay", label: f.overlay, picture: "overlay" }, { value: "inset", label: f.inset, picture: "inset" }]} />
          </Group>
          {colours}
          {handle && <HandleField target={handle} />}
        </>
      );
    case "back":
      return (
        <>
          <Group label={f.backPosition}>
            <OptionCards label={f.backPosition} value={el.position ?? "rear"} onChange={(v) => set({ position: v === "rear" ? undefined : v })}
              options={(["rear", "middle", "front"] as const).map((k) => ({ value: k, label: f.backPositions[k], picture: `back_${k}` as PictureName }))} />
          </Group>
          {colours}
        </>
      );
    case "cutout":
      return (
        <>
          <Group label={f.shape}>
            <OptionCards label={f.shape} columns={2} value={el.shape} onChange={(v) => set(v === "rect" ? { shape: v, height: el.height ?? el.width } : { shape: v, height: undefined })}
              options={[{ value: "round", label: f.round, picture: "hole_round" }, { value: "rect", label: f.rect, picture: "hole_rect" }]} />
          </Group>
          <div className="grid grid-cols-2 gap-3">
            <MmField label={el.shape === "round" ? f.diameter : f.holeWidth} value={el.width} min={5} max={1000} onCommit={(v) => set({ width: v })} />
            {el.shape === "rect" && <MmField label={f.holeHeight} value={el.height} min={5} max={1000} onCommit={(v) => set({ height: v })} />}
            <MmField label={f.u} value={el.u} min={0} max={5000} onCommit={(v) => set({ u: v })} />
            <MmField label={f.v} value={el.v} min={0} max={5000} onCommit={(v) => set({ v: v })} />
          </div>
          <Measure label={f.panel} value={f.panels[el.panel]} />
        </>
      );
  }
}

/** A compartment split into `n` niches across (1: no dividers): existing dividers are merged first. */
function setAcross(design: Design, ref: DesignRef, n: number, profile: ReturnType<typeof useEditor>["profile"]): Design {
  let d = design;
  let target = ref;
  const { hit } = lookup(d, ref);
  let node = hit?.node;
  if (node?.split?.along === "width") {
    // Merge the children into the first, which then takes the compartment's place.
    const first = node.split.children[0]!.id;
    for (let k = node.split.children.length - 1; k > 0; k--) {
      const next = merge(d, { ...ref, nodeId: first }, profile);
      if (next === d) return design;
      d = next;
    }
    const after = lookup(d, { ...ref, nodeId: ref.nodeId! });
    target = after.hit ? ref : { ...ref, nodeId: first };
    node = lookup(d, target).hit?.node;
  }
  if (n <= 1) return d;
  const r = split(d, target, "width", n, profile);
  return r.design;
}


/** The schema path of a field of the selected node or element (a guess mark's path). */
function nodeGuess(d: Parameters<typeof schemaPathOf>[0], ref: Parameters<typeof schemaPathOf>[1], field: string): string | null {
  const base = schemaPathOf(d, ref);
  return base && `${base}.${field}`;
}

/**
 * The Corners panel: the twelve outer edges of a cabinet, in three views (front, top, side). Each has a small drawing with
 * the handles of its corners, the radius of each (0: square), with "same for all" (Figma's linked corners), and how each
 * rounded corner is made. From the front, the handles in the main drawing set the same radii.
 */
function CornersPanel({ cabinet }: { cabinet: ResolvedCabinet }) {
  const api = useEditor();
  const { t } = useI18n();
  const C = t.corners;
  const cab = api.design.cabinets.find((c) => c.id === cabinet.id)!;
  const [view, setView] = useState<CornerView>("front");
  const [linked, setLinked] = useState(false);
  const usual = api.profile.construction.corners.method;
  const list = VIEW_CORNERS[view] as readonly AnyCorner[];
  const spec = (k: AnyCorner) => cornerSpec(cab, k);
  const ranges = new Map(list.map((k) => [k, cornerRadiusRange(api.design, cab.id, k, api.profile)]));
  const setRadius = (k: AnyCorner, v: number) => {
    const keys = linked ? list.filter((x) => ranges.get(x)) : [k];
    api.apply(keys.reduce((d, x) => setCorner(d, cab.id, x, v > 0 ? { radius: v } : null, api.profile), api.design));
  };
  const round = roundedCorners(cab, view);
  const parts = api.build.parts.filter((p) => p.cabinetId === cab.id);
  const count = (pred: (p: (typeof parts)[number]) => boolean) => parts.filter(pred).reduce((n, p) => n + p.quantity, 0);
  const adds = [
    count((p) => p.role === "corner_block") && C.adds.block(count((p) => p.role === "corner_block")),
    count((p) => p.role === "bent_corner") && C.adds.bent(count((p) => p.role === "bent_corner")),
    count((p) => !!p.bends?.length) && C.adds.kerf(count((p) => !!p.bends?.length)),
  ].filter(Boolean).join(" · ");
  const first = round[0] && (spec(round[0])!.method ?? usual);
  return (
    <>
      <Segmented label={C.view} className="w-full [&>*]:flex-1" value={view} onChange={setView} options={CORNER_VIEWS.map((v) => ({ value: v, label: C.views[v] }))} />
      <p className="text-sm text-muted-foreground">{view === "front" ? C.hint : C.viewHint[view]}</p>
      <CornersDrawing cabinet={cabinet} view={view} linked={linked} />
      <Group label={C.title}>
        <div className="grid grid-cols-2 gap-3">
          {list.map((k) => {
            const r = ranges.get(k);
            const blocked = !r && !spec(k) ? cornerBlocked(cabinet, k, usual) : null;
            return (
              <MmField key={k} name={`corner-${k}`} label={C.names[k]} value={spec(k)?.radius ?? 0} min={0} max={r?.max ?? 0}
                readOnly={!r} placeholder={blocked ? C.blocked[blocked] : undefined}
                info={blocked ? <InfoTip label={C.names[k]}>{C.blocked[blocked]}</InfoTip> : undefined}
                onCommit={(v) => setRadius(k, v)} />
            );
          })}
        </div>
        <Label className="flex items-center gap-2 text-sm font-normal text-foreground">
          <Checkbox checked={linked} onCheckedChange={(on) => setLinked(on === true)} />
          {C.same}
        </Label>
      </Group>
      {round.map((k) => (
        <SelectField key={k} label={C.method(C.names[k])} value={spec(k)!.method ?? usual}
          onChange={(v) => api.apply(setCorner(api.design, cab.id, k, { method: v as CornerMethod }, api.profile))}
          choices={CORNER_METHODS.map((x) => ({ value: x, label: C.methods[x] }))} />
      ))}
      {first && <p className="text-xs text-muted-foreground">{(view === "front" ? C.methodHint : C.methodHintDepth)[first]}</p>}
      {adds && <p role="status" className="text-xs text-muted-foreground tabular-nums">{adds}</p>}
    </>
  );
}
const CORNER_VIEWS: readonly CornerView[] = ["front", "plan", "side"];

/** The room the small drawing of a view has, px, and the margin its dots and labels need. */
const DRAWING = { w: 248, h: 168, pad: 20 };
/** The carcass seen from one view, to scale, its corners round, with their handles (CornerGrips). */
function CornersDrawing({ cabinet: c, view, linked }: { cabinet: ResolvedCabinet; view: CornerView; linked: boolean }) {
  const { t } = useI18n();
  const C = t.corners;
  const b = viewBox(c, view);
  const s = Math.min((DRAWING.w - 2 * DRAWING.pad) / (b.x1 - b.x0), (DRAWING.h - 2 * DRAWING.pad) / (b.z1 - b.z0));
  const X = (x: number) => DRAWING.w / 2 + (x - (b.x0 + b.x1) / 2) * s;
  const Y = (z: number) => DRAWING.h / 2 - (z - (b.z0 + b.z1) / 2) * s;
  const rounded: Rounded = {};
  for (const k of VIEW_CORNERS[view] as readonly AnyCorner[]) {
    const { inward } = cornerPlace(c, k);
    const r = radiusOf(c, k);
    if (r > 0) rounded[inward.x > 0 ? (inward.z > 0 ? "x0y0" : "x0yW") : inward.z > 0 ? "xLy0" : "xLyW"] = r;
  }
  const points = cutRect(b.x0, b.z0, b.x1, b.z1, {}, rounded).map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(" ");
  return (
    <svg width={DRAWING.w} height={DRAWING.h} role="group" aria-label={C.drawing(C.views[view])} className="mx-auto touch-none rounded-lg border bg-muted/40 text-2xs">
      <polygon points={points} className="fill-card stroke-foreground/70" strokeWidth={1.2} strokeLinejoin="round" />
      {view === "plan" && <text x={DRAWING.w / 2} y={Y(b.z0) + 13} textAnchor="middle" className="fill-muted-foreground">{C.frontEdge}</text>}
      {view === "side" && <text textAnchor="middle" transform={`translate(${X(b.x0) - 7} ${DRAWING.h / 2}) rotate(-90)`} className="fill-muted-foreground">{C.frontEdge}</text>}
      <CornerGrips key={view} cabinet={c} view={view} linked={linked} X={X} Y={Y} s={s} />
    </svg>
  );
}

/** The corners of a top laid on the sides (or of a worktop), rounded seen from above, with "same for all". */
export function PlanCornersFields({ owner, plan }: { owner: { cabinetId: string } | { worktopId: string }; plan: Partial<Record<(typeof PLAN_CORNERS)[number], number>> | undefined }) {
  const api = useEditor();
  const { t } = useI18n();
  const C = t.corners.plan;
  const [linked, setLinked] = useState(false);
  const range = planRadiusRange(api.design, owner, api.profile);
  return (
    <Group label={C.title} info={<InfoTip label={C.title}>{C.hint}</InfoTip>}>
      <div className="grid grid-cols-2 gap-3">
        {PLAN_CORNERS.map((k) => (
          <MmField key={k} name={`plan-${k}`} label={C.names[k]} value={plan?.[k] ?? 0} min={0} max={range?.max ?? 0} readOnly={!range}
            onCommit={(v) => api.apply(setPlanCorner(api.design, owner, linked ? "all" : k, v, api.profile))} />
        ))}
      </div>
      {range ? (
        <Label className="flex items-center gap-2 text-sm font-normal text-foreground">
          <Checkbox checked={linked} onCheckedChange={(on) => setLinked(on === true)} />
          {t.corners.same}
        </Label>
      ) : <p className="text-xs text-muted-foreground">{C.onlyOn}</p>}
    </Group>
  );
}
