import type { Board, DesignInput, EngineMessage, InputIssue, ResolvedCabinet } from "@timbr/engine";
import { useEffect, useRef, type ReactNode } from "react";
import { useI18n } from "../i18n";
import {
  addCabinet, addColumn, addSection, duplicateCabinet, duplicateColumn, editorPaths, fieldPath, issueAt, moveColumn, moveSection,
  removeCabinet, removeColumn, removeSection, setSectionKind, updateCabinet, updateColumn, updateSection,
  type CabinetInput, type Selection, type SectionKind,
} from "../lib/design-edit";
import { mm } from "../lib/format";
import { issueText, messageText } from "../lib/labels";
import { Chip } from "./Chip";
import { NumberField, SelectField, Switch, TextField, type Guess } from "./Field";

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
}

const quiet = "rounded text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline disabled:text-ink-faint disabled:no-underline";
const small = "shrink-0 rounded-md border border-line bg-sheet px-2 py-0.5 text-xs font-medium text-ink hover:border-ink-faint disabled:text-ink-faint disabled:hover:border-line";
const icon = "grid size-6 shrink-0 place-items-center rounded text-ink-muted hover:bg-line-row hover:text-ink disabled:text-ink-faint disabled:hover:bg-transparent";
const heading = "text-xs font-semibold text-ink-muted";

function Messages({ list }: { list: EngineMessage[] }) {
  const { t } = useI18n();
  if (list.length === 0) return null;
  return (
    <ul className="grid gap-0.5 text-xs">
      {list.map((m, i) => (
        <li key={i} className={m.level === "blocking" ? "font-medium text-block-ink" : m.level === "warning" ? "text-warn-ink" : "text-ink-muted"}>
          {messageText(t, m)}
        </li>
      ))}
    </ul>
  );
}

/** The guess mark's tag: "guess" and a Confirm control (DESIGN.md: guess mark). */
function GuessTag({ what, onConfirm }: { what: string; onConfirm: () => void }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-dashed border-ink-faint pl-1 text-2xs leading-4 text-ink-muted">
      {t.editor.guess}
      <button type="button" className="grid size-4 place-items-center rounded-r font-semibold text-ink hover:bg-line-row" aria-label={t.editor.confirmGuess(what)} title={t.editor.confirm}
        onClick={(e) => { e.stopPropagation(); onConfirm(); }}><span aria-hidden="true">✓</span></button>
    </span>
  );
}

