import {
  addCabinetBeside, addColumnAt, addPlinth, copyCabinet, copyNiche, fillersOf, isCabinetBoard, joinPlinth, joinTrim, lookup, merge, mirrorCabinet, missingBoards, moveCabinet, onPlinth, pasteCabinet, pasteNiche, placeBeside,
  plinthBeside, plinthRun, putBoardBack, removeCabinet, setFiller, setFront, splitPlinth, splitTrim, templatesAt, trimBeside, trimRun, updateElement, updateNode, worktopOver,
  type Build, type CabinetSide, type Clip, type CompanyProfile, type Design, type DesignRef, type FrontKind, type PieceRef, type TemplateId, type WallTemplateId,
} from "@timbr/engine";
import {
  Blinds, ClipboardPaste, Columns2, Copy, CopyPlus, DoorOpen, Eraser, Eye, FlipHorizontal2, Focus, GripHorizontal, Link2, List, MoveHorizontal, MoveLeft, MoveRight, Package, PackagePlus, Paintbrush, PanelTop, Plus, RotateCwSquare,
  Rows3, Scissors, Settings2, Shirt, SquareStack, Trash2, Undo2, type LucideIcon,
} from "lucide-react";
import type { Messages } from "../../i18n";
import { addItems, type AddGroup } from "../editor/add-items";
import { GRAIN_FRONTS, type GrainTarget } from "../editor/grain";
import type { OpeningTarget } from "../editor/hits";
import { cabinetSelection, type Selection } from "../editor/selection";
import { sub, type MenuEntry, type MenuItem, type MenuSpec } from "./types";

/** What a right click landed on in Design: a niche, a piece of the unit or of a cabinet, a cabinet, or nothing. */
export type DesignHit =
  | { kind: "empty" }
  | { kind: "cabinet"; cabinetId: string }
  | { kind: "niche"; opening: OpeningTarget; at: number; u: number; board?: PieceRef | undefined }
  | { kind: "trim"; id: string; piece?: PieceRef | undefined }
  | { kind: "piece"; selection: Selection; piece?: PieceRef | undefined; niche?: { opening: OpeningTarget; at: number; u: number } | undefined };

export interface DesignMenuContext {
  t: Messages;
  design: Design;
  profile: CompanyProfile;
  build: Build;
  /** The whole unit is shown (not one cabinet alone). */
  whole: boolean;
  hasGlass: boolean;
  clip: Clip | null;
  /** The command of a key of the step, run on the selection; null when it is not there now. */
  command: (id: string) => MenuItem | null;
  titleOf: (s: Selection) => string;
  /** What the grain and the texture act on for this piece. */
  target: GrainTarget | null;
  texture: { own: boolean } | null;
  apply: (next: Design, select?: Selection) => void;
  selectTrim: (id: string | null) => void;
  removeTrim: (id: string) => void;
  showCabinet: (id: string | null) => void;
  /** Shows a line in the parts list; null without one (a narrow window). */
  showPart: ((partId: string) => void) | null;
  openHandles: () => void;
  groupTexture: (pieces: readonly PieceRef[]) => void;
  copied: (c: Clip, what: string) => void;
}

const KINDS: readonly FrontKind[] = ["hinged_left", "hinged_right", "double", "lift_up", "drop_down", "panel"];
const GROUP_ICON: Record<AddGroup["id"], LucideIcon> = { shelves: Rows3, drawers: GripHorizontal, hanging: Shirt, dividers: Columns2, doors: DoorOpen, flaps: Blinds, back: SquareStack, cutouts: SquareStack };
/** A filler's width to start with, mm. */
const FILLER = 50;

export function designMenu(c: DesignMenuContext, hit: DesignHit): MenuSpec {
  switch (hit.kind) {
    case "empty": return emptyMenu(c);
    case "cabinet": return { label: cabinetName(c, hit.cabinetId), items: cabinetLines(c, hit.cabinetId) };
    case "niche": return nicheMenu(c, hit);
    case "trim": return trimMenu(c, hit);
    case "piece": return pieceMenu(c, hit);
  }
}

