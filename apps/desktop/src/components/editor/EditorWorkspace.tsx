import type { Build, CabinetSide, CompanyProfile, Design, HandleRef, MaterialRef, PieceDepth, PieceRef, Redistribution } from "@timbr/engine";
import { sceneFittings } from "../../lib/editor/scene-fittings";
import { addElementAt, equaliseColumns, isCabinetBoard, lookup, columnSizeRange, removeBoard, plinthCabinet, removePlinth, removeTrim, setCabinetWidth, setColumnSize, setFront, split, trimIdOfSource, unitSource, wallUnitsFollow, cabinetOverlaps, dragAxes, dragCabinet, freePlace, isRaised, keepApart, overlapFixes, placeCabinet, setUnitPieceDepth, unitPieceDepth, cabinetDepth, slideCabinet, type NewElement } from "@timbr/engine";
import { TriangleAlert } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ResizableHandle, ResizablePanel } from "@/components/ui/resizable";
import { usePanelRef } from "react-resizable-panels";
import { usePanelKeys, WorkPanels } from "../shell/WorkPanels";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { deleteSelection, settle } from "../../lib/editor/actions";
import { putFascia, putFiller, putWorktop, type Put } from "../../lib/editor/unit-pieces";
import { pushRecent, sameHandle } from "../../lib/editor/finish";
import { cabinetSelection, childSelection, parentSelection, selectionMatcher, selectionMemory, selectionOfPath, siblingSelection, type Selection } from "../../lib/editor/selection";
import { duplicateCabinet } from "../../lib/design-edit";
import { evaluate } from "../../lib/evaluate";
import { mm } from "../../lib/format";
import { tellApart } from "../../lib/editor/apart";
import type { CaseMove } from "../three/CaseMover";
import type { DepthMove } from "../three/DepthGrip";
import { cabinetGrip, pieceGrip, snapCabinet, snapDepth } from "../../lib/editor/depth-grip";
import { KEYMAP, leftBy, useShortcuts } from "../../lib/shortcuts";
import { GRAIN_FRONTS, grainTarget, pieceKey, turnFronts, turnLine, type GrainTarget } from "../../lib/editor/grain";
import { focusField, selectionColumn } from "../../lib/editor/column-size";
import { openCabinetPanel, slopeTop } from "../../lib/editor/slope";
import { ErrorBoundary } from "../ErrorBoundary";
import { InfoTip } from "../InfoTip";
import { Segmented } from "../Field";
import { KeyTab } from "../shell/Keys";
import { CABINET_PANELS, EditorContext, type CabinetPanel, type EditorApi, type EditorTab } from "./context";
import { SHOW_PART_3D_EVENT } from "./show-part";
import { useDesignMenu } from "./useDesignMenu";
import { PieceBar } from "./PieceBar";
import { UnitPanelDialog, unitPieceOf } from "./UnitPanel";
import { PieceTextureDialog } from "../textures/PieceTextureDialog";
import { PieceEdgesDialog } from "../edging/PieceEdgesDialog";
import { pieceTexture, resetPieceTexture, takesTexture } from "../../lib/editor/piece-texture";
import { ElevationEditor } from "./ElevationEditor";
import { WholeAddButtons } from "./AddCabinetButtons";
import { SIDES } from "../../lib/editor/add-cabinet";
import { PickerDialog } from "../shell/PickerDialog";
import { CabinetSelect } from "../CabinetSelect";
import { FurnitureElevation } from "../FurnitureElevation";
import { SectionView } from "../SectionView";
import { FLAT_VIEWS, nextView, ViewSwitch } from "../ViewSwitch";
import { depthEdges, depthRects, dragDepthEdge } from "../../lib/editor/depth-edges";
import { sideSection, topPlan } from "../../lib/section-geometry";
import type { FlatView } from "../../lib/session";
import type { WholeResize } from "../GripLayer";
import { carriedBy, dragGrip, gripsOf, wholeRects, type Grip } from "../../lib/editor/whole-grips";
import { isMac } from "../../lib/window-settings";
import { nudgeHole } from "../../lib/editor/cutouts";
import { OptionCards } from "./OptionCards";
import { SidePanel } from "./SidePanel";
import { CHECKS_UI } from "../../lib/features";
import { WarningsPanel } from "./WarningsPanel";
import { isTarget, type ChangeTarget } from "../../lib/history-labels";
import type { Made } from "../../lib/history-store";
import { TexturesToggle } from "../TexturesToggle";
import { useFlatFills } from "../useFlat";
import { useFinishOf } from "../../lib/textures/service";
import { publishGenericPanels } from "../../lib/generic-panels";
import { platform } from "../../lib/platform";
import { useProfile } from "../../lib/profile-context";
import { toast } from "sonner";

const Preview3D = lazy(() => import("../Preview3D"));

/** Below this width of the workspace (side 260 + elevation 380 + 3D 300 + handles) the 2D and 3D views share one pane with a switch instead of standing side by side. */
const COMPACT_PX = 980;

/**
 * The editing mode of the project screen (docs/scope/editor-ux.md): the cabinet menu or the selection's inspector on the
 * left, the front elevation as the editing surface in the middle (Interior, Fronts and Back tabs), the live 3D preview
 * (or the parts list) on the right with the checks, all sharing one selection. Panes are resizable; when the workspace is under ~980 px the
 * 2D and 3D views take turns in the middle pane.
 */