/** Edits every field of the design schema: cabinets, their columns and the sections of the selected column. */
export function DesignEditor({ design, resolved, messages, issues, boards, defaults, selection, onSelect, onChange, undo, status, lead, intro, guesses }: Props) {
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
  const si = selection.section === null ? null : Math.min(selection.section, column.sections.length - 1);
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
  const colMsgs = messages.filter((m) => m.path === `${cab.id}/col${col}`);
  const secMsgs = (k: number) => messages.filter((m) => m.path === `${cab.id}/col${col}/sec${k}`);

  const boardField = (key: "carcassBoardId" | "frontBoardId", label: string) => {
    const value = cab[key];
    const effective = board(value ?? defaults[key]);
    const def = board(defaults[key]);
    return (
      <SelectField label={label} value={value ?? ""} error={err(`${fieldPath(ci)}.${key}`)} guess={guess(`${fieldPath(ci)}.${key}`, label)}
        before={<Chip color={effective?.color} size="legend" />}
        onChange={(v) => cabinetPatch(key, { [key]: v === "" ? undefined : v })}>
        <option value="">{t.editor.workshopDefault(def ? boardLabel(def) : defaults[key])}</option>
        {boards.map((b) => <option key={b.id} value={b.id}>{boardLabel(b)} · {b.name}</option>)}
        {value !== undefined && !board(value) && <option value={value}>{t.editor.unknownBoard(value)}</option>}
      </SelectField>
    );
  };

  const statusText = status === "saved" ? t.editor.status.saved
    : status === "pending" ? t.editor.status.pending
    : status === "saving" ? t.editor.status.saving
    : status === "invalid" ? t.editor.status.invalid
    : status === "draft" ? t.editor.status.draft
    : t.editor.status.error(status.error);

  // Sections are stored bottom to top; the list shows them top to bottom, as drawn.
  const order = column.sections.map((_, k) => k).reverse();

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-line-soft px-3.5 py-2">
        {lead}
        <button type="button" className={small} onClick={undo.onUndo} disabled={!undo.canUndo}>{t.editor.undo}</button>
        <button type="button" className={small} onClick={undo.onRedo} disabled={!undo.canRedo}>{t.editor.redo}</button>
        <span className={`min-w-32 flex-1 truncate text-right text-xs ${typeof status === "object" || status === "invalid" ? "font-medium text-ink" : "text-ink-muted"}`} role="status" title={statusText}>
          {statusText}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {intro}
        {general.length > 0 && (
          <div className="border-b border-line-soft px-3.5 py-2.5" role="alert">
            <p className={heading}>{t.editor.toFix}</p>
            <ul className="mt-1 grid gap-0.5 text-xs font-medium text-ink">
              {general.map((i, k) => <li key={k}>{issueText(t, i)}</li>)}
            </ul>
          </div>
        )}

        {/* Cabinet ------------------------------------------------------------------------------ */}
        <section aria-labelledby="ed-cabinet-h" className="grid gap-2.5 border-b border-line-soft px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 id="ed-cabinet-h" className={heading}>{t.editor.cabinet}</h2>
            {tag(fieldPath(ci), t.editor.cabinet)}
            {design.cabinets.length > 1 && (
              <select aria-label={t.editor.cabinet} className="min-w-0 rounded-md border border-line bg-sheet py-0.5 pr-6 pl-2 text-xs font-medium text-ink hover:border-ink-faint"
                value={ci} onChange={(e) => select({ cabinet: Number(e.target.value), column: 0, section: null })}>
                {design.cabinets.map((c, k) => <option key={k} value={k}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</option>)}
              </select>
            )}
            <span className="flex-1" />
            <span className="flex gap-3">
              <button type="button" className={quiet} onClick={() => {
                const r = addCabinet(design, ci);
                onChange(r.design, null);
                select({ cabinet: r.index, column: 0, section: null });
              }}>{t.editor.addCabinet}</button>
              <button type="button" className={quiet} onClick={() => {
                const r = duplicateCabinet(design, ci, cab.name ? t.editor.copyName(cab.name) : undefined);
                onChange(r.design, null);
                select({ cabinet: r.index });
              }}>{t.editor.duplicate}</button>
              <button type="button" className={quiet} disabled={design.cabinets.length <= 1} onClick={() => {
                onChange(removeCabinet(design, ci), null);
                select({ cabinet: Math.max(0, ci - 1), column: 0, section: null });
              }}>{t.editor.remove}</button>
            </span>
          </div>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
            <TextField label={t.editor.name} value={cab.name ?? ""} error={err(`${fieldPath(ci)}.name`)} guess={guess(`${fieldPath(ci)}.name`, t.editor.name)}
              onChange={(v) => cabinetPatch("name", { name: v === "" ? undefined : v })} />
            <TextField label={t.editor.reference} title={t.editor.referenceHint} value={cab.id} error={err(`${fieldPath(ci)}.id`)} guess={guess(`${fieldPath(ci)}.id`, t.editor.reference)}
              onChange={(v) => cabinetPatch("id", { id: v })} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["width", "height", "depth"] as const).map((k) => (
              <NumberField key={k} label={t.editor[k]} unit={t.editor.mm} value={cab[k] as number | undefined} error={err(`${fieldPath(ci)}.${k}`)}
                guess={guess(`${fieldPath(ci)}.${k}`, t.editor[k])}
                onChange={(v) => cabinetPatch(k, { [k]: v } as Partial<CabinetInput>)} />
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-2">
            {boardField("carcassBoardId", t.editor.carcassBoard)}
            {boardField("frontBoardId", t.editor.frontBoard)}
          </div>
          <Messages list={cabMsgs} />
        </section>

        {/* Columns ------------------------------------------------------------------------------ */}
        <section aria-labelledby="ed-columns-h" className="grid gap-2.5 border-b border-line-soft px-3.5 py-3">
          <div className="flex items-center gap-3">
            <h2 id="ed-columns-h" className={heading} title={t.editor.columnsHint}>{t.editor.columns}</h2>
            {tag(`${fieldPath(ci)}.columns`, t.editor.columns)}
            <span className="flex-1" />
            <button type="button" className={quiet} onClick={() => {
              const r = addColumn(design, ci, col);
              onChange(r.design, null);
              select({ column: r.index, section: null });
            }}>{t.editor.addColumn}</button>
          </div>
          <div className="flex gap-1" role="group" aria-label={t.editor.columns}>
            {cab.columns.map((c, k) => {
              const w = rCab?.columns[k]?.width;
              return (
                <button key={k} type="button" aria-pressed={k === col} onClick={() => select({ column: k, section: null })}
                  aria-label={t.editor.column(k + 1)}
                  style={{ flexGrow: w && w > 0 ? w : 1, flexBasis: 0 }}
                  className={`flex min-w-10 flex-col items-center rounded-md border px-1 py-1 text-xs ${k === col ? "border-accent bg-sheet ring-1 ring-accent" : "border-line-soft hover:border-line"} ${markedUnder(fieldPath(ci, k)) ? "border-dashed" : ""} ${markedUnder(fieldPath(ci, k)) && k !== col ? "border-ink-faint" : ""}`}>
                  <span className="font-semibold">{k + 1}</span>
                  <span className={`truncate text-2xs ${c.width === undefined ? "text-ink-faint" : "text-ink-muted"}`}>{w !== undefined ? mm(w, intl) : "—"}</span>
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
            <span className="flex flex-wrap items-center gap-3 pb-1.5">
              {tag(fieldPath(ci, col), t.editor.column(col + 1))}
              <button type="button" className={quiet} disabled={col === 0} onClick={() => {
                onChange(moveColumn(design, ci, col, -1), null);
                select({ column: col - 1 });
              }}>{t.editor.moveLeft}</button>
              <button type="button" className={quiet} disabled={col === cab.columns.length - 1} onClick={() => {
                onChange(moveColumn(design, ci, col, 1), null);
                select({ column: col + 1 });
              }}>{t.editor.moveRight}</button>
              <button type="button" className={quiet} onClick={() => {
                const r = duplicateColumn(design, ci, col);
                onChange(r.design, null);
                select({ column: r.index });
              }}>{t.editor.duplicate}</button>
              <button type="button" className={quiet} disabled={cab.columns.length <= 1} onClick={() => {
                onChange(removeColumn(design, ci, col), null);
                select({ column: Math.max(0, col - 1), section: null });
              }}>{t.editor.remove}</button>
            </span>
          </div>
          <Messages list={colMsgs} />
        </section>

        {/* Sections ----------------------------------------------------------------------------- */}
        <section aria-labelledby="ed-sections-h" className="grid gap-2 px-3.5 py-3">
          <div className="flex items-center gap-3">
            <h2 id="ed-sections-h" className={heading}>{t.editor.sections(col + 1)}</h2>
            {tag(`${fieldPath(ci, col)}.sections`, t.editor.sections(col + 1))}
            <span className="flex-1" />
            <button type="button" className={quiet} onClick={() => {
              const r = addSection(design, ci, col, si ?? column.sections.length - 1);
              onChange(r.design, null);
              select({ section: r.index });
            }}>{t.editor.addSection}</button>
          </div>
          {order.map((k) => {
            const s = column.sections[k]!;
            const rs = rCol?.sections[k];
            const path = fieldPath(ci, col, k);
            const on = k === si;
            const key = (f: string) => `${ci}.${col}.${k}.${f}`;
            const patch = (f: string, p: Parameters<typeof updateSection>[4]) => {
              touch(`${path}.${f}`);
              onChange(updateSection(design, ci, col, k, p), key(f));
            };
            const sectionName = t.editor.section(k + 1, column.sections.length);
            return (
              <div key={k} ref={on ? selectedCard : undefined} role="group" aria-label={t.editor.section(k + 1, column.sections.length)}
                onFocusCapture={() => !on && select({ section: k })} onClick={() => !on && select({ section: k })}
                className={`grid gap-2 rounded-md border px-2.5 py-2 ${on ? "border-accent ring-1 ring-accent" : "border-line-soft hover:border-line"} ${markedUnder(path) ? "border-dashed" : ""} ${markedUnder(path) && !on ? "border-ink-faint" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Switch<SectionKind> label={t.editor.kind} value={s.kind}
                    options={(["open", "door", "drawers"] as const).map((v) => ({ value: v, label: t.editor.kinds[v] }))}
                    onChange={(v) => { touch(path, `${path}.kind`); onChange(setSectionKind(design, ci, col, k, v), null); }} />
                  {tag(path, sectionName)}
                  {tag(`${path}.kind`, t.editor.kind)}
                  <span className="flex-1" />
                  <span className="flex">
                    <button type="button" className={icon} aria-label={t.editor.moveUp} title={t.editor.moveUp} disabled={k === column.sections.length - 1}
                      onClick={(e) => { e.stopPropagation(); onChange(moveSection(design, ci, col, k, 1), null); select({ section: k + 1 }); }}>↑</button>
                    <button type="button" className={icon} aria-label={t.editor.moveDown} title={t.editor.moveDown} disabled={k === 0}
                      onClick={(e) => { e.stopPropagation(); onChange(moveSection(design, ci, col, k, -1), null); select({ section: k - 1 }); }}>↓</button>
                    <button type="button" className={icon} aria-label={t.editor.remove} title={t.editor.remove} disabled={column.sections.length <= 1}
                      onClick={(e) => { e.stopPropagation(); onChange(removeSection(design, ci, col, k), null); select({ section: null }); }}>×</button>
                  </span>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
                  <NumberField label={t.editor.clearHeight} unit={t.editor.mm} value={s.height}
                    placeholder={rs ? t.editor.auto(mm(rs.height, intl)) : t.editor.autoUnknown} error={err(`${path}.height`)}
                    guess={guess(`${path}.height`, t.editor.clearHeight)}
                    onChange={(v) => patch("height", { height: v })} />
                  {s.kind === "door" && (
                    <SelectField label={t.editor.door} value={s.door ?? ""} error={err(`${path}.door`)} guess={guess(`${path}.door`, t.editor.door)}
                      onChange={(v) => patch("door", { door: v === "" ? undefined : (v as "left" | "right" | "double") })}>
                      {s.door === undefined && <option value="" />}
                      {(["left", "right", "double"] as const).map((d) => <option key={d} value={d}>{t.editor.doors[d]}</option>)}
                    </SelectField>
                  )}
                  {s.kind === "drawers" ? (
                    <NumberField label={t.editor.drawers} integer value={s.drawers} error={err(`${path}.drawers`)} guess={guess(`${path}.drawers`, t.editor.drawers)}
                      onChange={(v) => patch("drawers", { drawers: v })} />
                  ) : (
                    <NumberField label={t.editor.shelves} integer value={s.shelves} error={err(`${path}.shelves`)} guess={guess(`${path}.shelves`, t.editor.shelves)}
                      onChange={(v) => patch("shelves", { shelves: v })} />
                  )}
                </div>
                {err(`${path}.kind`) && <p className="text-xs font-medium text-ink">{err(`${path}.kind`)}</p>}
                <Messages list={secMsgs(k)} />
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}