const cabinetName = (c: DesignMenuContext, id: string) => {
  const i = c.design.cabinets.findIndex((x) => x.id === id);
  return c.t.editor.cabinetOption(i + 1, c.design.cabinets[i]?.name || id);
};
const withCommand = (c: DesignMenuContext, id: string, more: Partial<MenuItem> = {}): MenuItem | null => {
  const k = c.command(id);
  return k && { ...k, ...more };
};
const inCabinet = (c: DesignMenuContext, id: string): MenuEntry[] => ["-", sub("cabinet", c.t.cm.cabinet(cabinetName(c, id)), cabinetLines(c, id), { icon: Package })];

/* Cabinet ------------------------------------------------------------------------------------------------------------ */

function addLines(c: DesignMenuContext, id: string, side: CabinetSide): MenuEntry[] {
  const { t, design, build, profile } = c;
  return templatesAt(placeBeside(design, build.cabinets, profile, id, side)).map((kind) => ({
    id: `add.${side}.${kind}`, label: kind in t.cm.wall ? t.cm.wall[kind as WallTemplateId] : t.editor.templates[kind as TemplateId],
    run: () => {
      const r = addCabinetBeside(design, build.cabinets, profile, id, side, kind, kind in t.cm.wall ? t.cm.wallUnit : undefined, { glass: c.hasGlass });
      if (r.ref) c.apply(r.design, cabinetSelection(r.ref.cabinetId));
    },
  }));
}

function addCabinetLines(c: DesignMenuContext, id: string): MenuEntry[] {
  const m = c.t.cm;
  return (["left", "right", "above"] as const).map((side) => {
    const place = placeBeside(c.design, c.build.cabinets, c.profile, id, side);
    return sub(`add.${side}`, m.side[side], addLines(c, id, side), "refused" in place ? { reason: m.refused[place.refused] } : {});
  });
}

function cabinetLines(c: DesignMenuContext, id: string): MenuEntry[] {
  const { t, design, build, profile, apply } = c;
  const m = t.cm;
  const resolved = build.cabinets.find((x) => x.id === id);
  const edit = (next: Design, select?: Selection) => next !== design && apply(next, select);
  const fillers = fillersOf(design, id);
  const filler = (side: "left" | "right"): MenuEntry => fillers[side] === 0 && {
    id: `filler.${side}`, label: side === "left" ? m.fillerLeft : m.fillerRight,
    run: () => {
      const next = setFiller(design, id, side, FILLER);
      edit(next);
      const made = next.trims?.find((x) => x.kind === "filler" && x.cabinet === id && x.side === side);
      if (made) c.selectTrim(made.id);
    },
  };
  const missing = resolved ? missingBoards(resolved) : [];
  const boardName = (b: string) => {
    const [, kind, n] = /^(\D+)(\d*)$/.exec(b)!;
    const name = t.ed.menu.boards[kind as keyof typeof t.ed.menu.boards];
    return n ? `${name} · ${t.ed.kinds.column(Number(n) + 1)}` : name;
  };
  const move = (step: -1 | 1, label: string, icon: LucideIcon): MenuEntry => {
    const next = moveCabinet(design, id, step);
    return next !== design && { id: `move${step}`, label, icon, run: () => apply(next, cabinetSelection(id)) };
  };
  const copy = copyCabinet(design, id);
  const last = design.cabinets.length < 2;
  return [
    sub("add", m.addCabinet, addCabinetLines(c, id), { icon: PackagePlus }),
    sub("addTo", m.add, [
      { id: "column", label: t.ed.fields.addColumn, run: () => {
        const cab = design.cabinets.find((x) => x.id === id)!;
        const r = addColumnAt(design, id, cab.columns.length - 1, profile);
        edit(r.design, r.ref ? { kind: "column", ref: r.ref } : undefined);
      } },
      !worktopOver(design, id) && withCommand(c, "trim.worktop", { label: t.ed.unit.worktop }),
      !resolved?.fasciaOver && withCommand(c, "trim.fascia", { label: t.ed.unit.fascia }),
      !!resolved && onPlinth(resolved) && !resolved.plinthId && { id: "plinth", label: t.ed.unit.plinth, run: () => {
        const r = addPlinth(design, build.cabinets, id);
        edit(r.design);
        if (r.id) c.selectTrim(r.id);
      } },
      filler("left"), filler("right"),
      missing.length > 0 && "-",
      ...missing.map((b): MenuItem => ({ id: `back.${b}`, label: m.putBack(boardName(b)), run: () => edit(putBoardBack(design, id, b)) })),
    ], { icon: Plus }),
    "-",
    withCommand(c, "duplicate", { icon: CopyPlus }),
    { id: "mirror", label: t.ed.options.mirror, icon: FlipHorizontal2, run: () => edit(mirrorCabinet(design, id, profile)) },
    move(-1, m.moveLeft, MoveLeft), move(1, m.moveRight, MoveRight),
    design.cabinets.length > 1 && (c.whole
      ? { id: "alone", label: m.alone, icon: Focus, run: () => c.showCabinet(id) }
      : { id: "whole", label: t.project.wholeUnit, icon: Eye, run: () => c.showCabinet(null) }),
    sub("settings", m.settings, ["dimensions", "top", "base", "options", "hardware", "colours", "handles"].map((p) => c.command(`panel.${p}`)), { icon: Settings2 }),
    "-",
    copy && { id: "copyCabinet", label: m.copyCabinet, icon: Copy, run: () => c.copied(copy, cabinetName(c, id)) },
    c.clip?.kind === "cabinet" && pasteCabinetLine(c, id, c.clip),
    { id: "deleteCabinet", label: t.ed.menu.deleteCabinet, icon: Trash2, ...(last ? { reason: t.ed.menu.lastCabinet } : {}), run: () => {
      const r = removeCabinet(design, id, profile);
      if (r) apply(r.design, cabinetSelection(r.next));
    } },
  ];
}

