import { FRONT_KINDS, TEMPLATE_IDS, type Board, type DesignInput, type EngineMessage, type FrontKind, type InputIssue, type ResolvedCabinet, type TemplateId } from "@timbr/engine";
import { ArrowDown, ArrowUp, Check, Copy, Plus, Redo2, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import {
  addCabinet, addColumn, addRow, duplicateCabinet, duplicateColumn, editorPaths, fieldPath, issueAt, moveColumn, moveRow,
  removeCabinet, removeColumn, removeRow, rowDrawers, rowFieldPaths, rowHasMore, rowKind, rowShelves, rowsOf, setCabinetBoard, setRowKind,
  updateCabinet, updateColumn, updateRow, type CabinetInput, type RowKind, type Selection,
} from "../lib/design-edit";
import { CHECKS_UI } from "../lib/features";
import { mm } from "../lib/format";
import { issueText, messageText } from "../lib/labels";
import { Chip } from "./Chip";
import { NumberField, Segmented, SelectField, TextField, type Guess } from "./Field";
import { IconButton } from "./shell/TopBar";
import { pointing } from "./CabinetSelect";

/** `draft`: a proposal not stored yet (drawing intake review). */
export type SaveStatus = "saved" | "pending" | "saving" | "invalid" | "draft" | { error: string };

/** Values the AI guessed, by design path (`cabinets.0.depth`): marked until edited or confirmed. */
export interface Guesses {
  paths: ReadonlySet<string>;
  onConfirm: (path: string) => void;
}

interface Props {
  design: DesignInput;
  /** Resolved cabinets of the current design, or null while it is invalid. */
  resolved: ResolvedCabinet[] | null;
  /** Engine messages of the current design (empty while it is invalid). */
  messages: EngineMessage[];
  issues: InputIssue[];
  boards: Board[];
  defaults: { carcassBoardId: string; frontBoardId: string };
  selection: Selection;
  onSelect: (s: Selection) => void;
  /** `key` names the field, so typing in one field undoes as one step. */
  onChange: (design: DesignInput, key: string | null) => void;
  undo: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };
  status: SaveStatus;
  /** Shown first in the toolbar (the Design/Parts switch on narrow windows). */
  lead?: ReactNode;
  /** Shown at the top of the scrolling area, before the issues (the model's notes on the intake review). */
  intro?: ReactNode;
  guesses?: Guesses;
  /** The cabinet pointed at in the open cabinet list, for the views to light it; null when none is. */
  onPointCabinet?: (cabinetId: string | null) => void;
}

const heading = "text-xs font-semibold text-muted-foreground";

/** A secondary action of the editor (Add, Duplicate, Remove, Move): a quiet ghost button. */
function Quiet({ icon, children, ...props }: React.ComponentProps<typeof Button> & { icon?: ReactNode }) {
  return (
    <Button type="button" variant="ghost" size="xs" className="text-muted-foreground hover:text-foreground" {...props}>
      {icon}
      {children}
    </Button>
  );
}

function Messages({ list }: { list: EngineMessage[] }) {
  const { t } = useI18n();
  if (list.length === 0) return null;
  return (
    <ul className="grid gap-0.5 text-xs">
      {list.map((m, i) => (
        <li key={i} className={m.level === "blocking" ? "font-medium text-block-foreground" : m.level === "warning" ? "text-warn-foreground" : "text-muted-foreground"}>
          {messageText(t, m)}
        </li>
      ))}
    </ul>
  );
}

/** The guess mark's tag: "guess" and a Confirm control (DESIGN.md: guess mark). */
export function GuessTag({ what, onConfirm }: { what: string; onConfirm: () => void }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-sm border border-dashed border-faint pl-1.5 text-2xs leading-5 font-normal text-muted-foreground">
      {t.editor.guess}
      <button type="button" className="grid size-5 place-items-center rounded-r-sm text-foreground hover:bg-accent" aria-label={t.editor.confirmGuess(what)} data-tip={t.editor.confirm}
        onClick={(e) => { e.stopPropagation(); onConfirm(); }}><Check aria-hidden="true" className="size-3" /></button>
    </span>
  );
}

