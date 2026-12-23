import {
  addColumnAt, boardRoom, ceilingAt, columnMinWidth, columnRuns, columnSizeRange, elementRange, merge, moveCutout, moveElement, nudge, nudgeUpright, remove, setCabinetSize, setColumnSize, setColumnWidth, setNodeSize, setSpan,
  setHandleOffset, slopeOf, trimIdOfSource, unitSource, type Design, type DesignRef, type ResolvedCabinet, type ResolvedColumn,
  isCabinetBoard, carcassThickness, hasCorners, innerOutline, insideOutline } from "@timbr/engine";
import { isDragPress } from "../../lib/context-menu/press";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { parseNumber } from "../../lib/design-edit";
import { holeTargets, nudgeHole, placeHole, type HoleTarget } from "../../lib/editor/cutouts";
import { editorTargets, frontSlots, nearestSlot, openingAt, type BoardTarget, type OpeningTarget, type PositionedTarget, type UprightTarget } from "../../lib/editor/hits";
import { selectionKey, selectionMatcher, selectionOfPath, type Selection } from "../../lib/editor/selection";
import { evenShelfHeights, snapPair, snapValue } from "../../lib/editor/snap";
import { elevationGeometry, type ElevationFront } from "../../lib/elevation-geometry";
import { handleRef } from "../../lib/editor/finish";
import type { FlatFillOf } from "../../lib/textures/flat";
import { useGrainFills } from "../GrainFill";
import { isTarget, type ChangeTarget } from "../../lib/history-labels";
import { heldKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { AddMenu } from "./AddMenu";
import { AddCabinetButtons } from "./AddCabinetButtons";
import { CornerGrips } from "../CornerGrips";
import { GripLayer, type WholeResize } from "../GripLayer";
import { useEditor } from "./context";
import { MOVE_ALL_KEY } from "./HandleField";

/** Around the cabinet: its dimensions, and outside them the "+" buttons that add a cabinet. */
const M = { left: 96, right: 52, top: 80, bottom: 86 };
/** Snap distance on screen. */
const SNAP_PX = 7;
const HANDLE_COLORS: Record<string, string> = { black: "#2b2d2e", brass: "#b08d57", white: "#f4f4f2", steel: "#9ea3a6" };

type Drag =
  | { kind: "upright"; t: UprightTarget }
  | { kind: "board"; t: BoardTarget }
  | { kind: "shelf"; t: PositionedTarget }
  | { kind: "span"; edge: "top" | "bottom"; ref: DesignRef }
  | { kind: "columnTop"; col: ResolvedColumn }
  /** `cab`: the cabinet as it was when the drag started. */
  | { kind: "hole"; hole: HoleTarget; cab: ResolvedCabinet }
  /** A handle, from where it is drawn; `ref` is its front or drawers. */
  | { kind: "handle"; front: ElevationFront; ref: DesignRef };

interface DragState {
  drag: Drag;
  base: Design;
  x0: number;
  y0: number;
  moved: boolean;
  /** Selection when the drag started, restored if it is cancelled. */
  before: Selection;
  /** Selection after the drag (a span change moves the front to another compartment). */
  after?: Selection;
}

interface Exact {
  x: number;
  y: number;
  value: number;
  label: string;
  apply: (v: number) => void;
}

/**
 * The 2D front elevation as the main editing surface (docs/scope/editor-ux.md): click a niche to add, a piece to select
 * it, drag the grips of uprights, boards, shelves and door edges, and the holes themselves, with snapping and live sizes, double-click a dimension
 * to type it. The Interior, Fronts and Back tabs filter what is drawn and what a click adds.
 */
export function ElevationEditor({ cabinet: c, ruler, onHover, pointed = null, fillOf = null, resize = null, at = { x: 0, z: 0 } }: {
  cabinet: ResolvedCabinet;
  ruler: boolean;
  onHover?: ((source: string | null) => void) | undefined;
  /** What the line of the history pointed at is about. */
  pointed?: ChangeTarget | null;
  /** The textures and grain of the pieces, when they are shown. */
  fillOf?: FlatFillOf | null;
  /** Grips on the edges of the cabinet or of its selected piece of the unit, in the whole unit's mm. */
  resize?: WholeResize | null;
  /** Where the cabinet stands in the whole unit's mm. */
  at?: { x: number; z: number };
}) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [drag, setDrag] = useState<DragState | null>(null);
  const [live, setLive] = useState<{ x: number; y: number; text: string } | null>(null);
  const [add, setAdd] = useState<{ x: number; y: number; opening: OpeningTarget; at: number; u: number } | null>(null);
  const [exact, setExact] = useState<Exact | null>(null);

  // The scale stays the one of the drag's start while dragging (a live width change would move the grip under the pointer).
  const scaleRef = useRef(0);
  const g = useMemo(() => elevationGeometry(c), [c]);
  // What stands on the cabinet (its fascia, the worktop on a wall unit's base) is drawn above it, so the drawing fits it too.
  const over = Math.max(0, ...g.unit.map((r) => r.z + r.h - c.height));
  const fit = Math.max(0, Math.min((size.w - M.left - M.right) / (c.width + c.fillers.left + c.fillers.right), (size.h - M.top - M.bottom) / (c.height + over)));
  // A grip held: the drawing keeps its scale, origin and top (the cabinet's width or height changes under the pointer), and
  // where the cabinet was: a wall unit's left side or bottom dragged moves the cabinet itself, so it is drawn moved by as much.
  const [frozen, setFrozen] = useState<{ s: number; ox: number; oy: number; H: number; px: number; pz: number } | null>(null);
  const liveS = drag ? scaleRef.current || fit : fit;
  if (!drag && !frozen) scaleRef.current = fit;
  const liveOx = M.left + c.fillers.left * liveS + Math.max(0, (size.w - M.left - M.right - (c.width + c.fillers.left + c.fillers.right) * liveS) / 2);
  const liveOy = M.top + over * liveS + Math.max(0, (size.h - M.top - M.bottom - (c.height + over) * liveS) / 2);
  const s = frozen?.s ?? liveS;
  const ox = frozen?.ox ?? liveOx;
  const oy = frozen?.oy ?? liveOy;
  const H = frozen?.H ?? c.height;
  const dx = frozen ? (c.placement?.x ?? 0) - frozen.px : 0;
  const dz = frozen ? (c.placement?.z ?? 0) - frozen.pz : 0;
  const textures = useGrainFills({ scale: s, x: ox, y: oy });
  const X = (x: number) => ox + (x + dx) * s;
  const Y = (z: number) => oy + (H - z - dz) * s;
  const toMm = (px: number, py: number) => ({ x: (px - ox) / s - dx, z: H - dz - (py - oy) / s });

  const targets = useMemo(() => editorTargets(c), [c]);
  const holes = useMemo(() => holeTargets(c).holes, [c]);
  const matcher = useMemo(() => selectionMatcher(api.design, api.selection), [api.design, api.selection]);
  // A piece of the unit selected (fascia, filler, plinth front) is the only piece lit.
  const selected = useMemo(() => (api.trim ? (src: string) => src === unitSource(api.trim!) : (src: string) => src === api.picked || matcher(src)), [api.trim, api.picked, matcher]);
  const sel = api.selection;
  const tab = api.tab;
  const boards = api.profile.boards;
  const colorOf = (id: string | null) => boards.find((b) => b.id === id)?.color ?? "#d6d2c9";
  const [hover, setHover] = useState<string | null>(null);
  // The piece pointed at lights up in the other views too.
  useEffect(() => {
    onHover?.(hover);
    return () => onHover?.(null);
  }, [hover, onHover]);

  const pick = (source: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (drag?.moved) return;
    const piece = trimIdOfSource(source);
    if (piece) {
      api.selectTrim(piece);
      setAdd(null);
      return;
    }
    if (isCabinetBoard(source)) api.pickBoard(source);
    else {
      const next = selectionOfPath(api.design, source);
      if (next) api.select(next);
    }
    setAdd(null);
  };
  const piece = (source: string) => ({
    "data-source": source,
    onClick: pick(source),
    onPointerEnter: () => setHover(source),
    onPointerLeave: () => setHover((h) => (h === source ? null : h)),
  });
  const lit = (source: string) => hover === source || isTarget(pointed, source);
  const tone = (source: string, base: string) => cn(base, selected(source) ? "stroke-highlight fill-primary-soft" : lit(source) && "stroke-highlight");

  /* Clicks on the ground: a niche opens the add popover (or selects the front over it). ---------------------------- */
  const onGroundClick = (e: React.MouseEvent<SVGRectElement>) => {
    if (drag?.moved) return;
    const r = box.current!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const p = toMm(px, py);
    const o = openingAt(targets.openings, p.x, p.z);
    if (!o) {
      api.select({ kind: "cabinet", ref: { cabinetId: c.id } });
      setAdd(null);
      return;
    }
    if (tab === "fronts" && o.coveredBy) {
      const holder = selectionOfPath(api.design, o.coveredBy);
      if (holder) api.select({ kind: "front", ref: { ...holder.ref, front: true } });
      setAdd(null);
      return;
    }
    api.select({ kind: "compartment", ref: o.ref });
    setAdd({ x: px, y: py, opening: o, at: Math.max(0, Math.min(o.h, p.z - o.z)), u: p.x - o.x });
  };

  /* Drags ------------------------------------------------------------------------------------------------------------ */
  const startDrag = (d: Drag) => (e: ReactPointerEvent) => {
    if (!isDragPress(e)) return;
    e.stopPropagation();
    e.preventDefault();
    // A hole that changes niche is drawn anew: the view itself follows the pointer.
    (d.kind === "hole" ? box.current! : (e.currentTarget as Element)).setPointerCapture(e.pointerId);
    setAdd(null);
    api.dragging.current = true;
    setDrag({ drag: d, base: api.design, x0: e.clientX, y0: e.clientY, moved: false, before: api.selection });
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!drag) return;
    const dxPx = e.clientX - drag.x0;
    const dyPx = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dxPx, dyPx) < 3) return;
    const free = e.altKey;
    const tol = SNAP_PX / s;
    const r = box.current!.getBoundingClientRect();
    const at = { x: e.clientX - r.left + 14, y: e.clientY - r.top - 30 };
    const d = drag.drag;
    const base = drag.base;
    let next: Design = base;
    let text = "";
    let after: Selection | undefined;
    if (d.kind === "upright") {
      const avg = d.t.widths.reduce((a, b) => a + b, 0) / d.t.widths.length;
      // Each column keeps the width its content needs (from the profile).
      const minOf = (i: number) => columnMinWidth(base, { cabinetId: c.id, columnId: c.columns[i]?.id }, api.profile);
      const p = snapPair(d.t.left, d.t.right, dxPx / s, { tolerance: tol, free, minSize: minOf(d.t.index - 1), minSizeB: minOf(d.t.index), others: [avg] });
      next = nudgeUpright(base, c.id, d.t.index, p.a - d.t.left, api.profile);
      text = `${fig(p.a)} | ${fig(p.b)}`;
    } else if (d.kind === "board") {
      const delta = d.t.along === "height" ? -dyPx / s : dxPx / s;
      const total = d.t.sizes.reduce((a, b) => a + b, 0);
      const room = boardRoom(base, d.t.ref, api.profile);
      const p = snapPair(d.t.before, d.t.after, delta, { tolerance: tol, free, minSize: Math.max(20, room?.before ?? 0), minSizeB: Math.max(20, room?.after ?? 0), others: [total / d.t.sizes.length] });
      next = nudge(base, d.t.ref, p.a - d.t.before, api.profile);
      text = d.t.along === "height" ? `${fig(p.b)}\n${fig(p.a)}` : `${fig(p.a)} | ${fig(p.b)}`;
    } else if (d.kind === "shelf") {
      const raw = d.t.z - d.t.bottom - dyPx / s;
      const targetsAt = evenShelfHeights(d.t.height, d.t.siblings.length + 1);
      const range = elementRange(base, d.t.ref, api.profile);
      const v = snapValue(raw, { min: range?.min ?? 0, max: range?.max ?? d.t.height, pitch: d.t.adjustable ? api.profile.construction.adjustableShelf.holePitch : undefined, targets: targetsAt, tolerance: tol, free });
      next = moveElement(base, d.t.ref, v.value, api.profile);
      text = `${fig(d.t.height - v.value)}\n${fig(v.value)}`;
    } else if (d.kind === "columnTop") {
      // The column's outside height: the other columns' heights and the cabinet's attract it, the profile bounds it.
      const ref = { cabinetId: c.id, columnId: d.col.id };
      const range = columnSizeRange(base, ref, "height", api.profile);
      const targets = c.columns.filter((x) => x.id !== d.col.id).map((x) => x.height);
      const v = snapValue(d.col.height - dyPx / s, { min: range.min, max: range.max, targets: [...targets, c.height], tolerance: tol, free });
      next = setColumnSize(base, ref, "height", v.value);
      text = fig(v.value);
    } else if (d.kind === "handle") {
      // Its offset from the preset, as the pointer moves it: snapped to the preset and to the front's middle lines.
      const f = d.front;
      const p = f.handlePlace!;
      const lim = { min: -2000, max: 2000, tolerance: tol, free };
      const ox = snapValue(p.sense * (p.x + dxPx / s - p.preset.x), { ...lim, targets: [0, p.sense * (f.x + f.w / 2 - p.preset.x)] }).value;
      const oz = snapValue(p.z - dyPx / s - p.preset.z, { ...lim, targets: [0, f.z + f.h / 2 - p.preset.z] }).value;
      // Shift moves every handle of the same kind in the cabinet.
      next = setHandleOffset(base, d.ref, { x: ox, z: oz }, e.shiftKey ? "type" : "element", api.profile);
      const cx = Math.min(f.x + f.w, Math.max(f.x, p.preset.x + p.sense * ox));
      const cz = Math.min(f.z + f.h, Math.max(f.z, p.preset.z + oz));
      text = `X ${fig(ox)} · Y ${fig(oz)}\n← ${fig(cx - f.x)} | ${fig(f.x + f.w - cx)} →\n↓ ${fig(cz - f.z)}`;
    } else if (d.kind === "hole") {
      const p = placeHole(d.cab, d.hole, d.hole.x + dxPx / s, d.hole.z - dyPx / s, { edge: api.profile.construction.limits.cutoutEdgeDistance, tolerance: tol, free });
      const res = p && moveCutout(base, d.hole.ref, p.niche, p.u, p.v);
      if (p && res?.ref) {
        next = res.design;
        after = { kind: "element", ref: res.ref };
        // Its centre to the niche's four sides.
        text = `← ${fig(p.u)} | ${fig(p.width - p.u)} →\n↑ ${fig(p.height - p.v)} | ${fig(p.v)} ↓`;
      }
    } else {
      const fs = frontSlots(base, c, d.ref);
      if (fs) {
        const r2 = box.current!.getBoundingClientRect();
        const z = toMm(0, e.clientY - r2.top).z;
        let first = fs.first;
        let last = fs.last;
        if (d.edge === "top") last = Math.max(first, nearestSlot(fs.slots, z, "top"));
        else first = Math.min(last, nearestSlot(fs.slots, z, "bottom"));
        const res = setSpan(base, d.ref, first, last, api.profile);
        next = res.design;
        if (res.ref) after = { kind: "front", ref: res.ref };
        // The front's own height shows on it while it is selected (below); the label counts the niches.
        text = t.ed.fields.slots(last - first + 1);
      }
    }
    api.preview(next);
    // The front moves to another compartment as its span changes: the selection follows it at once, so the inspector,
    // the outline and the grip being dragged stay on it.
    if (after && selectionKey(after) !== selectionKey(api.selection)) api.select(after);
    setLive({ ...at, text });
    setDrag({ ...drag, moved: true, ...(after ? { after } : {}) });
  };
  const onUp = () => {
    if (!drag) return;
    api.dragging.current = false;
    if (drag.moved) {
      api.commit();
      if (drag.after) api.select(drag.after);
    } else {
      api.preview(null);
      // A click on a front's grip (no drag) covers one more niche on that side.
      const d = drag.drag;
      // The view took the pointer, so a plain click on a hole is answered here.
      if (d.kind === "hole") api.select({ kind: "element", ref: d.hole.ref });
      const fs = d.kind === "span" ? frontSlots(drag.base, c, d.ref) : null;
      if (d.kind === "span" && fs) {
        const first = d.edge === "bottom" ? fs.first - 1 : fs.first;
        const last = d.edge === "top" ? fs.last + 1 : fs.last;
        if (first >= 0 && last < fs.slots.length) {
          const r = setSpan(drag.base, d.ref, first, last, api.profile);
          api.apply(r.design, r.ref ? { kind: "front", ref: r.ref } : undefined);
        }
      }
    }
    setLive(null);
    // Let the click that follows the pointer-up see the drag, then forget it.
    setTimeout(() => setDrag(null), 0);
  };
  const onCancel = () => {
    if (!drag) return;
    api.dragging.current = false;
    api.preview(null);
    if (drag.after) api.select(drag.before);
    setLive(null);
    setDrag(null);
  };
  // Escape during a drag puts everything back where it was (the pointer is still down: the rest of the drag is ignored).
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  const dragging = drag !== null && api.dragging.current;
  useShortcuts("tool", dragging ? [
    { id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => cancelRef.current() },
    ...heldKeys(t),
  ] : null);

  /* Exact values ----------------------------------------------------------------------------------------------------- */
  const typeValue = (e: React.MouseEvent | React.KeyboardEvent, value: number, label: string, applyValue: (v: number) => void) => {
    e.stopPropagation();
    e.preventDefault();
    const r = box.current!.getBoundingClientRect();
    // From the keyboard there is no pointer: the field opens over the label itself.
    const at = "clientX" in e ? { x: e.clientX, y: e.clientY } : (() => {
      const b = e.currentTarget.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    })();
    setExact({ x: at.x - r.left, y: at.y - r.top, value, label, apply: applyValue });
  };

  if (s <= 0) return <div ref={box} className="absolute inset-0" />;

  /* Layers ------------------------------------------------------------------------------------------------------------ */
  /** A piece's rectangle, or its outline when it is cut along a sloped top. */
  const outlined = (r: { x: number; z: number; w: number; h: number; points?: Array<[number, number]> | undefined }, { key, ...props }: React.SVGProps<SVGRectElement> & React.SVGProps<SVGPolygonElement>) => (r.points
    ? <polygon key={key} points={r.points.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} {...props} />
    : <rect key={key} x={X(r.x)} y={Y(r.z + r.h)} width={Math.max(0, r.w * s)} height={Math.max(0, r.h * s)} {...props} />);
  const sl = slopeOf(c);
  const interiorDim = tab !== "interior";
  type Shape = { x: number; z: number; w: number; h: number; points?: Array<[number, number]> | undefined };
  const arrow = (f: ReturnType<FlatFillOf>, r: Shape) => f && textures.arrow(f, { x: X(r.x), y: Y(r.z + r.h), w: r.w * s, h: r.h * s });
  /** A board with its texture when textures are shown (a selected one keeps its highlight), else in `base`. */
  const board = (source: string, r: Shape, base: string, stroke: string, props: ReturnType<typeof piece> | object) => {
    const f = selected(source) ? null : fillOf?.(source, r.w, r.h) ?? null;
    return (
      <Fragment key={source}>
        {outlined(r, { ...(f ? textures.fill(f) : {}), strokeWidth: 1.2, className: tone(source, f ? stroke : `${base} ${stroke}`), ...props })}
        {arrow(f, r)}
      </Fragment>
    );
  };
  const carcass = [...g.carcass, ...g.unit].map((r) => board(r.source, r, "fill-card", "stroke-drawing", piece(r.source)));
  const inner = g.inner.map((r) => board(r.source, r, "fill-card", "stroke-drawing", interiorDim ? {} : piece(r.source)));
  const shelves = g.shelves.map((sh) => (
    <g key={sh.source} {...(interiorDim ? {} : piece(sh.source))}>
      <line x1={X(sh.x1)} x2={X(sh.x2)} y1={Y(sh.z)} y2={Y(sh.z)} strokeLinecap="round"
        className={selected(sh.source) || lit(sh.source) ? "stroke-highlight" : "stroke-dimension"}
        strokeWidth={selected(sh.source) ? 3 : sh.kind === "rail" ? 2.4 : 1.4}
        strokeDasharray={sh.kind === "rail" || selected(sh.source) ? undefined : sh.kind === "glass" ? "2 3" : "6 3"} />
      {/* A wider invisible stroke makes the thin line easy to hit. */}
      <line x1={X(sh.x1)} x2={X(sh.x2)} y1={Y(sh.z)} y2={Y(sh.z)} stroke="transparent" strokeWidth={12} />
    </g>
  ));
  // A hole is pressed and moved directly, in both directions. Behind the fronts (Fronts tab) it is only drawn.
  const cutouts = g.cutouts.map((k) => {
    const hole = tab === "fronts" ? undefined : holes.find((x) => x.path === k.source);
    const cx = X(k.x + k.w / 2);
    const cy = Y(k.z + k.h / 2);
    const tones = tone(k.source, "fill-canvas stroke-dimension");
    return (
      <g key={k.source} {...(hole ? { ...piece(k.source), className: "cursor-move", onPointerDown: startDrag({ kind: "hole", hole, cab: c }) } : {})}>
        {/* A wider invisible area makes a small hole easy to hit. */}
        {hole && <circle cx={cx} cy={cy} r={11} fill="transparent" />}
        {k.shape === "round"
          ? <circle cx={cx} cy={cy} r={Math.max(2, (k.w / 2) * s)} strokeWidth={1.2} className={tones} />
          : <rect x={X(k.x)} y={Y(k.z + k.h)} width={k.w * s} height={k.h * s} strokeWidth={1.2} className={tones} />}
      </g>
    );
  });
  const fronts = g.fronts.filter((f) => (tab === "interior" ? f.kind === "drawer" : tab === "fronts"));
  /** The handle being dragged. */
  const handleMoving = (f: ElevationFront) => drag?.drag.kind === "handle" && drag.moved && drag.drag.front.source === f.source;
  /** A wide invisible stroke over a handle: pressing it drags the handle (Shift: every handle of its kind). */
  const handleGrip = (f: ElevationFront) => {
    if (!f.handle || !f.handlePlace) return null;
    const hit = selectionOfPath(api.design, f.source);
    const ref = hit && handleRef(api.design, hit);
    if (!ref) return null;
    const h = f.handle;
    const tip = t.ed.handle.dragTip(MOVE_ALL_KEY);
    return (
      <line data-handle={f.source} role="button" aria-label={t.ed.handle.offset} data-tip={tip} className="cursor-move" stroke="transparent" strokeWidth={14} strokeLinecap="round"
        x1={X(h.x1)} x2={X(h.x2) + (h.x1 === h.x2 && h.z1 === h.z2 ? 0.01 : 0)} y1={Y(h.z1)} y2={Y(h.z2)}
        onClick={(e) => { e.stopPropagation(); if (!drag?.moved) api.select(hit); }}
        onPointerDown={startDrag({ kind: "handle", front: f, ref })} />
    );
  };
  const frontShapes = fronts.map((f) => {
    // Glass stays see-through.
    const flat = f.glass ? null : fillOf?.(f.source, f.w, f.h) ?? null;
    return (
    <g key={f.source} {...piece(f.source)}>
      {outlined(f, { ...(flat ? textures.fill(flat) : { fill: colorOf(f.boardId), fillOpacity: f.glass ? 0.35 : 1 }), className: selected(f.source) || lit(f.source) ? "stroke-highlight" : "stroke-drawing", strokeWidth: selected(f.source) ? 3 : 1.2 })}
      {selected(f.source) && outlined(f, { className: "fill-highlight", fillOpacity: 0.14, pointerEvents: "none" })}
      {arrow(flat, f)}
      {f.swing && <polyline points={f.swing.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} fill="none" className="stroke-drawing/50" strokeWidth={0.9} strokeDasharray="6 4" pointerEvents="none" />}
      {f.handle && (f.handleStyle === "knob"
        ? <circle cx={X(f.handle.x1)} cy={Y(f.handle.z1)} r={3} className="stroke-foreground/45" strokeWidth={1} fill={HANDLE_COLORS[f.handleFinish ?? "steel"] ?? HANDLE_COLORS.steel} pointerEvents="none" />
        : <line x1={X(f.handle.x1)} x2={X(f.handle.x2)} y1={Y(f.handle.z1)} y2={Y(f.handle.z2)} className={handleMoving(f) ? "stroke-highlight" : "stroke-drawing"} strokeWidth={f.handleStyle === "edge" ? 3.4 : 2.4} strokeLinecap="round" pointerEvents="none" />)}
      {handleGrip(f)}
    </g>
    );
  });
  // In the Interior tab the doors are only outlined, so the interior stays editable through them.
  const ghostFronts = tab === "interior" ? g.fronts.filter((f) => f.kind !== "drawer").map((f) => (
    outlined(f, { key: f.source, fill: "none", className: "stroke-dimension/60", strokeWidth: 1, strokeDasharray: "2 4", pointerEvents: "none" })
  )) : null;
  // Back tab: the cabinet's back and each niche's own back panel, dotted.
  const backs: ReactNode[] = [];
  // With its texture the cabinet's back is opaque: it goes behind the boards in front of it.
  const behind: ReactNode[] = [];
  if (tab === "back") {
    const dots = "url(#ed-dots)";
    // One back per run of columns of the same size, between its boards.
    if (c.back.kind !== "none") {
      for (const r of columnRuns(c)) {
        const top = r.top === null ? r.height : r.height - carcassThickness(c, "top");
        const z0 = c.baseHeight + carcassThickness(c, "bottom");
        // Under a sloped top the back's top edge follows the slope.
        const shape = sl
          ? { x: r.x, z: z0, w: r.width, h: 0, points: [[r.x, z0], [r.x + r.width, z0], [r.x + r.width, ceilingAt(sl, r.x + r.width)], [r.x, ceilingAt(sl, r.x)]] as Array<[number, number]> }
          : { x: r.x, z: z0, w: r.width, h: Math.max(0, top - z0) };
        const height = Math.max(shape.h, ...(shape.points ?? []).map((q) => q[1] - z0));
        const flat = r.back ? fillOf?.(r.back, r.width, height) ?? null : null;
        (flat ? behind : backs).push(outlined(shape, { key: r.back ?? r.first, ...(flat ? textures.fill(flat) : { fill: dots }), pointerEvents: "none" }));
        if (flat) behind.push(<Fragment key={`${r.back}|grain`}>{arrow(flat, { ...shape, h: height })}</Fragment>);
      }
    }
    for (const col of c.columns) {
      const visit = (n: ResolvedCabinet["columns"][number]["root"]) => {
        for (const e of n.elements) if (e.type === "back") {
          const top = n.z + n.height;
          const shape = n.rise
            ? { x: n.x, z: n.z, w: n.width, h: n.height, points: [[n.x, n.z], [n.x + n.width, n.z], [n.x + n.width, top + n.rise.right], [n.x, top + n.rise.left]] as Array<[number, number]> }
            : { x: n.x, z: n.z, w: n.width, h: n.height };
          const flat = selected(e.path) ? null : fillOf?.(e.path, shape.w, shape.h) ?? null;
          backs.push(outlined(shape, { key: e.path, ...(flat ? textures.fill(flat) : { fill: dots }), strokeWidth: 1.2, className: tone(e.path, "stroke-dimension"), ...piece(e.path) }));
          if (flat) backs.push(<Fragment key={`${e.path}|grain`}>{arrow(flat, shape)}</Fragment>);
        }
        n.split?.children.forEach(visit);
      };
      visit(col.root);
    }
  }

  /* Selection overlays: outline, grips and inline controls --------------------------------------------------------- */
  const overlay: ReactNode[] = [];
  const controls: ReactNode[] = [];
  const key = selectionKey(sel);
  const ctl = (k: string, x: number, y: number, label: string, icon: ReactNode, onClick: (e: React.MouseEvent) => void, extra?: { disabled?: boolean | undefined; hint?: string | undefined }) => (
    <Tooltip key={k}>
      <TooltipTrigger asChild>
        <Button type="button" size="icon-xs" variant="outline" aria-label={label} disabled={extra?.disabled}
          className="absolute z-10 -translate-1/2 rounded-full bg-card shadow-float transition-colors" style={{ left: x, top: y }}
          onClick={(e) => { e.stopPropagation(); onClick(e); }}>
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{extra?.hint ?? label}</TooltipContent>
    </Tooltip>
  );
  const grip = (k: string, cx: number, cy: number, axis: "x" | "y", onDown: (e: ReactPointerEvent) => void, label: string) => (
    <g key={k} className={cn("cursor-grab", axis === "x" ? "cursor-ew-resize" : "cursor-ns-resize")} onPointerDown={onDown} role="slider" aria-label={label} aria-valuenow={0}>
      <circle cx={cx} cy={cy} r={11} fill="transparent" />
      <rect x={cx - (axis === "x" ? 4 : 9)} y={cy - (axis === "x" ? 9 : 4)} width={axis === "x" ? 8 : 18} height={axis === "x" ? 18 : 8} rx={4}
        className="fill-card stroke-highlight" strokeWidth={1.6} />
      <path d={axis === "x" ? `M${cx - 1.5} ${cy - 4} v8 M${cx + 1.5} ${cy - 4} v8` : `M${cx - 4} ${cy - 1.5} h8 M${cx - 4} ${cy + 1.5} h8`} className="stroke-highlight" strokeWidth={1} />
    </g>
  );
  const step = (e: React.MouseEvent, n: number) => (e.shiftKey ? n * 10 : n);

  if (sel.kind === "upright") {
    const u = targets.uprights.find((x) => x.index === sel.index);
    if (u) {
      const cx = X(u.x);
      overlay.push(<rect key="u-out" x={X(u.x - u.thickness / 2) - 2} y={Y(u.z1) - 2} width={u.thickness * s + 4} height={(u.z1 - u.z0) * s + 4} className="fill-none stroke-highlight" strokeWidth={2} pointerEvents="none" />);
      overlay.push(grip("u-grip", cx, Y(u.z0) - 18, "x", startDrag({ kind: "upright", t: u }), t.ed.drag));
      controls.push(ctl("u-l", cx - 22, Y((u.z0 + u.z1) / 2), t.ed.nudgeLeft, <ChevronLeft />, (e) => api.apply(nudgeUpright(api.design, c.id, u.index, -step(e, 1), api.profile))));
      controls.push(ctl("u-r", cx + 22, Y((u.z0 + u.z1) / 2), t.ed.nudgeRight, <ChevronRight />, (e) => api.apply(nudgeUpright(api.design, c.id, u.index, step(e, 1), api.profile))));
      controls.push(ctl("u-add", cx, Y((u.z0 + u.z1) / 2) - 34, t.ed.addColumnHere, <Plus />, () => {
        const r = addColumnAt(api.design, c.id, u.index, api.profile);
        api.apply(r.design, r.ref ? { kind: "column", ref: r.ref } : undefined);
      }));
    }
  } else if (sel.kind === "board") {
    const b = targets.boards.find((x) => x.ref.nodeId === sel.ref.nodeId && x.ref.columnId === sel.ref.columnId);
    if (b) {
      const h = b.along === "height";
      const mid = (b.from + b.to) / 2;
      const [gx, gy] = h ? [X(mid), Y(b.at)] : [X(b.at), Y(mid)];
      overlay.push(grip("b-grip", gx, gy, h ? "y" : "x", startDrag({ kind: "board", t: b }), t.ed.drag));
      const del = () => api.apply(merge(api.design, b.ref, api.profile), { kind: "compartment", ref: b.ref });
      if (h) {
        controls.push(ctl("b-del", X(b.from) - 18, gy, t.ed.delete, <Trash2 />, del));
        controls.push(ctl("b-up", X(b.to) + 18, gy - 13, t.ed.nudgeUp, <ChevronUp />, (e) => api.apply(nudge(api.design, b.ref, step(e, 1), api.profile))));
        controls.push(ctl("b-dn", X(b.to) + 18, gy + 13, t.ed.nudgeDown, <ChevronDown />, (e) => api.apply(nudge(api.design, b.ref, -step(e, 1), api.profile))));
      } else {
        controls.push(ctl("b-del", gx, Y(b.to) - 18, t.ed.delete, <Trash2 />, del));
        controls.push(ctl("b-l", gx - 13, Y(b.from) + 18, t.ed.nudgeLeft, <ChevronLeft />, (e) => api.apply(nudge(api.design, b.ref, -step(e, 1), api.profile))));
        controls.push(ctl("b-r", gx + 13, Y(b.from) + 18, t.ed.nudgeRight, <ChevronRight />, (e) => api.apply(nudge(api.design, b.ref, step(e, 1), api.profile))));
      }
    }
  } else if (sel.kind === "element") {
    const p = targets.positioned.find((x) => x.path === `${c.id}/${sel.ref.columnId}/${sel.ref.nodeId}/${sel.ref.elementId}`);
    const hole = tab === "fronts" ? undefined : holes.find((x) => x.path === `${c.id}/${sel.ref.columnId}/${sel.ref.nodeId}/${sel.ref.elementId}`);
    if (p && tab === "interior") {
      const y = Y(p.z);
      overlay.push(grip("s-grip", X((p.x1 + p.x2) / 2), y, "y", startDrag({ kind: "shelf", t: p }), t.ed.drag));
      const pitch = p.adjustable ? api.profile.construction.adjustableShelf.holePitch : 10;
      controls.push(ctl("s-del", X(p.x1) - 18, y, t.ed.delete, <Trash2 />, () => api.apply(remove(api.design, sel.ref, api.profile), { kind: "compartment", ref: { ...sel.ref, elementId: undefined } as DesignRef })));
      controls.push(ctl("s-up", X(p.x2) + 18, y - 13, t.ed.nudgeUp, <ChevronUp />, () => api.apply(nudge(api.design, sel.ref, pitch, api.profile))));
      controls.push(ctl("s-dn", X(p.x2) + 18, y + 13, t.ed.nudgeDown, <ChevronDown />, () => api.apply(nudge(api.design, sel.ref, -pitch, api.profile))));
    } else if (hole && drag?.moved) {
      // Nothing around a hole on the move.
    } else if (hole) {
      // The hole itself is the grip; around it, a chevron on each side and delete at the corner.
      const cx = X(hole.x);
      const cy = Y(hole.z);
      const rx = Math.max(8, (hole.w / 2) * s) + 18;
      const ry = Math.max(8, (hole.h / 2) * s) + 18;
      const by = (dx: number, dz: number) => (e: React.MouseEvent) => {
        const r = nudgeHole(api.design, c, hole.ref, step(e, dx), step(e, dz), api.profile);
        api.apply(r.design, r.ref && { kind: "element", ref: r.ref });
      };
      controls.push(ctl("k-l", cx - rx, cy, t.ed.nudgeLeft, <ChevronLeft />, by(-1, 0)));
      controls.push(ctl("k-r", cx + rx, cy, t.ed.nudgeRight, <ChevronRight />, by(1, 0)));
      controls.push(ctl("k-u", cx, cy - ry, t.ed.nudgeUp, <ChevronUp />, by(0, 1)));
      controls.push(ctl("k-d", cx, cy + ry, t.ed.nudgeDown, <ChevronDown />, by(0, -1)));
      controls.push(ctl("k-del", cx + rx, cy - ry, t.ed.delete, <Trash2 />, () => api.apply(remove(api.design, sel.ref, api.profile), { kind: "compartment", ref: { cabinetId: sel.ref.cabinetId, columnId: sel.ref.columnId!, nodeId: sel.ref.nodeId! } })));
    } else {
      // Drawers, backs: a delete control at the top left of the compartment.
      const o = targets.openings.find((x) => x.ref.nodeId === sel.ref.nodeId && x.ref.columnId === sel.ref.columnId);
      if (o) controls.push(ctl("e-del", X(o.x) + 14, Y(o.z + o.h) + 14, t.ed.delete, <Trash2 />, () => api.apply(remove(api.design, sel.ref, api.profile), { kind: "compartment", ref: { cabinetId: sel.ref.cabinetId, columnId: sel.ref.columnId!, nodeId: sel.ref.nodeId! } })));
    }
  } else if (sel.kind === "front" && tab === "fronts") {
    const f = g.fronts.filter((x) => selected(x.source));
    if (f.length) {
      const x0 = Math.min(...f.map((x) => x.x));
      const x1 = Math.max(...f.map((x) => x.x + x.w));
      const z0 = Math.min(...f.map((x) => x.z));
      const z1 = Math.max(...f.map((x) => x.z + x.h));
      const cx = X((x0 + x1) / 2);
      const fs = frontSlots(api.design, c, sel.ref);
      if (fs) {
        overlay.push(grip("f-top", cx, Y(z1), "y", startDrag({ kind: "span", edge: "top", ref: sel.ref }), t.ed.spanUp));
        overlay.push(grip("f-bot", cx, Y(z0), "y", startDrag({ kind: "span", edge: "bottom", ref: sel.ref }), t.ed.spanDown));
        const shift = (by: number) => {
          const first = fs.first + by;
          const last = fs.last + by;
          if (first < 0 || last >= fs.slots.length) return;
          const r = setSpan(api.design, sel.ref, first, last, api.profile);
          api.apply(r.design, r.ref ? { kind: "front", ref: r.ref } : undefined);
        };
        controls.push(ctl("f-up", X(x1) + 18, Y((z0 + z1) / 2) - 13, t.ed.nudgeUp, <ChevronUp />, () => shift(1), { disabled: fs.last >= fs.slots.length - 1 }));
        controls.push(ctl("f-dn", X(x1) + 18, Y((z0 + z1) / 2) + 13, t.ed.nudgeDown, <ChevronDown />, () => shift(-1), { disabled: fs.first <= 0 }));
      }
      controls.push(ctl("f-del", X(x0) - 18, Y((z0 + z1) / 2), t.ed.delete, <Trash2 />, () => api.apply(remove(api.design, sel.ref, api.profile), { kind: "compartment", ref: { cabinetId: sel.ref.cabinetId, columnId: sel.ref.columnId!, nodeId: sel.ref.nodeId! } })));
      controls.push(
        <span key="f-h" className="pointer-events-none absolute z-10 -translate-1/2 rounded-sm bg-card/90 px-1.5 text-2xs text-foreground shadow-xs" style={{ left: cx, top: Y(z1) + 18 }}>{fig(z1 - z0)}</span>,
      );
    }
  } else if (sel.kind === "compartment" || sel.kind === "column") {
    const col = c.columns.find((x) => x.id === sel.ref.columnId);
    const n = sel.kind === "column" ? col?.root : col && findResolved(col.root, sel.ref.nodeId!);
    if (n) {
      const props = { className: "fill-highlight/10 stroke-highlight", strokeWidth: 2, strokeDasharray: "6 4", pointerEvents: "none" } as const;
      // 2 px inside the niche; at a curve round inside, its dotted line runs along the curve.
      const e = 2 / s;
      overlay.push(hasCorners(c)
        ? <polygon key="n-out" points={insideOutline(c, n.x + e, n.z + e, n.x + n.width - e, n.z + n.height - e).map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} {...props} />
        : <rect key="n-out" x={X(n.x) + 2} y={Y(n.z + n.height) + 2} width={Math.max(0, n.width * s - 4)} height={Math.max(0, n.height * s - 4)} {...props} />);
    }
    if (sel.kind === "column" && col && !sl) {
      // The column's top edge: drag it to set the column's height; the chevrons nudge it.
      const cx = X(col.x + col.width / 2);
      const gy = Y(col.height);
      const ref = { cabinetId: c.id, columnId: col.id };
      overlay.push(grip("c-top", cx, gy, "y", startDrag({ kind: "columnTop", col }), t.keys.a.columnHeight));
      const by = (e: React.MouseEvent, sign: number) => api.apply(setColumnSize(api.design, ref, "height", Math.max(columnSizeRange(api.design, ref, "height", api.profile).min, col.height + sign * step(e, 1))));
      const ex = X(col.x + col.width) + 18;
      controls.push(ctl("c-up", ex, gy - 13, t.ed.nudgeUp, <ChevronUp />, (e) => by(e, 1), { disabled: col.height >= c.height }));
      controls.push(ctl("c-dn", ex, gy + 13, t.ed.nudgeDown, <ChevronDown />, (e) => by(e, -1)));
    }
  }

  /* Dimensions --------------------------------------------------------------------------------------------------------- */
  const dimY = Y(0) + 30;
  const dimX = X(-c.fillers.left) - 30;
  const colDimY = Y(c.height + over) - 18;
  const label = (k: string, x: number, y: number, value: number, what: string, onType: ((v: number) => void) | null, vertical = false) => (
    <button key={k} type="button" data-tip={onType ? t.ed.doubleClickToType : undefined}
      className={cn("absolute z-[5] -translate-1/2 rounded-sm bg-card/85 px-1 text-2xs text-muted-foreground tabular-nums", onType && "hover:bg-accent hover:text-foreground", vertical && "-rotate-90")}
      style={{ left: x, top: y }} aria-label={onType ? t.ed.editValue(what) : `${what} ${fig(value)}`}
      onDoubleClick={onType ? (e) => typeValue(e, value, what, onType) : undefined}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onType ? (e) => { if (e.key === "Enter") typeValue(e, value, what, onType); } : undefined}>
      {fig(value)}
    </button>
  );
  const dims: ReactNode[] = [
    label("w", (X(0) + X(c.width)) / 2, dimY + 12, c.width, t.ed.fields.width, (v) => api.changeWidth(c.id, v)),
    label("h", dimX - 10, (Y(0) + Y(c.height)) / 2, c.height, t.ed.fields.height, (v) => api.apply(setCabinetSize(api.design, c.id, "height", v)), true),
    ...c.columns.map((col) => label(`c${col.id}`, (X(col.x) + X(col.x + col.width)) / 2, colDimY - 10, col.width, t.ed.fields.clearWidth,
      c.columns.length > 1 ? (v) => api.apply(setColumnWidth(api.design, { cabinetId: c.id, columnId: col.id }, v, "last", api.profile)) : null)),
  ];
  // Columns of their own size: the height over the column's top (typed by double-click), the depth beside it. Above a
  // lower column there is room; a full-height one (selected, or only shallower) shows them just under its top.
  for (const col of sl ? [] : c.columns) {
    const ownHeight = col.height !== c.height;
    const ownDepth = col.depth !== c.depth;
    const inSel = sel.kind === "column" && sel.ref.columnId === col.id;
    if (!ownHeight && !ownDepth && !inSel) continue;
    const ref = { cabinetId: c.id, columnId: col.id };
    // One row at the column's left: the height, then the depth; the top's grip and chevrons keep the middle and right.
    const y = ownHeight ? Y(col.height) - 16 : Y(col.height) + 16;
    if (ownHeight || inSel) {
      dims.push(label(`ch${col.id}`, X(col.x) + 24, y, col.height, t.ed.fields.height, (v) => api.apply(setColumnSize(api.design, ref, "height", v))));
    }
    if (ownDepth || inSel) {
      dims.push(
        <button key={`cd${col.id}`} type="button" data-tip={t.ed.doubleClickToType}
          className="absolute z-[5] -translate-y-1/2 rounded-sm bg-card/85 px-1 text-2xs whitespace-nowrap text-muted-foreground tabular-nums hover:bg-accent hover:text-foreground"
          style={{ left: X(col.x) + (ownHeight || inSel ? 46 : 6), top: y }} aria-label={t.ed.editValue(t.ed.fields.depth)}
          onDoubleClick={(e) => typeValue(e, col.depth, t.ed.fields.depth, (v) => api.apply(setColumnSize(api.design, ref, "depth", v)))}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => { if (e.key === "Enter") typeValue(e, col.depth, t.ed.fields.depth, (v) => api.apply(setColumnSize(api.design, ref, "depth", v))); }}>
          {t.ed.fields.depthChip(fig(col.depth))}
        </button>,
      );
    }
  }
  // Niche heights: every niche with the ruler, else the selected column's.
  for (const o of targets.openings) {
    const inSel = sel.ref.columnId === o.ref.columnId && sel.kind !== "cabinet" && sel.kind !== "upright";
    if (!ruler && !inSel) continue;
    // On the Fronts tab a niche behind a front is not what is being edited, and its size would sit on the front.
    if (tab === "fronts" && o.coveredBy) continue;
    if (o.h * s < 22 || o.w * s < 40) continue;
    const canType = o.ref.nodeId !== undefined;
    dims.push(label(`n${o.path}`, X(o.x + o.w) - 22, Y(o.z + o.h / 2), o.h, t.ed.fields.clearHeight,
      canType ? (v) => api.apply(setNodeSize(api.design, o.ref, v, api.profile)) : null));
  }

  return (
    <div ref={box} className="absolute inset-0 select-none" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
      <svg width={size.w} height={size.h} role="img" aria-label={t.elevation.aria(c.width, c.height, c.columns.length)} className="absolute inset-0 text-2xs" strokeLinejoin="round">
        <defs>
          {/* Rounded corners: the washes of the niches stay inside the curves (engine: innerOutline). */}
          {hasCorners(c) && <clipPath id={`ed-inside-${c.id}`}><polygon points={innerOutline(c).map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} /></clipPath>}
          <pattern id="ed-dots" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="0.9" className="fill-dimension" />
          </pattern>
        </defs>
        <rect x={0} y={0} width={size.w} height={size.h} fill="transparent" onClick={onGroundClick} className="cursor-crosshair" />
        {behind}
        <g className={cn(interiorDim && "opacity-45")}>
          {carcass}
          {inner}
        </g>
        {/* Openings: clicking anywhere inside one opens the add popover; the pieces above take their own clicks. */}
        <g clipPath={hasCorners(c) ? `url(#ed-inside-${c.id})` : undefined}>
          {targets.openings.map((o) => (
            <rect key={o.path} x={X(o.x)} y={Y(o.z + o.h)} width={Math.max(0, o.w * s)} height={Math.max(0, o.h * s)}
              fill="transparent" className={cn("cursor-pointer", hover === o.path && "fill-primary-soft/60")} data-opening={o.path}
              onClick={onGroundClick} onPointerEnter={() => setHover(o.path)} onPointerLeave={() => setHover((h) => (h === o.path ? null : h))} />
          ))}
        </g>
        {backs}
        <g className={cn(interiorDim && "pointer-events-none opacity-45")}>{shelves}</g>
        {cutouts}
        {ghostFronts}
        {frontShapes}
        {textures.defs()}
        {add && (hasCorners(c)
          ? <polygon points={insideOutline(c, add.opening.x + 1 / s, add.opening.z + 1 / s, add.opening.x + add.opening.w - 1 / s, add.opening.z + add.opening.h - 1 / s).map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} className="fill-primary-soft/70 stroke-highlight" strokeWidth={1.5} pointerEvents="none" />
          : <rect x={X(add.opening.x) + 1} y={Y(add.opening.z + add.opening.h) + 1} width={add.opening.w * s - 2} height={add.opening.h * s - 2} className="fill-primary-soft/70 stroke-highlight" strokeWidth={1.5} pointerEvents="none" />)}
        {overlay}
        <g className="stroke-dimension" strokeWidth={1} pointerEvents="none">
          <line x1={X(0)} x2={X(c.width)} y1={dimY} y2={dimY} />
          <line x1={X(0)} x2={X(0)} y1={dimY - 5} y2={dimY + 5} />
          <line x1={X(c.width)} x2={X(c.width)} y1={dimY - 5} y2={dimY + 5} />
          <line x1={dimX} x2={dimX} y1={Y(0)} y2={Y(c.height)} />
          <line x1={dimX - 5} x2={dimX + 5} y1={Y(0)} y2={Y(0)} />
          <line x1={dimX - 5} x2={dimX + 5} y1={Y(c.height)} y2={Y(c.height)} />
          {c.columns.map((col) => (
            <g key={col.id}>
              <line x1={X(col.x)} x2={X(col.x + col.width)} y1={colDimY} y2={colDimY} />
              <line x1={X(col.x)} x2={X(col.x)} y1={colDimY - 4} y2={colDimY + 4} />
              <line x1={X(col.x + col.width)} x2={X(col.x + col.width)} y1={colDimY - 4} y2={colDimY + 4} />
            </g>
          ))}
        </g>
        {sel.kind === "cabinet" && !api.trim && !drag && <CornerGrips cabinet={c} X={X} Y={Y} s={s} />}
        {resize && !drag && (
          <GripLayer resize={resize} X={(x) => ox + (x - at.x) * s} Y={(z) => oy + (H - z + at.z) * s} s={s} width={size.w}
            onHold={(on) => setFrozen(on ? { s: liveS, ox: liveOx, oy: liveOy, H: c.height, px: c.placement?.x ?? 0, pz: c.placement?.z ?? 0 } : null)}
            drawn={(id) => id === c.id || [c.plinthId, c.fillerIds?.left, c.fillerIds?.right, c.fasciaId, c.fasciaOver?.id, c.worktop?.id, c.worktopOver?.id].includes(id)} />
        )}
      </svg>
      {dims}
      {controls}
      {sel.kind === "cabinet" && !api.trim && !api.dragging.current && (
        // Outside the dimensions, clear of their figures.
        <AddCabinetButtons cabinetId={c.id} box={{ left: dimX - 22, top: colDimY - 14, right: X(c.width + c.fillers.right), bottom: dimY + 16 }} open={api.addSide} onOpen={api.setAddSide} />
      )}
      <span key={key} className="sr-only" aria-live="polite">{key}</span>
      {live && (
        <span className="pointer-events-none absolute z-20 rounded-md bg-foreground px-2 py-1 text-xs whitespace-pre text-background tabular-nums shadow-float" style={{ left: live.x, top: live.y }}>
          {live.text}
        </span>
      )}
      <Popover open={!!add} onOpenChange={(o) => !o && setAdd(null)}>
        <PopoverAnchor asChild>
          <span className="pointer-events-none absolute size-px" style={{ left: add?.x ?? 0, top: add?.y ?? 0 }} />
        </PopoverAnchor>
        <PopoverContent side="right" align="start" sideOffset={8} collisionPadding={12} className="w-80 p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}>
          {add && <AddMenu opening={add.opening} at={add.at} u={add.u} cabinet={c} onDone={() => setAdd(null)} />}
        </PopoverContent>
      </Popover>
      {exact && <ExactInput exact={exact} onClose={() => setExact(null)} />}
    </div>
  );
}

function findResolved(root: ResolvedCabinet["columns"][number]["root"], id: string): ResolvedCabinet["columns"][number]["root"] | undefined {
  if (root.id === id) return root;
  for (const c of root.split?.children ?? []) {
    const hit = findResolved(c, id);
    if (hit) return hit;
  }
  return undefined;
}

/** The field that opens on a double-clicked dimension: Enter applies, Escape or leaving it cancels. */
function ExactInput({ exact, onClose }: { exact: Exact; onClose: () => void }) {
  const { t, intl } = useI18n();
  const [text, setText] = useState(() => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(exact.value));
  const v = parseNumber(text);
  const bad = v === undefined || Number.isNaN(v) || v <= 0;
  return (
    <div className="absolute z-30 -translate-1/2" style={{ left: exact.x, top: exact.y }}>
      <Input autoFocus aria-label={t.ed.editValue(exact.label)} value={text} inputMode="decimal" aria-invalid={bad || undefined}
        className="h-8 w-24 bg-card text-right shadow-float tabular-nums"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={onClose}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") onClose();
          if (e.key === "Enter" && !bad) {
            exact.apply(v!);
            onClose();
          }
        }} />
    </div>
  );
}