function pasteCabinetLine(c: DesignMenuContext, id: string, clip: Extract<Clip, { kind: "cabinet" }>): MenuItem {
  const r = pasteCabinet(c.design, c.build.cabinets, c.profile, id, clip);
  return {
    id: "pasteCabinet", label: c.t.cm.pasteCabinet, icon: ClipboardPaste, ...(r.refused ? { reason: c.t.cm.refused[r.refused] } : {}),
    run: () => r.ref && c.apply(r.design, cabinetSelection(r.ref.cabinetId)),
  };
}

/* Niche -------------------------------------------------------------------------------------------------------------- */

function nicheLines(c: DesignMenuContext, { opening, at, u }: { opening: OpeningTarget; at: number; u: number }): MenuEntry[] {
  const { t, design, build, profile, apply } = c;
  const m = t.cm;
  const ref = opening.ref;
  const node = lookup(design, ref).hit;
  const thickness = build.cabinets.find((x) => x.id === ref.cabinetId)?.thickness ?? 19;
  const groups = addItems({ design, profile, opening, at, u, thickness, hasGlass: c.hasGlass, t });
  const group = (id: AddGroup["id"], label: string, reason?: string): MenuEntry => {
    const g = [...groups.interior, ...groups.fronts, ...groups.back].find((x) => x.id === id)!;
    return sub(`add.${id}`, label, g.items.map((it) => ({ id: it.key, label: it.label, reason: it.disabled, run: () => {
      const r = it.run();
      if (r) apply(r.design, r.select);
    } })), { icon: GROUP_ICON[id], ...(reason ? { reason } : {}) });
  };
  const covered = opening.coveredBy ? t.ed.add.hasFront : undefined;
  // With the next one, else with the one before.
  const merged = (() => {
    const p = node?.parent?.split?.children;
    if (!p) return null;
    const first = node.index < p.length - 1 ? ref : { ...ref, nodeId: p[node.index - 1]!.id };
    const next = merge(design, first, profile);
    return next === design ? null : { next, at: { kind: "compartment", ref: first } as Selection };
  })();
  const copy = copyNiche(design, ref, profile);
  const own = node?.node;
  const paste = c.clip?.kind === "niche" ? pasteNiche(design, ref, c.clip, profile) : null;
  const columns = design.cabinets.find((x) => x.id === ref.cabinetId)?.columns.length ?? 1;
  return [
    group("shelves", m.addShelf), group("drawers", m.addDrawers), group("hanging", m.addRail),
    group("doors", m.addDoor, covered), group("flaps", m.addFlap, covered),
    group("back", m.addBack), group("cutouts", m.addHole),
    "-",
    withCommand(c, "divideAcross", { icon: Columns2 }), withCommand(c, "divideHeight", { icon: Rows3 }),
    merged && { id: "merge", label: m.merge, icon: Link2, run: () => apply(merged.next, merged.at) },
    columns > 1 && withCommand(c, "equalise", { icon: MoveHorizontal }),
    "-",
    copy && { id: "copyNiche", label: m.copyNiche, icon: Copy, run: () => c.copied(copy, t.ed.kinds.compartment) },
    paste && { id: "pasteNiche", label: m.pasteNiche, icon: ClipboardPaste, ...(paste === design ? { reason: m.noRoom } : {}), run: () => apply(paste, { kind: "compartment", ref }) },
    !!own?.elements?.length && { id: "empty", label: m.emptyNiche, icon: Eraser, run: () => apply(updateNode(design, ref, { elements: undefined }), { kind: "compartment", ref }) },
  ];
}