/** Edits every field of the design schema: cabinets, their columns and the sections of the selected column. */
export function DesignEditor({ design, resolved, messages: allMessages, issues, boards, defaults, selection, onSelect, onChange, undo, status, lead, intro, guesses, onPointCabinet }: Props) {
  const messages = CHECKS_UI ? allMessages : [];
  const { t, intl } = useI18n();
  const marked = (path: string) => guesses?.paths.has(path) ?? false;
  /** Something inside this element is guessed. */
  const markedUnder = (path: string) => !!guesses && [...guesses.paths].some((p) => p === path || p.startsWith(`${path}.`));
  const tag = (path: string, what: string) => (marked(path) ? <GuessTag what={what} onConfirm={() => guesses!.onConfirm(path)} /> : null);
  const guess = (path: string, what: string): Guess | undefined => (marked(path) ? { tag: tag(path, what) } : undefined);
  /** An edited value counts as checked. */
  const touch = (...paths: string[]) => paths.forEach((p) => marked(p) && guesses!.onConfirm(p));
  const ci = Math.min(selection.cabinet, design.cabinets.length - 1);
  const cab = design.cabinets[ci]!;
  const col = Math.min(selection.column, cab.columns.length - 1);
  const column = cab.columns[col]!;
  const rows = rowsOf(column);
  const si = selection.section === null ? null : Math.min(selection.section, rows.length - 1);
  const rCab = resolved?.[ci];

  // A section selected in the drawing scrolls into view; one selected here does not move under the pointer.
  const selectedCard = useRef<HTMLDivElement>(null);
  const selectedHere = useRef(false);
  useEffect(() => {
    if (!selectedHere.current) selectedCard.current?.scrollIntoView({ block: "nearest" });
    selectedHere.current = false;
  }, [ci, col, si]);
  const rCol = rCab?.columns[col];

  const err = (path: string) => {
    const i = issueAt(issues, path);
    return i ? issueText(t, i) : undefined;
  };
  const shown = editorPaths(design);
  const general = issues.filter((i) => !shown.has(i.path));
  const board = (id: string) => boards.find((b) => b.id === id);
  const boardLabel = (b: Board) => `${b.supplierRef ?? b.id} · ${b.thickness}`;

  const select = (s: Partial<Selection>) => {
    selectedHere.current = true;
    onSelect({ cabinet: ci, column: col, section: si, ...s });
  };
  const cabinetPatch = (key: string, patch: Parameters<typeof updateCabinet>[2]) => {
    touch(`${fieldPath(ci)}.${key}`);
    onChange(updateCabinet(design, ci, patch), `${ci}.${key}`);
  };

  // Messages: the cabinet's own, its width overflow under the columns, then per column and per section.
  const cabMsgs = messages.filter((m) => m.cabinetId === cab.id && !m.partId && (m.path === undefined || m.path === cab.id) && m.params.axis !== "width");
  const widthMsgs = messages.filter((m) => m.path === cab.id && m.params.axis === "width");
  const colMsgs = messages.filter((m) => m.path === `${cab.id}/${column.id}`);
  // A row's messages: its own and those of what is inside it (elements, fronts, nested compartments).
  const secMsgs = (k: number) => {
    const p = `${cab.id}/${column.id}/${rows[k]!.id}`;
    return messages.filter((m) => m.path !== undefined && (m.path === p || m.path.startsWith(`${p}/`)) && !m.partId);
  };

  const boardField = (slot: "carcass" | "front", label: string) => {
    const key = slot === "carcass" ? "carcassBoardId" : "frontBoardId";
    const path = `${fieldPath(ci)}.materials.${slot}.boardId`;
    const value = cab.materials?.[slot]?.boardId;
    const effective = board(value ?? defaults[key]);
    const def = board(defaults[key]);
    return (
      <SelectField label={label} value={value ?? ""} error={err(path)} guess={guess(path, label)}
        onChange={(v) => { touch(path); onChange(setCabinetBoard(design, ci, slot, v === "" ? undefined : v), `${ci}.${slot}`); }}
        choices={[
          { value: "", label: t.editor.workshopDefault(def ? boardLabel(def) : defaults[key]), before: <Chip color={def?.color} /> },
          ...boards.map((b) => ({ value: b.id, label: `${boardLabel(b)} · ${b.name}`, before: <Chip color={b.color} /> })),
          ...(value !== undefined && !board(value) ? [{ value, label: t.editor.unknownBoard(value), before: <Chip color={effective?.color} /> }] : []),
        ]} />
    );
  };

  const statusText = status === "saved" ? t.editor.status.saved
    : status === "pending" ? t.editor.status.pending
    : status === "saving" ? t.editor.status.saving
    : status === "invalid" ? t.editor.status.invalid
    : status === "draft" ? t.editor.status.draft
    : t.editor.status.error(status.error);

  // Rows are stored bottom to top; the list shows them top to bottom, as drawn.
  const order = rows.map((_, k) => k).reverse();
  const addFrom = (template: TemplateId) => {
    const r = addCabinet(design, ci, template, { glass: boards.some((b) => b.kind === "glass") });
    onChange(r.design, null);
    select({ cabinet: r.index, column: 0, section: null });
  };

  return (
    <>
      <div className="flex min-w-0 items-center gap-1 border-b border-border-soft px-4 py-2">
        {lead}
        <IconButton label={t.editor.undo} size="icon-sm" onClick={undo.onUndo} disabled={!undo.canUndo} aria-keyshortcuts="Control+Z Meta+Z"><Undo2 /></IconButton>
        <IconButton label={t.editor.redo} size="icon-sm" onClick={undo.onRedo} disabled={!undo.canRedo} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"><Redo2 /></IconButton>
        <span className={cn("min-w-0 flex-1 truncate pr-2 text-right text-xs", typeof status === "object" || status === "invalid" ? "font-medium text-foreground" : "text-muted-foreground")} role="status" data-tip-cut={statusText}>
          {statusText}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {intro}
        {general.length > 0 && (
          <div className="border-b border-border-soft px-6 py-3" role="alert">
            <p className={heading}>{t.editor.toFix}</p>
            <ul className="mt-1 grid gap-0.5 text-xs font-medium text-foreground">
              {general.map((i, k) => <li key={k}>{issueText(t, i)}</li>)}
            </ul>
          </div>
        )}

        {/* Cabinet ------------------------------------------------------------------------------ */}
        <section aria-labelledby="ed-cabinet-h" className="grid gap-3.5 border-b border-border-soft px-6 py-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 id="ed-cabinet-h" className={heading}>{t.editor.cabinet}</h2>
            {tag(fieldPath(ci), t.editor.cabinet)}
            {design.cabinets.length > 1 && (
              <Select value={String(ci)} onValueChange={(v) => select({ cabinet: Number(v), column: 0, section: null })} onOpenChange={(o) => !o && onPointCabinet?.(null)}>
                <SelectTrigger size="sm" aria-label={t.editor.cabinet} className="min-w-0 max-w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {design.cabinets.map((c, k) => <SelectItem key={k} value={String(k)} {...(c.id ? pointing(onPointCabinet, c.id) : {})}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <span className="flex-1" />
            <span className="-mr-2 flex flex-wrap">
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Quiet icon={<Plus />}>{t.editor.addCabinet}</Quiet></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {TEMPLATE_IDS.map((id) => <DropdownMenuItem key={id} onSelect={() => addFrom(id)}>{t.editor.templates[id]}</DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
              <Quiet icon={<Copy />} onClick={() => {
                const r = duplicateCabinet(design, ci, cab.name ? t.editor.copyName(cab.name) : undefined);
                onChange(r.design, null);
                select({ cabinet: r.index });
              }}>{t.editor.duplicate}</Quiet>
              <Quiet icon={<Trash2 />} disabled={design.cabinets.length <= 1} onClick={() => {
                onChange(removeCabinet(design, ci), null);
                select({ cabinet: Math.max(0, ci - 1), column: 0, section: null });
              }}>{t.editor.remove}</Quiet>
            </span>
          </div>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
            <TextField label={t.editor.name} value={cab.name ?? ""} error={err(`${fieldPath(ci)}.name`)} guess={guess(`${fieldPath(ci)}.name`, t.editor.name)}
              onChange={(v) => cabinetPatch("name", { name: v === "" ? undefined : v })} />
            <TextField label={t.editor.reference} tip={t.editor.referenceHint} value={cab.id} error={err(`${fieldPath(ci)}.id`)} guess={guess(`${fieldPath(ci)}.id`, t.editor.reference)}
              onChange={(v) => cabinetPatch("id", { id: v })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {(["width", "height", "depth"] as const).map((k) => (
              <NumberField key={k} label={t.editor[k]} unit={t.editor.mm} value={cab[k] as number | undefined} error={err(`${fieldPath(ci)}.${k}`)}
                guess={guess(`${fieldPath(ci)}.${k}`, t.editor[k])}
                onChange={(v) => cabinetPatch(k, { [k]: v } as Partial<CabinetInput>)} />
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3">
            {boardField("carcass", t.editor.carcassBoard)}
            {boardField("front", t.editor.frontBoard)}
          </div>
          <Messages list={cabMsgs} />
        </section>

        {/* Columns ------------------------------------------------------------------------------ */}
        <section aria-labelledby="ed-columns-h" className="grid gap-3.5 border-b border-border-soft px-6 py-5">
          <div className="flex items-center gap-3">
            <h2 id="ed-columns-h" className={heading} data-tip={t.editor.columnsHint}>{t.editor.columns}</h2>
            {tag(`${fieldPath(ci)}.columns`, t.editor.columns)}
            <span className="flex-1" />
            <span className="-mr-2">
              <Quiet icon={<Plus />} onClick={() => {
                const r = addColumn(design, ci, col);
                onChange(r.design, null);
                select({ column: r.index, section: null });
              }}>{t.editor.addColumn}</Quiet>
            </span>
          </div>
          <div className="flex gap-1.5" role="group" aria-label={t.editor.columns}>
            {cab.columns.map((c, k) => {
              const w = rCab?.columns[k]?.width;
              return (
                <button key={k} type="button" aria-pressed={k === col} onClick={() => select({ column: k, section: null })}
                  aria-label={t.editor.column(k + 1)}
                  style={{ flexGrow: w && w > 0 ? w : 1, flexBasis: 0 }}
                  className={cn("flex min-w-10 flex-col items-center rounded-md border px-1 py-1.5 text-sm transition-colors", k === col ? "border-highlight bg-primary-soft ring-1 ring-highlight" : "hover:border-input hover:bg-accent", markedUnder(fieldPath(ci, k)) && "border-dashed", markedUnder(fieldPath(ci, k)) && k !== col && "border-faint")}>
                  <span className="font-semibold">{k + 1}</span>
                  <span className={cn("max-w-full truncate text-2xs", c.width === undefined ? "text-faint" : "text-muted-foreground")}>{w !== undefined ? mm(w, intl) : "—"}</span>
                </button>
              );
            })}
          </div>
          <Messages list={widthMsgs} />
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            <NumberField className="w-36" label={`${t.editor.column(col + 1)} · ${t.editor.clearWidth}`} unit={t.editor.mm} value={column.width}
              placeholder={rCol ? t.editor.auto(mm(rCol.width, intl)) : t.editor.autoUnknown} error={err(`${fieldPath(ci, col)}.width`)}
              guess={guess(`${fieldPath(ci, col)}.width`, t.editor.clearWidth)}
              onChange={(v) => { touch(`${fieldPath(ci, col)}.width`); onChange(updateColumn(design, ci, col, { width: v }), `${ci}.${col}.width`); }} />
            <span className="-ml-2 flex flex-wrap items-center pb-0.5">
              {tag(fieldPath(ci, col), t.editor.column(col + 1))}
              <Quiet disabled={col === 0} onClick={() => {
                onChange(moveColumn(design, ci, col, -1), null);
                select({ column: col - 1 });
              }}>{t.editor.moveLeft}</Quiet>
              <Quiet disabled={col === cab.columns.length - 1} onClick={() => {
                onChange(moveColumn(design, ci, col, 1), null);
                select({ column: col + 1 });
              }}>{t.editor.moveRight}</Quiet>
              <Quiet icon={<Copy />} onClick={() => {
                const r = duplicateColumn(design, ci, col);
                onChange(r.design, null);
                select({ column: r.index });
              }}>{t.editor.duplicate}</Quiet>
              <Quiet icon={<Trash2 />} disabled={cab.columns.length <= 1} onClick={() => {
                onChange(removeColumn(design, ci, col), null);
                select({ column: Math.max(0, col - 1), section: null });
              }}>{t.editor.remove}</Quiet>
            </span>
          </div>
          <Messages list={colMsgs} />
        </section>

        {/* Sections ----------------------------------------------------------------------------- */}
        <section aria-labelledby="ed-sections-h" className="grid gap-3 px-6 py-5">
          <div className="flex items-center gap-3">
            <h2 id="ed-sections-h" className={heading}>{t.editor.sections(col + 1)}</h2>
            {tag(`${fieldPath(ci, col)}.root`, t.editor.sections(col + 1))}
            <span className="flex-1" />
            <span className="-mr-2">
              <Quiet icon={<Plus />} onClick={() => {
                const r = addRow(design, ci, col, si ?? rows.length - 1);
                onChange(r.design, null);
                select({ section: r.index });
              }}>{t.editor.addSection}</Quiet>
            </span>
          </div>
          {order.map((k) => {
            const s = rows[k]!;
            const rs = rCol && (rCol.root.split?.along === "height" && !rCol.root.front ? rCol.root.split.children[k] : rCol.root);
            const f = rowFieldPaths(design, ci, col, k);
            const path = f.path;
            const on = k === si;
            const key = (name: string) => `${ci}.${col}.${k}.${name}`;
            const patch = (name: string, at: string, p: Parameters<typeof updateRow>[4]) => {
              touch(at);
              onChange(updateRow(design, ci, col, k, p), key(name));
            };
            const kind = rowKind(s);
            const drawers = rowDrawers(s);
            const sectionName = t.editor.section(k + 1, rows.length);
            return (
              <div key={s.id} ref={on ? selectedCard : undefined} role="group" aria-label={sectionName}
                onFocusCapture={() => !on && select({ section: k })} onClick={() => !on && select({ section: k })}
                className={cn("grid gap-3 rounded-lg border px-4 py-3.5 transition-colors", on ? "border-highlight ring-1 ring-highlight" : "hover:border-input", markedUnder(path) && "border-dashed", markedUnder(path) && !on && "border-faint")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Segmented<RowKind> label={t.editor.kind} value={kind}
                    options={(["open", "door", "drawers"] as const).map((v) => ({ value: v, label: t.editor.kinds[v] }))}
                    onChange={(v) => { touch(path, f.door, f.drawers, f.shelves); onChange(setRowKind(design, ci, col, k, v), null); }} />
                  {tag(path, sectionName)}
                  <span className="flex-1" />
                  <span className="-mr-1.5 flex">
                    <IconButton label={t.editor.moveUp} size="icon-xs" disabled={k === rows.length - 1}
                      onClick={(e) => { e.stopPropagation(); onChange(moveRow(design, ci, col, k, 1), null); select({ section: k + 1 }); }}><ArrowUp /></IconButton>
                    <IconButton label={t.editor.moveDown} size="icon-xs" disabled={k === 0}
                      onClick={(e) => { e.stopPropagation(); onChange(moveRow(design, ci, col, k, -1), null); select({ section: k - 1 }); }}><ArrowDown /></IconButton>
                    <IconButton label={t.editor.remove} size="icon-xs" disabled={rows.length <= 1}
                      onClick={(e) => { e.stopPropagation(); onChange(removeRow(design, ci, col, k), null); select({ section: null }); }}><X /></IconButton>
                  </span>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
                  <NumberField label={t.editor.clearHeight} unit={t.editor.mm} value={s.size}
                    placeholder={rs ? t.editor.auto(mm(rs.height, intl)) : t.editor.autoUnknown} error={err(f.height)}
                    guess={guess(f.height, t.editor.clearHeight)}
                    onChange={(v) => patch("height", f.height, { height: v })} />
                  {kind === "door" && (
                    <SelectField label={t.editor.door} value={s.front?.kind ?? ""} error={err(f.door)} guess={guess(f.door, t.editor.door)}
                      onChange={(v) => patch("door", f.door, { front: v === "" ? undefined : (v as FrontKind) })}
                      choices={FRONT_KINDS.map((d) => ({ value: d, label: t.editor.doors[d] }))} />
                  )}
                  {kind === "drawers" ? (
                    <NumberField label={t.editor.drawers} integer value={drawers?.count} error={err(f.drawers)} guess={guess(f.drawers, t.editor.drawers)}
                      onChange={(v) => patch("drawers", f.drawers, { drawers: v })} />
                  ) : (
                    <NumberField label={t.editor.shelves} integer value={rowShelves(s)} error={err(f.shelves)} guess={guess(f.shelves, t.editor.shelves)}
                      onChange={(v) => patch("shelves", f.shelves, { shelves: v })} />
                  )}
                </div>
                {rowHasMore(s) && <p className="text-xs text-muted-foreground">{t.editor.moreInside}</p>}
                <Messages list={secMsgs(k)} />
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}