export function EditorWorkspace({ design, profile, build, current, onChange: record, pointed = null, parts, guesses, flatTextures = false, onFlatTextures = () => undefined, flatView = "front", onFlatView = () => undefined }: {
  design: Design;
  profile: CompanyProfile;
  build: Build;
  /** False while the design is invalid and `build` is the last valid one. */
  current: boolean;
  /** Records a change; what was recorded, for a message that offers to undo it. */
  onChange: (next: Design) => Made | null;
  /** What the line of the history pointed at is about: lit in the views. */
  pointed?: ChangeTarget | null;
  /** The parts list, shown in the right pane instead of the 3D view on demand. */
  parts: ReactNode;
  /** Values a drawing conversion was unsure of, still to check (DESIGN.md: Values to check in Design). */
  guesses?: EditorApi["guesses"];
  /** Textures and grain on the 2D drawing. */
  flatTextures?: boolean;
  onFlatTextures?: (on: boolean) => void;
  /** From where the 2D drawing shows the furniture. */
  flatView?: FlatView;
  onFlatView?: (v: FlatView) => void;
}) {
  const { t, intl } = useI18n();
  // Every edit goes through here: the wall units stay over the floor cabinets they belong to.
  // None of them ends up inside another cabinet: it goes to the closest free place, or to the right end when there is none, and a message says so.
  const nameIn = useCallback((d: Design, id: string) => {
    const k = d.cabinets.findIndex((c) => c.id === id);
    return d.cabinets[k]?.name || `${t.ed.menu.cabinet} ${k + 1}`;
  }, [t]);
  const onChange = useCallback((next: Design) => {
    const r = keepApart(design, wallUnitsFollow(design, next), profile);
    const made = record(r.design);
    if (made) tellApart(r, t, made);
  }, [design, record, profile, t]);
  const [selection, setSelection] = useState<Selection>(() => ({ kind: "cabinet", ref: { cabinetId: design.cabinets[0]!.id } }));
  const [tab, setTabState] = useState<EditorTab>("interior");
  // The editor opens on the Interior tab, so with the fronts open in 3D.
  const [open, setOpen] = useState(true);
  const [ruler, setRuler] = useState(false);
  const [draft, setDraft] = useState<Design | null>(null);
  const [recentBoards, setRecentBoards] = useState<string[]>([]);
  const [recentHandles, setRecentHandles] = useState<HandleRef[]>([]);
  const [askWidth, setAskWidth] = useState<{ cabinetId: string; width: number } | null>(null);
  // How the columns follow a new width: the last way chosen in the width dialog, which a drag uses without asking.
  const [widthRule, setWidthRule] = useState<Redistribution>("proportional");
  const [right, setRight] = useState<"3d" | "parts">("3d");
  const [single, setSingle] = useState<"2d" | "3d">("2d");
  const [hovered, setHovered] = useState<string | null>(null);
  // A piece of the unit (fascia, worktop, filler, plinth front) selected in place of the cabinet selection; any new selection drops it.
  const [trimState, setTrim] = useState<string | null>(null);
  const [overPiece, setOverPiece] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  // ⌘\ folds the side panel, ⌥⌘\ the 3D and parts pane.
  const sideRef = usePanelRef();
  const previewRef = usePanelRef();
  usePanelKeys(t.keys.steps.design, { ref: sideRef, size: 300 }, compact ? undefined : { ref: previewRef, size: 420 });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCompact((e?.contentRect.width ?? 2000) < COMPACT_PX));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Undo and redo bring back the selection that was active at that step (the history keeps each step's design object).
  const memory = useMemo(selectionMemory, []);
  const shownDesign = useRef(design);
  useEffect(() => {
    if (shownDesign.current !== design) {
      shownDesign.current = design;
      const before = memory.recall(design);
      if (before && before !== selection) {
        setSelection(before);
        return;
      }
    }
    memory.remember(design, selection);
  }, [design, selection, memory]);

  // A drag under way is shown from its own build, without a cutting plan (computed again once it is recorded).
  const shown = draft ?? design;
  const draftBuild = useMemo(() => (draft ? evaluate(draft, profile, false).build : null), [draft, profile]);
  const shownBuild = draftBuild ?? build;
  // After undo, a removal or a change elsewhere the selection may be gone: its nearest remaining ancestor takes over.
  const sel = useMemo(() => settle(shown, selection), [shown, selection]);
  const cabinetId = sel.ref.cabinetId;
  const trim = trimState && (shown.trims?.some((x) => x.id === trimState) || shownBuild.cabinets.some((c) => c.plinthId === trimState)) ? trimState : null;
  useEffect(() => setTrim(null), [selection]);
  // The side panel's cabinet menu or one of its panels; a selection below the cabinet goes back to the menu.
  const [panel, setPanel] = useState<CabinetPanel | "menu">("menu");
  const [addSide, setAddSide] = useState<CabinetSide | null>(null);
  const [panelKind, setPanelKind] = useState(sel.kind);
  if (panelKind !== sel.kind) {
    setPanelKind(sel.kind);
    if (sel.kind !== "cabinet" && panel !== "menu") setPanel("menu");
  }
  const cabinet = shownBuild.cabinets.find((c) => c.id === cabinetId) ?? shownBuild.cabinets[0]!;
  // The 2D view shows the whole unit by default; one cabinet alone on request (the menu, [ and ], a double click).
  const [alone, setAlone] = useState(false);
  const [picking, setPicking] = useState(false);
  const whole = !alone && shownBuild.cabinets.length > 1;
  const showCabinet = useCallback((id: string | null) => {
    if (id === null) return setAlone(false);
    setAlone(true);
    setSelection((s) => (s.ref.cabinetId === id ? s : cabinetSelection(id)));
  }, []);

  // The piece clicked in 3D (a side, one leaf of a double door), until something else is selected; without one, what the
  // selection names. The grain arrow, the bar (grain, texture) and their keys act on it.
  const [picked, setPicked] = useState<{ piece: PieceRef; selection: Selection; trim: string | null } | null>(null);
  const pickedPiece = picked && picked.selection === selection && picked.trim === trimState ? picked.piece : null;

  // A board of the cabinet itself picked in 2D: the selection it names, and the very board.
  const pickBoard = useCallback((source: string) => {
    const role = shownBuild.parts.find((p) => p.sources.includes(source))?.role;
    const s = selectionOfPath(design, source);
    if (!s) return;
    setSelection(s);
    setTrim(null);
    setPicked(role ? { piece: { source, role }, selection: s, trim: null } : null);
  }, [design, shownBuild]);

  const setTab = useCallback((next: EditorTab) => {
    setTabState(next);
    // Interior work wants the fronts out of the way; front work wants them closed.
    if (next === "interior") setOpen(true);
    else setOpen(false);
  }, []);

  const apply = useCallback((next: Design, select?: Selection) => {
    setDraft(null);
    if (next !== design) onChange(next);
    if (select) setSelection(select);
  }, [design, onChange]);

  // A piece of the unit put on the cabinet, or the one already there: it is selected. False when there is no place for it.
  const putPiece = useCallback((put: Put) => {
    if (put.id === null) return false;
    apply(put.design);
    setTrim(put.id);
  }, [apply]);

  // Deletes a piece of the unit. A plinth front leaves a question first: what its cabinets stand on.
  const [askPlinth, setAskPlinth] = useState<string | null>(null);
  const removePiece = useCallback((id: string) => {
    if (plinthCabinet(id) !== null) return setAskPlinth(id);
    apply(removeTrim(design, id));
    setTrim(null);
  }, [design, apply]);

  // A pointer drag under way in the elevation: Escape then cancels the drag instead of going up a level.
  const dragging = useRef(false);
  const draftRef = useRef<Design | null>(null);
  draftRef.current = draft;
  const commit = useCallback(() => {
    const d = draftRef.current;
    setDraft(null);
    if (d && d !== design) onChange(d);
  }, [design, onChange]);

  const changeWidth = useCallback((id: string, width: number) => {
    const cab = design.cabinets.find((c) => c.id === id);
    if (!cab || cab.width === width) return;
    if (cab.columns.length < 2) onChange(setCabinetWidth(design, id, width, "proportional", profile));
    else setAskWidth({ cabinetId: id, width });
  }, [design, onChange, profile]);

  const { reload: reloadProfile } = useProfile();
  const addGenericPanels = useCallback(async (ids: ReadonlySet<string>) => {
    try {
      await publishGenericPanels(platform.profiles, t.panels.types, ids);
      await reloadProfile();
      toast.success(t.panels.added(ids.size));
    } catch (e) {
      toast.error(t.panels.failed(e instanceof Error ? e.message : String(e)));
    }
  }, [reloadProfile, t]);

  // The cabinet pointed at in an open list of cabinets (or the two of a clash): the views light it.
  const [menuCabinet, setMenuCabinet] = useState<string | ReadonlySet<string> | null>(null);
  const api: EditorApi = useMemo(() => ({
    design: shown,
    profile,
    build: shownBuild,
    cabinetId,
    selection: sel,
    select: setSelection,
    trim,
    selectTrim: setTrim,
    removePiece,
    picked: pickedPiece?.source ?? null,
    pickBoard,
    apply,
    preview: setDraft,
    commit,
    tab,
    setTab,
    addSide,
    setAddSide,
    panel,
    setPanel,
    changeWidth,
    recentBoards,
    recentHandles,
    rememberBoard: (m: MaterialRef) => setRecentBoards((r) => pushRecent(r, m.boardId)),
    rememberHandle: (h: HandleRef) => setRecentHandles((r) => pushRecent(r, h, 6, sameHandle)),
    addGenericPanels,
    pointCabinet: setMenuCabinet,
    hasGlass: profile.boards.some((b) => b.kind === "glass"),
    dragging,
    guesses,
  }), [shown, profile, shownBuild, cabinetId, sel, trim, removePiece, pickedPiece, pickBoard, apply, commit, tab, setTab, addSide, panel, changeWidth, recentBoards, recentHandles, addGenericPanels, guesses]);

  // The selected hole moved by its keys; the keys do nothing on anything else.
  const moveHole = (dx: number, dz: number) => () => {
    if (sel.kind !== "element" || dragging.current) return false;
    const r = nudgeHole(design, cabinet, sel.ref, dx, dz, profile);
    if (!r.ref) return false;
    apply(r.design, { kind: "element", ref: r.ref });
  };

  // The selected niche (a compartment without parts of its own) takes the quick-add keys.
  const niche = sel.kind === "compartment" && !lookup(design, sel.ref).hit?.node.split ? sel.ref : null;
  const add = (e: NewElement) => () => {
    if (!niche) return false;
    const r = addElementAt(design, niche, e, undefined, profile);
    if (r.design === design) return false;
    apply(r.design, r.ref ? { kind: r.ref.elementId ? "element" : "compartment", ref: r.ref } : undefined);
  };
  const divide = (along: "width" | "height") => () => {
    if (!niche) return false;
    const r = split(design, niche, along, 2, profile);
    if (r.design === design) return false;
    apply(r.design, { kind: "compartment", ref: niche });
  };
  // Seen from the front, the side or above; shown when 3D has the pane to itself.
  const showFlat = (v: FlatView) => {
    if (compact) setSingle("2d");
    onFlatView(v);
  };
  // The tabs filter the front view.
  const showTab = (next: EditorTab) => {
    setTab(next);
    onFlatView("front");
  };
  // Panes: 2D only, 3D only, both, and the right pane's 3D or parts.
  const panes = (mode: "2d" | "3d" | "both") => () => {
    if (compact) {
      setSingle(mode === "3d" ? "3d" : "2d");
      return;
    }
    const p = previewRef.current;
    if (mode === "2d") p?.collapse();
    else {
      if (p?.isCollapsed()) p.expand();
      if (mode === "3d") setRight("3d");
    }
  };

  // The column of the selection: its size fields, back to the cabinet's size, its top up or down.
  const column = selectionColumn(sel);
  const focusColumn = (name: "column-height" | "column-depth") => () => {
    if (!column || design.cabinets.find((c) => c.id === column.cabinetId)?.top?.slope) return false;
    if (sel.kind !== "column") setSelection({ kind: "column", ref: column });
    focusField(name);
  };
  const resizeColumn = (f: (h: number, d: number) => [number, number]) => () => {
    const cab = design.cabinets.find((c) => c.id === column?.cabinetId);
    const col = cab?.columns.find((c) => c.id === column?.columnId);
    // A sloped top and column sizes don't go together (the engine refuses it).
    if (!column || !cab || !col || cab.top?.slope) return false;
    const [h0, d0] = f(col.height ?? cab.height, col.depth ?? cab.depth);
    // Never under what the profile allows (the engine clamps to the cabinet above).
    const h = Math.max(h0, columnSizeRange(design, column, "height", profile).min);
    const d = Math.max(d0, columnSizeRange(design, column, "depth", profile).min);
    const next = setColumnSize(setColumnSize(design, column, "height", h), column, "depth", d);
    if (JSON.stringify(next) === JSON.stringify(design)) return false;
    apply(next);
  };
  const fullHeight = design.cabinets.find((c) => c.id === column?.cabinetId);

  // The grain: a change applies to a valid, recorded design only (its build names the pieces).
  const selected = useMemo(() => selectionMatcher(shown, sel), [shown, sel]);
  const isSelected = useMemo(() => (trim ? (src: string) => src === unitSource(trim) : selected), [trim, selected]);
  const named = trim !== null || (sel.kind !== "cabinet" && sel.kind !== "column" && sel.kind !== "compartment");
  const target = useMemo(() => grainTarget(shownBuild, profile, pickedPiece, named ? isSelected : null), [shownBuild, profile, pickedPiece, named, isSelected]);
  const grainOf = useMemo(() => new Set(target?.pieces.map(pieceKey)), [target]);
  const turn = (next: Design) => {
    if (!current || draft || next === design) return false;
    apply(next);
  };
  const turnTarget = () => (target ? turn(turnLine(design, build, profile, target.line, target.pieces)) : false);
  // The texture of the targeted piece alone, over its group's.
  const [texturing, setTexturing] = useState<Pick<GrainTarget, "line" | "pieces"> | null>(null);
  const textured = target && takesTexture(target.line, profile) ? pieceTexture(shown, profile, target.line, target.pieces) : null;
  const latest = useRef({ design, build, apply });
  latest.current = { design, build, apply };
  const openTexture = () => {
    if (!target || !textured || !current || draft) return false;
    setTexturing({ line: target.line, pieces: target.pieces });
  };
  const turnAllFronts = () => turn(turnFronts(design, build, profile, whole ? null : cabinetId));
  // The edges of the targeted piece alone, over the workshop's rules.
  const [edging, setEdging] = useState<readonly PieceRef[] | null>(null);
  // The panel of a piece of the unit.
  const [panelOf, setPanelOf] = useState<string | null>(null);
  const targetUnit = target ? unitPieceOf(target.pieces) : null;
  const openPanel = (id: string | null = targetUnit) => {
    if (!id || !current || draft) return false;
    setPanelOf(id);
  };
  const openEdges = (pieces: readonly PieceRef[] | undefined = target?.pieces) => {
    if (!pieces?.length || !current || draft) return false;
    setEdging(pieces);
  };

  // Escape goes up one level and Delete removes the selection (outside text fields, dialogs and drags: a drag takes
  // Escape in the tool scope, above this one). Letters work outside text fields.
  const k = KEYMAP.design;
  const ka = t.keys.a;
  // [ and ]: the whole unit, then each cabinet in turn.
  const stepCabinet = (by: number) => {
    const ids = design.cabinets.map((c) => c.id);
    const n = ids.length;
    if (n < 2) return false;
    const i = whole ? 0 : ids.indexOf(cabinetId) + 1;
    const at = (((i + by) % (n + 1)) + n + 1) % (n + 1);
    showCabinet(at === 0 ? null : ids[at - 1]!);
  };
  // What Delete acts on: the piece of the unit, the very board picked, else the selection.
  const pickedBoard = pickedPiece && isCabinetBoard(pickedPiece.source) ? pickedPiece.source : null;
  const removeSelected = () => {
    if (trim) return removePiece(trim);
    if (pickedBoard) {
      const next = removeBoard(design, pickedBoard, profile);
      if (next === design) return false;
      apply(next);
      return setPicked(null);
    }
    // With the whole unit shown, a cabinet only marks the place: its menu deletes it.
    if (sel.kind === "cabinet" && whole) return false;
    const r = deleteSelection(design, sel, profile);
    if (!r) return false;
    onChange(r.design);
    setSelection(r.select);
  };

  useShortcuts("step", [
    { id: "tab.interior", keys: k.interior, label: ka.interior, group: "view", run: () => showTab("interior") },
    { id: "tab.fronts", keys: k.fronts, label: ka.fronts, group: "view", run: () => showTab("fronts") },
    { id: "tab.back", keys: k.back, label: ka.back, group: "view", run: () => showTab("back") },
    { id: "flatView", keys: k.flatView, label: t.views2d.cycle, group: "view", run: () => showFlat(nextView(flatView)) },
    ...FLAT_VIEWS.map((v) => ({ id: `flatView.${v}`, keys: [] as readonly string[], label: t.views2d.go[v], group: "view" as const, run: () => showFlat(v) })),
    { id: "only2d", keys: k.only2d, label: ka.only2d, group: "view", run: panes("2d") },
    { id: "only3d", keys: k.only3d, label: ka.only3d, group: "view", run: panes("3d") },
    ...(compact ? [] : [
      { id: "both", keys: k.both, label: ka.both, group: "view" as const, run: panes("both") },
      { id: "preview", keys: k.preview, label: ka.preview, group: "view" as const, run: () => {
        const p = previewRef.current;
        if (p?.isCollapsed()) p.expand();
        setRight((r) => (r === "3d" ? "parts" : "3d"));
      } },
    ]),
    { id: "child", keys: k.child, label: ka.child, group: "selection", run: () => {
      const down = childSelection(design, sel);
      if (!down) return false;
      setSelection(down);
    } },
    { id: "previous", keys: k.previous, label: ka.previous, group: "selection", run: () => {
      const s = siblingSelection(design, sel, -1);
      if (!s) return false;
      setSelection(s);
    } },
    { id: "next", keys: k.next, label: ka.next, group: "selection", run: () => {
      const s = siblingSelection(design, sel, 1);
      if (!s) return false;
      setSelection(s);
    } },
    ...SIDES.map((side) => ({ id: `addCabinet.${side}`, keys: [] as readonly string[], label: t.cm.addOn[side], group: "edit" as const, inFields: false as const, run: () => {
      setTrim(null);
      if (sel.kind !== "cabinet") setSelection(cabinetSelection(cabinetId));
      // Once the buttons of the selected cabinet are there.
      requestAnimationFrame(() => setAddSide(side));
    } })),
    { id: "duplicate", keys: k.duplicate, label: ka.duplicate, group: "edit", inFields: false, run: () => {
      const i = design.cabinets.findIndex((c) => c.id === cabinetId);
      const name = design.cabinets[i]?.name;
      const r = duplicateCabinet(design, i, name ? t.editor.copyName(name) : undefined);
      apply(r.design as Design, cabinetSelection(r.design.cabinets[r.index]!.id));
    } },
    { id: "equalise", keys: k.equalise, label: ka.equalise, group: "edit", run: () => {
      const next = equaliseColumns(design, cabinetId);
      if (next === design) return false;
      apply(next);
    } },
    { id: "turnGrain", keys: k.turnGrain, label: ka.turnGrain, group: "edit", run: turnTarget },
    { id: "pieceTexture", keys: k.pieceTexture, label: ka.pieceTexture, group: "edit", run: openTexture },
    { id: "turnFronts", keys: k.turnFronts, label: ka.turnFronts, group: "edit", run: turnAllFronts },
    { id: "column.height", keys: k.columnHeight, label: ka.columnHeight, group: "edit", run: focusColumn("column-height") },
    { id: "column.depth", keys: k.columnDepth, label: ka.columnDepth, group: "edit", run: focusColumn("column-depth") },
    { id: "column.fullSize", keys: k.columnFullSize, label: ka.columnFullSize, group: "edit", run: resizeColumn(() => [fullHeight?.height ?? 0, fullHeight?.depth ?? 0]) },
    { id: "column.taller", keys: k.columnTaller, label: ka.columnTaller, group: "edit", run: resizeColumn((h, d) => [h + 10, d]) },
    { id: "column.lower", keys: k.columnLower, label: ka.columnLower, group: "edit", run: resizeColumn((h, d) => [h - 10, d]) },
    { id: "hole.left", keys: k.holeLeft, label: ka.holeLeft, group: "edit", inFields: false, run: moveHole(-1, 0) },
    { id: "hole.right", keys: k.holeRight, label: ka.holeRight, group: "edit", inFields: false, run: moveHole(1, 0) },
    { id: "hole.up", keys: k.holeUp, label: ka.holeUp, group: "edit", inFields: false, run: moveHole(0, 1) },
    { id: "hole.down", keys: k.holeDown, label: ka.holeDown, group: "edit", inFields: false, run: moveHole(0, -1) },
    { id: "hole.farLeft", keys: k.holeFarLeft, label: ka.holeFarLeft, group: "edit", inFields: false, run: moveHole(-10, 0) },
    { id: "hole.farRight", keys: k.holeFarRight, label: ka.holeFarRight, group: "edit", inFields: false, run: moveHole(10, 0) },
    { id: "hole.farUp", keys: k.holeFarUp, label: ka.holeFarUp, group: "edit", inFields: false, run: moveHole(0, 10) },
    { id: "hole.farDown", keys: k.holeFarDown, label: ka.holeFarDown, group: "edit", inFields: false, run: moveHole(0, -10) },
    { id: "slope.left", keys: k.slopeLeft, label: ka.slopeLeft, group: "edit", run: () => {
      const next = slopeTop(design, cabinetId, "left", profile, true);
      if (next === design) return false;
      apply(next);
    } },
    { id: "slope.right", keys: k.slopeRight, label: ka.slopeRight, group: "edit", run: () => {
      const next = slopeTop(design, cabinetId, "right", profile, true);
      if (next === design) return false;
      apply(next);
    } },
    { id: "slope.height", keys: k.slopeHeight, label: ka.slopeHeight, group: "edit", run: () => {
      if (!design.cabinets.find((c) => c.id === cabinetId)?.top?.slope) return false;
      if (sel.kind !== "cabinet") setSelection(cabinetSelection(cabinetId));
      openCabinetPanel("top");
      focusField("slope-height");
    } },
    { id: "add.shelf", keys: k.shelf, label: ka.shelf, group: "add", run: add({ type: "shelf" }) },
    ...(api.hasGlass ? [{ id: "add.glassShelf", keys: k.glassShelf, label: ka.glassShelf, group: "add" as const, run: add({ type: "shelf", glass: true }) }] : []),
    { id: "add.drawer", keys: k.drawer, label: ka.drawer, group: "add", run: add({ type: "drawers", count: 1 }) },
    { id: "add.rail", keys: k.rail, label: ka.rail, group: "add", run: add({ type: "rail", kind: "fixed" }) },
    { id: "add.back", keys: k.backPanel, label: ka.backPanel, group: "add", run: add({ type: "back" }) },
    { id: "add.door", keys: k.door, label: ka.door, group: "add", run: () => {
      if (!niche) return false;
      const next = setFront(design, niche, { kind: "hinged_left" });
      if (next === design) return false;
      apply(next, { kind: "front", ref: { ...niche, front: true } });
    } },
    { id: "divideAcross", keys: k.divideAcross, label: ka.divideAcross, group: "add", run: divide("width") },
    { id: "divideHeight", keys: k.divideHeight, label: ka.divideHeight, group: "add", run: divide("height") },
    { id: "parent", keys: k.parent, label: t.keys.a.parent, group: "selection", run: () => {
      // Each step up can be brought back by the mouse's forward button (lib/shortcuts/back-forward.ts).
      // A side or a top picked in 3D, with its cabinet selected: let go of it first.
      if (pickedPiece && !named) {
        const was = picked;
        leftBy(() => setPicked(was));
        return setPicked(null);
      }
      // A piece of the unit selected: back to the cabinet selection.
      if (trim) {
        leftBy(() => setTrim(trim));
        return setTrim(null);
      }
      // An open panel of the cabinet menu closes first.
      if (sel.kind === "cabinet" && panel !== "menu") {
        const was = panel;
        leftBy(() => setPanel(was));
        return setPanel("menu");
      }
      const up = parentSelection(design, sel);
      if (up) {
        const was = selection;
        leftBy(() => setSelection(was));
        return setSelection(up);
      }
      // The cabinet itself selected, shown alone: back to the whole unit.
      if (whole || design.cabinets.length < 2) return false;
      leftBy(() => setAlone(true));
      setAlone(false);
    } },
    { id: "remove", keys: k.remove, label: t.keys.a.remove, group: "selection", run: removeSelected },
    ...CABINET_PANELS.map((p) => ({ id: `panel.${p}`, keys: k[`${p}Panel`], label: t.ed.menu[p], group: "view" as const, run: () => {
      if (sel.kind !== "cabinet") setSelection(cabinetSelection(cabinetId));
      setPanel(p);
    } })),
    { id: "trim.fascia", keys: k.addFascia, label: ka.addFascia, group: "add", run: () => putPiece(putFascia(design, cabinetId, shownBuild)) },
    { id: "trim.filler", keys: k.addFiller, label: ka.addFiller, group: "add", run: () => putPiece(putFiller(design, cabinetId)) },
    { id: "trim.worktop", keys: k.addWorktop, label: ka.addWorktop, group: "add", run: () => putPiece(putWorktop(design, cabinetId, profile, shownBuild)) },
    ...(design.cabinets.length > 1 ? [{ id: "cabinet.pick", keys: k.pickCabinet, label: t.palette.pickCabinet, group: "view" as const, run: () => setPicking(true) }] : []),
    { id: "cabinet.previous", keys: k.previousCabinet, label: t.project.previousCabinet, group: "view", run: () => stepCabinet(-1) },
    { id: "cabinet.next", keys: k.nextCabinet, label: t.project.nextCabinet, group: "view", run: () => stepCabinet(1) },
  ], t.keys.steps.design);

  // The whole-unit view: the cabinet under the pointer lights up in 3D; a click opens it for editing, with the piece
  // clicked (a door, a shelf) selected.
  const [overCabinet, setOverCabinet] = useState<string | null>(null);
  // The line of the history pointed at: its cabinet, or its piece.
  const pointedCabinet = pointed?.kind === "piece" && !pointed.source ? pointed.cabinet ?? null : null;
  const litPiece = useMemo(() => (pointed ? (src: string) => isTarget(pointed, src) || isSelected(src) : isSelected), [pointed, isSelected]);
  const openSource = useCallback((src: string) => {
    // A piece of the unit is selected where it is: it opens no cabinet.
    const piece = trimIdOfSource(src);
    if (piece) return setTrim(piece);
    const s = selectionOfPath(design, src);
    const id = s?.ref.cabinetId ?? src.split("/")[0]!;
    if (!design.cabinets.some((c) => c.id === id)) return;
    setAlone(true);
    setOverCabinet(null);
    if (isCabinetBoard(src)) return pickBoard(src);
    setSelection(s ?? cabinetSelection(id));
  }, [design, pickBoard]);
  // A click in 3D: the selection it names, and the very piece for its grain. On an open front, which the click shuts,
  // the selection stays.
  const selectSource = useCallback((src: string) => {
    const piece = trimIdOfSource(src);
    const s = piece ? null : selectionOfPath(design, src);
    if (piece) setTrim(piece);
    else if (s) setSelection(s);
    setPicked((p) => p && { ...p, selection: s ?? selection, trim: piece ?? (s ? null : trimState) });
  }, [design, selection, trimState]);
  // "Show in 3D", from the parts list.
  const show3d = useRef<(src: string) => void>(() => undefined);
  show3d.current = (src) => {
    selectSource(src);
    panes("3d")();
  };
  useEffect(() => {
    const on = (e: Event) => show3d.current((e as CustomEvent<string>).detail);
    window.addEventListener(SHOW_PART_3D_EVENT, on);
    return () => window.removeEventListener(SHOW_PART_3D_EVENT, on);
  }, []);
  const pickPiece = useCallback((piece: PieceRef) => setPicked({ piece, selection, trim: trimState }), [selection, trimState]);

  const finishOf = useFinishOf(shown, profile);
  const fillOf = useFlatFills(flatTextures, shownBuild.layout, profile.boards, finishOf, flatView);
  // The hardware in the 3D view: hinges, runners, shelf pins, feet, hangers and lift systems.
  const fittings = useMemo(() => sceneFittings(shownBuild, profile), [shownBuild, profile]);
  // Cabinets in the same place (a project from before edits kept them apart): outlined in 2D and 3D, with a way out.
  const overlaps = useMemo(() => cabinetOverlaps(shown, profile), [shown, profile]);
  const clashing = useMemo(() => new Set(overlaps.flat()), [overlaps]);
  const fixes = useMemo(() => (overlaps.length && !draft ? overlapFixes(shown, profile, t.ed.overlaps.baseName) : []), [overlaps, draft, shown, profile, t]);
  const showPart = (id: string) => {
    const p = previewRef.current;
    if (p?.isCollapsed()) p.expand();
    setRight("parts");
    // The row lights like a pointed one once the list is there.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = root.current?.querySelector<HTMLElement>(`[data-part="${id}"]`);
      row?.scrollIntoView({ block: "center" });
      row?.focus({ preventScroll: true });
    }));
  };
  const menu = useDesignMenu({
    design, profile, build: shownBuild, selection: sel, trim, picked: pickedPiece, whole, hasGlass: api.hasGlass, apply,
    select: (s, piece) => {
      setSelection(s);
      setTrim(null);
      setPicked(piece && { piece, selection: s, trim: null });
    },
    selectTrim: (id, piece) => {
      setTrim(id);
      setPicked(piece ? { piece, selection, trim: id } : null);
    },
    removeTrim: removePiece, showCabinet, showPart: compact ? null : showPart,
    groupTexture: (pieces) => turn(resetPieceTexture(design, pieces)),
    openEdges: (pieces) => openEdges(pieces),
    openPanel: (id) => openPanel(id),
  });
  // A cabinet dragged in 3D with the move key: a draft from the design as it was, snapped and stopped against the others;
  // letting go records it, without the wall units over it following (only what the user moves moves).
  const move3d = useMemo((): CaseMove => ({
    can: (id) => design.cabinets.some((c) => c.id === id),
    axes: (id) => { const c = design.cabinets.find((x) => x.id === id); return c ? dragAxes(c) : []; },
    to: (id, by, tolerance, free) => {
      const r = dragCabinet(design, profile, id, by, { tolerance, free });
      setDraft(r.design);
      return r.snaps;
    },
    end: (keep) => {
      const d = draftRef.current;
      setDraft(null);
      if (!keep || !d || d === design) return;
      const r = keepApart(design, d, profile);
      const made = record(r.design);
      if (made) tellApart(r, t, made);
    },
  }), [design, profile, record, t]);

  // The selected fascia, filler or plinth front, else the selected cabinet, moved in depth by its handle in 3D: a draft until it is let go.
  const sliding = useRef(false);
  const depthMove = useMemo((): DepthMove | null => {
    const end = (keep: boolean) => {
      sliding.current = false;
      if (keep) commit();
      else setDraft(null);
    };
    if (trim) {
      const state = unitPieceDepth(shown, shownBuild.cabinets, profile, trim);
      const grip = pieceGrip(shownBuild.layout, unitSource(trim));
      if (!state || !grip) return null;
      const u = t.ed.unit;
      const kind = design.trims?.find((x) => x.id === trim)?.kind ?? "plinth";
      const edit = (depth: PieceDepth) => setUnitPieceDepth(design, build.cabinets, profile, trim, depth);
      return {
        id: unitSource(trim), name: t.ed.resize.depth(u[kind]), grip, at: state.at, min: state.fronts, max: state.max,
        text: state.choice === "set" ? `${mm(state.at, intl)} mm` : u.depth[state.choice],
        to: (at, tolerance, free) => setDraft(edit(snapDepth(at, state, tolerance, free))),
        end,
        step: (by) => {
          const next = snapDepth(state.at + by, state, 0, true);
          if (next !== state.at && !(next === "fronts" && state.at === state.fronts)) apply(edit(next));
        },
      };
    }
    // Another drag under way (the cabinet moved, a size): its handle comes back where the cabinet ends up.
    if (sel.kind !== "cabinet" || (draft && !sliding.current)) return null;
    const state = cabinetDepth(shown, cabinetId, profile);
    const grip = cabinetGrip(shownBuild.layout, cabinetId);
    if (!state || !grip) return null;
    const d = t.ed.dims;
    return {
      id: cabinetId, name: t.ed.resize.depth(nameIn(design, cabinetId)), grip, at: state.at, min: state.min, max: state.max,
      text: state.choice === "front" ? d.depthFront : state.choice === "back" ? d.depthBack : `${mm(state.at, intl)} mm`,
      // From the design as it was: the others, and what is in the way, stay where they are during the drag.
      to: (at, tolerance, free) => {
        const from = cabinetDepth(design, cabinetId, profile);
        if (!from) return;
        sliding.current = true;
        setDraft(slideCabinet(design, cabinetId, snapCabinet(at, from, tolerance, free)));
      },
      end,
      step: (by) => apply(slideCabinet(design, cabinetId, snapCabinet(state.at + by, state, 0, true))),
    };
  }, [trim, sel.kind, cabinetId, draft, shown, shownBuild, design, build, profile, t, intl, apply, commit, nameIn]);

  const preview3d = (
    <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
      <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
        <Preview3D keys="design" layout={shownBuild.layout} cabinets={shownBuild.cabinets} boards={profile.boards} finishOf={finishOf} activePart={hovered} onHoverPart={setHovered}
          fittings={fittings}
          onSelectSource={selectSource} onPickPiece={pickPiece} onMenuPiece={menu.onMenuPiece} grainOf={grainOf} isSelected={litPiece} litCabinet={menuCabinet ?? pointedCabinet ?? (whole ? overCabinet : null)} litSource={overPiece} clashing={clashing} focus={cabinetId} open={open} onOpenChange={setOpen} move={move3d} depthMove={depthMove}>
          {CHECKS_UI && <WarningsPanel design={design} build={build} onSelect={setSelection} />}
          {target && (
            <PieceBar target={target} onTurn={turnTarget} onTurnFronts={GRAIN_FRONTS.has(target.line.role) ? turnAllFronts : null}
              texture={textured} onTexture={openTexture} onGroupTexture={() => turn(resetPieceTexture(design, target.pieces))}
              onPanel={targetUnit ? () => openPanel() : null} onEdges={() => openEdges()} onDelete={removeSelected} />
          )}
        </Preview3D>
      </Suspense>
    </ErrorBoundary>
  );

  // A wall unit dragged along the wall: it stops at free places and lines up with the cabinets' sides.
  const moveCabinet = useMemo(() => ({
    can: (id: string) => design.cabinets.some((c) => c.id === id && isRaised(c)),
    to: (id: string, x: number, snap: number) => {
      const at = freePlace(design, id, profile, x, snap);
      if (at !== null) setDraft(placeCabinet(design, id, at));
    },
    end: (keep: boolean) => (keep ? commit() : setDraft(null)),
  }), [design, profile, commit]);

  // The grips of the selected cabinet or piece of the unit in the whole view: dragged, the change is a draft until the
  // pointer is let go (one undo step); by key, each step is recorded.
  const resizeSelect = useRef<string | undefined>(undefined);
  const resize = useMemo((): WholeResize | null => {
    if (tab === "back") return null;
    const target = trim ? { trim } : sel.kind === "cabinet" ? { cabinet: cabinetId } : null;
    if (!target) return null;
    const rects = wholeRects(design, build.cabinets);
    // Shown alone, the cabinet has the grips that need no other cabinet (not a run's ends nor a worktop's overhangs),
    // placed on what is drawn of it.
    const all = gripsOf(design, build.cabinets, profile, target);
    const own = rects.find((r) => r.id === cabinetId);
    const fill = build.cabinets.find((c) => c.id === cabinetId)?.fillers ?? { left: 0, right: 0 };
    const grips = whole || !own ? all : all
      .filter((g) => !g.edge.stops && g.what !== "overhangLeft" && g.what !== "overhangRight")
      .map((g) => {
        const [lo, hi] = g.edge.axis === "x" ? [own.z, own.z + own.h] : [own.x - fill.left, own.x + own.w + fill.right];
        return { ...g, span: [Math.max(lo, g.span[0]), Math.min(hi, g.span[1])] as [number, number] };
      });
    const name = (g: Grip) => {
      const k = design.cabinets.findIndex((c) => c.id === g.target);
      const what = k >= 0 ? t.editor.cabinetOption(k + 1, design.cabinets[k]!.name || g.target) : t.ed.unit[g.kind === "cabinet" ? "plinth" : g.kind];
      return t.ed.resize[g.what](what);
    };
    const edit = (g: Grip, at: number) => dragGrip(design, build.cabinets, profile, g, at, widthRule);
    return {
      grips,
      rects,
      label: (id) => {
        const k = design.cabinets.findIndex((c) => c.id === id);
        const family = rects.find((r) => r.id === id)?.family;
        return k >= 0 ? t.editor.cabinetOption(k + 1, design.cabinets[k]!.name || id)
          : family === "plinth" || family === "fascia" || family === "filler" || family === "worktop" ? t.ed.unit[family] : id;
      },
      carried: (g) => carriedBy(design, build.cabinets, profile, g, widthRule),
      name,
      note: (g) => (g.kind === "cabinet" && (g.what === "width" || g.what === "left") && (design.cabinets.find((c) => c.id === g.target)?.columns.length ?? 0) > 1
        ? t.ed.resize[widthRule === "last" ? "last" : "proportional"] : null),
      to: (g, at) => {
        const r = edit(g, at);
        resizeSelect.current = r.select;
        setDraft(wallUnitsFollow(design, r.design));
      },
      end: (keep) => {
        if (!keep) return setDraft(null);
        commit();
        if (resizeSelect.current) setTrim(resizeSelect.current);
      },
      set: (g, at) => {
        const r = edit(g, at);
        apply(r.design);
        if (r.select) setTrim(r.select);
      },
    };
  }, [whole, tab, trim, sel.kind, cabinetId, design, build, profile, widthRule, t, commit, apply]);
  // Where the cabinet shown alone stands in the whole unit's mm, which the grips are in.
  const aloneAt = useMemo(() => {
    const r = wholeRects(design, build.cabinets).find((x) => x.id === cabinetId);
    return r ? { x: r.x, z: r.z } : { x: 0, z: 0 };
  }, [design, build, cabinetId]);

  // From the side: a section through the niche or column selected. From above: the whole unit, or the cabinet shown alone.
  const { columnId, nodeId } = sel.ref;
  const geometry = useMemo(() => (flatView === "front" ? null
    : flatView === "side" ? sideSection(shownBuild, cabinetId, { place: { columnId, nodeId }, alone: !whole, fittings })
    : topPlan(shownBuild, whole ? {} : { cabinetId })), [flatView, shownBuild, cabinetId, columnId, nodeId, whole, fittings]);
  // The front and back edges of the selected cabinet: its depth, as a draft until the pointer is let go.
  const depthResize = useMemo((): WholeResize | null => {
    if (flatView === "front" || trim || sel.kind !== "cabinet") return null;
    const rects = depthRects(build.layout, flatView);
    const none: ReadonlySet<string> = new Set();
    return {
      grips: depthEdges(design, profile, cabinetId, rects, flatView),
      rects,
      carried: () => ({ carried: none, resized: none }),
      name: (g) => t.ed.resize[g.what](nameIn(design, g.target)),
      label: (id) => nameIn(design, id),
      to: (g, at) => setDraft(wallUnitsFollow(design, dragDepthEdge(design, g, at))),
      end: (keep) => (keep ? commit() : setDraft(null)),
      set: (g, at) => apply(dragDepthEdge(design, g, at)),
    };
  }, [flatView, trim, sel.kind, cabinetId, design, build, profile, t, nameIn, commit, apply]);
  const numbered = useCallback((id: string) => {
    const i = shownBuild.cabinets.findIndex((c) => c.id === id);
    return t.editor.cabinetOption(i + 1, shownBuild.cabinets[i]?.name || id);
  }, [shownBuild, t]);
  // A click in these views selects without leaving them.
  const pickHere = useCallback((src: string) => {
    const piece = trimIdOfSource(src);
    if (piece) return setTrim(piece);
    if (isCabinetBoard(src)) return pickBoard(src);
    const s = selectionOfPath(design, src) ?? (design.cabinets.some((c) => c.id === src) ? cabinetSelection(src) : null);
    if (!s) return;
    setTrim(null);
    setSelection(s);
  }, [design, pickBoard]);
  const [hint, hintTip] = flatView === "side" ? [t.views2d.section(numbered(cabinetId)), t.views2d.sideHint(numbered(cabinetId))]
    : flatView === "top" ? [t.views2d.plan, t.views2d.topHint]
    : whole ? [t.ed.wholeHint, t.ed.wholeHintTip(isMac() ? "⌥" : "Alt", isMac() ? "⌘" : "Ctrl")] : [t.ed.hint, t.ed.hintTip];

  const elevation = (
    <section {...menu.area2d} aria-label={t.ed.panes.view2d} className="@container/view2d canvas-grid relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-3">
        <ViewSwitch value={flatView} onChange={onFlatView} keys={k.flatView} className="floating hidden @[660px]/view2d:flex" />
        <ViewSwitch narrow value={flatView} onChange={onFlatView} keys={k.flatView} className="floating h-9 @[660px]/view2d:hidden" />
        {!geometry && <Tabs value={tab} onValueChange={(v) => setTab(v as EditorTab)} className="min-w-0">
          <TabsList aria-label={t.ed.tabs.label} className="floating h-9">
            <KeyTab value="interior" label={t.ed.tabs.interior} keys={k.interior} />
            <KeyTab value="fronts" label={t.ed.tabs.fronts} keys={k.fronts} />
            <KeyTab value="back" label={t.ed.tabs.back} keys={k.back} />
          </TabsList>
        </Tabs>}
        {shownBuild.cabinets.length > 1 && (
          <CabinetSelect cabinets={shownBuild.cabinets} value={whole ? null : cabinetId} onChange={showCabinet} onPoint={setMenuCabinet} keys={k.nextCabinet} className="floating h-9" />
        )}
        <div className="flex-1" />
        {compact && (
          <Segmented label={t.ed.panes.label} value={single} onChange={setSingle} className="floating"
            options={[{ value: "2d", label: t.ed.panes.view2d, keys: k.only2d }, { value: "3d", label: t.ed.panes.view3d, keys: k.only3d }]} />
        )}
        <TexturesToggle on={flatTextures} onChange={onFlatTextures} className="floating h-9 px-2.5 text-muted-foreground" labelClass="hidden @[560px]/view2d:inline" />
        {!whole && !geometry && <Toggle pressed={ruler} onPressedChange={setRuler} size="sm" className="floating h-9 px-2.5 text-muted-foreground data-[state=on]:text-foreground">
          {t.ed.view.ruler}
        </Toggle>}
      </div>
      {overlaps.length > 0 && !draft && (
        <div role="group" aria-label={t.ed.overlaps.label} className="mx-3 mt-2 grid shrink-0 gap-1.5 rounded-md border border-warn-border bg-warn-soft px-3 py-2 text-xs text-warn-foreground">
          <ul className="grid gap-1" role="status">
            {overlaps.map(([a, b]) => (
              <li key={`${a}|${b}`} className="flex items-center gap-1.5" onPointerEnter={() => setMenuCabinet(new Set([a, b]))} onPointerLeave={() => setMenuCabinet(null)}>
                <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />{t.ed.overlaps.inside(nameIn(shown, a), nameIn(shown, b))}
              </li>
            ))}
          </ul>
          {fixes[0]?.kind !== "move" && <p>{fixes.length ? t.ed.overlaps.pick : t.ed.overlaps.none}</p>}
          {fixes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {fixes.map((fix) => {
                const o = t.ed.overlaps;
                // Pointed at or reached by key: every cabinet it changes or moves, in 2D and 3D.
                const about = new Set(fix.kind === "lower" ? [fix.cabinet, ...fix.units] : fix.units);
                return (
                  <Button key={fix.kind} type="button" variant="outline" size="xs" className="h-auto min-h-7 max-w-full whitespace-normal text-left"
                    onPointerEnter={() => setMenuCabinet(about)} onPointerLeave={() => setMenuCabinet(null)} onFocus={() => setMenuCabinet(about)} onBlur={() => setMenuCabinet(null)}
                    // Already whole and checked: recorded as it is, the wall units are where the fix put them.
                    onClick={() => { setMenuCabinet(null); record(fix.design); }}>
                    {fix.kind === "move" ? o.move
                      : fix.kind === "lower" ? o.lower(nameIn(shown, fix.cabinet), String(Math.round(fix.height)), fix.shelves)
                      : fix.kind === "base" ? o.base(fix.count, String(Math.round(fix.width)))
                      : fix.kind === "beside" ? o.beside
                      : o.remove(fix.units.map((id) => nameIn(shown, id)).join(", "))}
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      )}
      <div className={cn("relative min-h-0 flex-1", !current && !draft && "opacity-60")}>
        {geometry ? (
          <SectionView geometry={geometry} boards={profile.boards} nameOf={numbered} fillOf={fillOf} clashing={clashing}
            highlight={(src) => isTarget(pointed, src) || (trim ? isSelected(src) : sel.kind === "cabinet" ? src === cabinetId || src === pickedPiece?.source : isSelected(src))}
            litCabinet={menuCabinet ?? pointedCabinet} onHoverCabinet={setOverCabinet} onHoverSource={(src) => setOverPiece(src && src.includes("/") ? src : null)} onPick={pickHere}
            resize={depthResize} depthMove={depthMove} caseMove={move3d} />
        ) : whole
          ? <><FurnitureElevation cabinets={shownBuild.cabinets} doorGap={profile.construction.doorGap} boards={profile.boards} fronts={tab !== "interior"}
              highlight={(src) => isTarget(pointed, src) || (trim ? isSelected(src) : sel.kind === "cabinet" ? src === cabinetId : isSelected(src))}
              litCabinet={menuCabinet ?? pointedCabinet} onHoverCabinet={setOverCabinet} onHoverSource={(src) => setOverPiece(src && trimIdOfSource(src) ? src : null)} onPick={openSource}
              clashing={clashing} move={moveCabinet} caseMove={move3d} resize={resize} fillOf={fillOf} roomy
              corners={sel.kind === "cabinet" && !trim ? cabinetId : null} />
            {sel.kind === "cabinet" && !trim && !draft && <WholeAddButtons cabinetId={cabinetId} watch={[shown, tab, compact, single]} />}</>
          : <ElevationEditor cabinet={cabinet} ruler={ruler} onHover={setOverPiece} pointed={pointed} fillOf={fillOf} resize={resize} at={aloneAt} />}
      </div>
      {!current && !draft ? (
        <p className="shrink-0 truncate px-4 pb-2.5 text-2xs text-muted-foreground">{t.editor.lastValid}</p>
      ) : (
        <p className="flex shrink-0 items-center gap-0.5 px-4 pb-1.5 text-2xs text-muted-foreground">
          <span className="min-w-0 truncate">{hint}</span>
          <InfoTip label={hint}>{hintTip}</InfoTip>
          <span className="min-w-0 truncate before:mx-1.5 before:content-['·']" data-hint="move">
            {(whole || geometry ? t.ed.moveHint : t.ed.moveHint3d)(isMac() ? "⌘" : "Ctrl", isMac() ? "⌥" : "Alt")}
          </span>
        </p>
      )}
    </section>
  );

  return (
    <EditorContext.Provider value={api}>
      <div ref={root} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <WorkPanels layoutId={compact ? "design-compact" : "design"}>
          <ResizablePanel id="side" panelRef={sideRef} defaultSize={300} minSize={260} maxSize={420} collapsible collapsedSize={0} className="flex min-h-0 flex-col">
            <aside aria-label={t.ed.label} className="flex min-h-0 flex-1 flex-col">
              <SidePanel cabinet={cabinet} />
            </aside>
          </ResizablePanel>
          <ResizableHandle />
          {compact ? (
            <ResizablePanel id="main" minSize={380} className="relative flex min-h-0 flex-col">
              {single === "2d" ? elevation : (
                <div className="relative min-h-0 flex-1" {...menu.area3d}>
                  {preview3d}
                  <div className="absolute top-3 right-44">
                    <Segmented label={t.ed.panes.label} value={single} onChange={setSingle} className="floating"
                      options={[{ value: "2d", label: t.ed.panes.view2d, keys: k.only2d }, { value: "3d", label: t.ed.panes.view3d, keys: k.only3d }]} />
                  </div>
                </div>
              )}
            </ResizablePanel>
          ) : (
            <>
              <ResizablePanel id="main" minSize={380} className="relative flex min-h-0 flex-col">{elevation}</ResizablePanel>
              <ResizableHandle />
              <ResizablePanel id="preview" panelRef={previewRef} defaultSize="38" minSize={300} collapsible collapsedSize={0} className="relative flex min-h-0 flex-col">
                <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-soft px-3 short:h-11">
                  <Segmented label={t.ed.panes.label} value={right} onChange={setRight}
                    options={[{ value: "3d", label: t.ed.panes.view3d, keys: k.preview }, { value: "parts", label: t.ed.panes.parts, keys: k.preview }]} />
                  <p className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground tabular-nums">
                    {mm(cabinet.width, intl)} × {mm(cabinet.height, intl)} × {mm(cabinet.depth, intl)}
                  </p>
                </div>
                <div className="relative min-h-0 flex-1" {...(right === "3d" ? menu.area3d : {})}>
                  {right === "3d" ? preview3d : <div className="absolute inset-0 flex min-h-0 flex-col">{parts}</div>}
                </div>
              </ResizablePanel>
            </>
          )}
        </WorkPanels>
      </div>
      <PickerDialog open={picking} onOpenChange={setPicking} title={t.palette.pickCabinet} placeholder={t.palette.pickCabinetHint}
        current={whole ? "all" : cabinetId} onPick={(id) => showCabinet(id === "all" ? null : id)} onPoint={(id) => setMenuCabinet(id === "all" ? null : id)}
        items={[
          { id: "all", label: t.project.wholeUnit, detail: t.project.cabinets(shownBuild.cabinets.length) },
          ...shownBuild.cabinets.map((c, i) => ({ id: c.id, label: t.editor.cabinetOption(i + 1, c.name || c.id), detail: `${mm(c.width, intl)} × ${mm(c.height, intl)} × ${mm(c.depth, intl)}` })),
        ]} />
      {panelOf && <UnitPanelDialog id={panelOf} onClose={() => setPanelOf(null)} />}
      {edging && (
        <PieceEdgesDialog design={design} profile={profile} build={build} pieces={edging} onClose={() => setEdging(null)}
          onApply={(next) => latest.current.apply(next)} />
      )}
      {texturing && (
        <PieceTextureDialog design={design} profile={profile} line={texturing.line} pieces={texturing.pieces} onClose={() => setTexturing(null)}
          onApply={(edit) => latest.current.apply(edit(latest.current.design, latest.current.build))} />
      )}
      {askPlinth && (
        <PlinthDialog onClose={() => setAskPlinth(null)} onApply={(how) => {
          apply(removePlinth(design, build.cabinets, askPlinth, how));
          setTrim(null);
          setAskPlinth(null);
        }} />
      )}
      {askWidth && (
        <WidthDialog from={design.cabinets.find((c) => c.id === askWidth.cabinetId)?.width ?? 0} to={askWidth.width} onClose={() => setAskWidth(null)}
          rule={widthRule} onApply={(policy) => {
            setWidthRule(policy);
            onChange(setCabinetWidth(design, askWidth.cabinetId, askWidth.width, policy, profile));
            setAskWidth(null);
          }} />
      )}
    </EditorContext.Provider>
  );
}

/** How a cabinet with several columns takes a new width: every column in proportion, or the right-hand one alone. */
function WidthDialog({ from, to, rule, onClose, onApply }: { from: number; to: number; rule: Redistribution; onClose: () => void; onApply: (p: Redistribution) => void }) {
  const { t, intl } = useI18n();
  const [policy, setPolicy] = useState<Redistribution>(rule);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.ed.width.title}</DialogTitle>
          <DialogDescription>{t.ed.width.from(mm(from, intl), mm(to, intl))} · {t.ed.width.hint}</DialogDescription>
        </DialogHeader>
        <OptionCards label={t.ed.width.title} value={policy} onChange={setPolicy} columns={2}
          options={[
            { value: "proportional", label: t.ed.width.proportional, picture: "width_proportional" },
            { value: "last", label: t.ed.width.last, picture: "width_last" },
          ]} />
        <p className="text-xs text-muted-foreground">{policy === "proportional" ? t.ed.width.proportionalHint : t.ed.width.lastHint}</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t.ed.width.cancel}</Button>
          <Button type="button" onClick={() => onApply(policy)}>{t.ed.width.apply}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What the cabinets stand on once their plinth front is gone. */
function PlinthDialog({ onClose, onApply }: { onClose: () => void; onApply: (how: "keep" | "floor") => void }) {
  const { t } = useI18n();
  const [how, setHow] = useState<"keep" | "floor">("keep");
  const p = t.ed.unit.deletePlinth;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{p.title}</DialogTitle>
          <DialogDescription>{p.hint}</DialogDescription>
        </DialogHeader>
        <OptionCards label={p.title} value={how} onChange={setHow} columns={2}
          options={[
            { value: "keep", label: p.keep, picture: "base_open" },
            { value: "floor", label: p.floor, picture: "base_none" },
          ]} />
        <p className="text-xs text-muted-foreground">{how === "keep" ? p.keepHint : p.floorHint}</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t.ed.width.cancel}</Button>
          <Button type="button" onClick={() => onApply(how)}>{t.ed.delete}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