function nicheMenu(c: DesignMenuContext, hit: Extract<DesignHit, { kind: "niche" }>): MenuSpec {
  return {
    label: c.t.ed.kinds.compartment,
    items: [
      ...nicheLines(c, hit),
      hit.board && "-",
      hit.board && sub("board", c.t.cm.thisBoard(c.t.role[hit.board.role]), boardLines(c, hit.board), { icon: PanelTop }),
      ...(hit.board ? inCabinet(c, hit.opening.ref.cabinetId).slice(1) : inCabinet(c, hit.opening.ref.cabinetId)),
    ],
  };
}

/* Pieces ------------------------------------------------------------------------------------------------------------- */

function finishLines(c: DesignMenuContext): MenuEntry[] {
  const { t, target } = c;
  if (!target) return [];
  return [
    withCommand(c, "turnGrain", { icon: RotateCwSquare, ...(target.turnable ? {} : { reason: t.ed.grain.fixed }) }),
    GRAIN_FRONTS.has(target.line.role) && withCommand(c, "turnFronts"),
    !!c.texture && withCommand(c, "pieceTexture", { icon: Paintbrush, label: t.cm.texture }),
    !!c.texture?.own && { id: "groupTexture", label: t.ed.piece.group, icon: Undo2, run: () => c.groupTexture(target.pieces) },
    !!c.showPart && { id: "part", label: t.cm.inParts, icon: List, run: () => c.showPart!(target.line.id) },
  ];
}

/** The back or another board of the cabinet, under the niche that was pointed at. */
function boardLines(c: DesignMenuContext, piece: PieceRef): MenuEntry[] {
  return [...finishLines(c), "-", isCabinetBoard(piece.source) && withCommand(c, "remove", { icon: Trash2 })];
}

function frontLines(c: DesignMenuContext, ref: DesignRef): MenuEntry[] {
  const { t, design } = c;
  const front = lookup(design, ref).hit?.node.front;
  if (!front) return [];
  return [
    sub("frontKind", t.cm.frontKind, KINDS.map((kind) => ({ id: kind, label: t.ed.doorKinds[kind], checked: kind === front.kind, run: () => {
      const next = setFront(design, ref, { ...front, kind });
      if (kind !== front.kind && next !== design) c.apply(next);
    } })), { icon: DoorOpen }),
    { id: "handle", label: t.cm.handle, icon: GripHorizontal, run: c.openHandles },
    "-",
  ];
}

function elementLines(c: DesignMenuContext, ref: DesignRef): MenuEntry[] {
  const { t, design } = c;
  const el = lookup(design, ref).element;
  const f = t.ed.fields;
  const set = (patch: Record<string, unknown>) => () => c.apply(updateElement(design, ref, patch));
  if (el?.type === "shelf" && !el.glass) {
    const fixed = el.mount === "fixed";
    return [
      { id: "adjustable", label: f.adjustable, checked: !fixed, run: set({ mount: undefined }) },
      { id: "fixed", label: f.fixed, checked: fixed, run: set({ mount: "fixed" }) },
      "-",
    ];
  }
  if (el?.type === "drawers") {
    const count = el.count ?? 1;
    return [
      sub("count", f.count, [1, 2, 3, 4, 5, 6].map((n) => ({ id: `count${n}`, label: t.ed.add.drawerCount(n), checked: n === count, run: set({ count: n }) })), { icon: GripHorizontal }),
      { id: "handle", label: t.cm.handle, icon: GripHorizontal, run: c.openHandles },
      "-",
    ];
  }
  return [];
}

function pieceMenu(c: DesignMenuContext, hit: Extract<DesignHit, { kind: "piece" }>): MenuSpec {
  const { t } = c;
  const s = hit.selection;
  const board = hit.piece && isCabinetBoard(hit.piece.source);
  return {
    label: hit.piece && (board || s.kind === "cabinet") ? t.role[hit.piece.role] : c.titleOf(s),
    items: [
      ...(s.kind === "front" ? frontLines(c, s.ref) : s.kind === "element" ? elementLines(c, s.ref) : []),
      ...finishLines(c),
      "-",
      withCommand(c, "remove", { icon: Trash2 }),
      ...(hit.niche ? ["-" as const, sub("niche", t.ed.kinds.compartment, nicheLines(c, hit.niche), { icon: SquareStack })] : []),
      ...(hit.niche ? inCabinet(c, s.ref.cabinetId).slice(1) : inCabinet(c, s.ref.cabinetId)),
    ],
  };
}

/** A piece of the unit: no cabinet owns it. */
function trimMenu(c: DesignMenuContext, hit: Extract<DesignHit, { kind: "trim" }>): MenuSpec {
  const { t, design, build, apply } = c;
  const u = t.ed.unit;
  const trim = design.trims?.find((x) => x.id === hit.id);
  const run = trim ? trimRun(design, trim) : plinthRun(design, build.cabinets, hit.id);
  const cut = (after: string) => {
    if (trim) return apply(splitTrim(design, hit.id, after));
    const r = splitPlinth(design, build.cabinets, hit.id, after);
    apply(r.design);
    c.selectTrim(r.id);
  };
  const joins = trim ? trimBeside(design, trim) !== null : plinthBeside(design, build.cabinets, hit.id) !== null;
  return {
    label: trim ? u[trim.kind] : u.plinth,
    items: [
      !!run && sub("cut", u.cut, run.options.slice(run.options.indexOf(run.from), run.options.indexOf(run.to)).map((id) => ({ id: `cut.${id}`, label: cabinetName(c, id), run: () => cut(id) })), { icon: Scissors }),
      joins && { id: "join", label: u.join, icon: Link2, run: () => {
        if (trim) return apply(joinTrim(design, hit.id));
        const r = joinPlinth(design, build.cabinets, hit.id);
        apply(r.design);
        c.selectTrim(r.id);
      } },
      "-",
      ...finishLines(c),
      "-",
      withCommand(c, "remove", { icon: Trash2, run: () => c.removeTrim(hit.id) }),
    ],
  };
}

/* Empty space -------------------------------------------------------------------------------------------------------- */

function emptyMenu(c: DesignMenuContext): MenuSpec {
  const { t, design } = c;
  const end = [...design.cabinets].reverse().find((x) => !(x.placement?.z ?? 0)) ?? design.cabinets[design.cabinets.length - 1]!;
  return {
    label: t.cm.unit,
    items: [
      sub("addEnd", t.cm.addAtEnd, addLines(c, end.id, "right"), { icon: PackagePlus }),
      c.clip?.kind === "cabinet" && pasteCabinetLine(c, end.id, c.clip),
      "-",
      sub("view", t.cm.view, ["3d.front", "3d.side", "3d.top", "3d.threeQuarter"].map(c.command), { icon: Eye }),
      c.command("3d.fit"), c.command("3d.open"), c.command("3d.hideFronts"), c.command("3d.dimensions"),
      !c.whole && design.cabinets.length > 1 && { id: "whole", label: t.project.wholeUnit, run: () => c.showCabinet(null) },
      "-",
      c.command("undo"), c.command("redo"),
    ],
  };
}
