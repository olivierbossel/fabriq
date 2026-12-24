import { canTurn, isTurned, turnPart } from "./grain.ts";
import { unitSource } from "./trims.ts";
import { edgesFor, withPieceEdges, type EdgeCases } from "./edging.ts";
import { pieceKey } from "./pieces.ts";
import type { EngineMessage } from "./messages.ts";
import { columnRuns, runBack, uprightOf } from "./carcass.ts";
import { cabinetNodes, type ResolvedCabinet, type ResolvedFront, type ResolvedHandle, type ResolvedNode, type ResolvedShelf } from "./normalize.ts";
import { HARDWARE_ORDER, PART_ROLES, type HardwareLine, type AngledCut, type PartEdges, type PartLine, type PartOperations, type PartRole, type RawPart } from "./parts.ts";
import type { Board, CompanyProfile, Construction, Hardware } from "./profile.ts";
import type { HardwareChoices } from "./design.ts";
import { hardwareOf, STANDARD_HARDWARE, type HardwareRole } from "./hardware-catalog.ts";
import { connectorBores, machiningOf } from "./drilling.ts";
import { round1 } from "./units.ts";
import { carcassPiece, type CarcassKind } from "./board-thickness.ts";
import { ceilingAt, leafEdges, leafHingeHeight, radians, slopeCut, slopedBackEdges, slopeOf, topAt } from "./slope.ts";
import { CABINET_CORNERS, type CabinetCorner } from "./design.ts";
import { bentWall, bentWalls, boardCuts, depthCorner, depthCornerSource, DEPTH_CORNERS, depthPiece, postBox, postedFront, postSource, shelfPinHoles, sideRounded, wallBoardOf, wallRadii, WALL_BOARD, type CornerCuts } from "./depth-corners.ts";
import { backRounded, bendLength, cornerSource, isLeft, isTop, kerfStrips, leafRounded, roundedOf, stripGeometry, type KerfStrip } from "./corners.ts";

/**
 * Operation counts, per piece. They follow the placed operations of machining.ts (a test checks that every piece's
 * operations give these counts): shelf pins front and rear rows on both boards of an opening, the profile's plate holes
 * per hinge, the slide's mounting holes, one or two holes per handle, four fixing holes per drawer front with a box,
 * and per connector a bolt bore plus its dowels on the face part and a cam housing, an edge bore and the dowels' edge
 * bores on the end part.
 */
const PINS_PER_SHELF = 4;
const FRONT_FIXING_HOLES = 4;
const PANEL_CLIPS = 4;

export interface DerivedCabinet {
  parts: RawPart[];
  /** `role`: what the item does; `rule`: the quantity the workshop's rule gives when the design sets another. */
  hardware: Array<{ cabinetId: string; hardwareId: string; quantity: number; source: string; role?: HardwareRole; rule?: number }>;
}

const ops = (o: Partial<PartOperations> = {}): PartOperations => ({ holes: 0, hingeCups: 0, grooves: 0, ...o });

/**
 * How a piece of the unit `length` long is cut: in one, or in `count` equal lengths joined on site when it is longer
 * than its board's sheet (after trim, turned when the board has no grain) or a machine that handles it takes. `turned`:
 * its grain runs across it, so it lies across the sheet.
 */
export function joinedLengths(profile: CompanyProfile, board: Board, length: number, turned = false): { count: number; length: number } {
  const L = board.sheetLength - 2 * board.sheetTrim;
  const W = board.sheetWidth - 2 * board.sheetTrim;
  const machines = profile.machines.filter((m) => m.kind !== "assembly" && m.kind !== "other" && m.maxPartLength !== undefined).map((m) => m.maxPartLength!);
  const max = Math.min(turned ? W : board.grain ? L : Math.max(L, W), ...machines);
  if (!(max > 0) || length <= max) return { count: 1, length };
  const count = Math.ceil(length / max);
  return { count, length: Math.floor((length / count) * 10) / 10 };
}

function boardOf(profile: CompanyProfile, id: string): Board {
  const b = profile.boards.find((x) => x.id === id);
  if (!b) throw new Error(`board ${id} missing after validation`);
  return b;
}

/** Number of hinges for a door leaf: first table row whose max height covers the leaf, else the last row. */
export function hingeCount(profile: CompanyProfile, leafHeight: number): number {
  const table = profile.construction.hingeTable;
  const row = table.find((r) => leafHeight <= r.maxDoorHeight) ?? table[table.length - 1];
  return row?.count ?? 0;
}

/**
 * Hinges per leaf of a door or flap: `rule` from the workshop's table on the hinge edge's length, plus
 * `hingeWidthExtra` for a door leaf wider than its limit; `count` the design's own count when it gives one.
 */
export function leafHinges(profile: CompanyProfile, f: Pick<ResolvedFront, "hinges">, edgeLength: number, leafWidth: number, flap: boolean): { count: number; rule: number } {
  const extra = profile.construction.hingeWidthExtra;
  const rule = hingeCount(profile, edgeLength) + (!flap && extra && leafWidth > extra.over ? extra.add : 0);
  return { count: f.hinges?.count ?? rule, rule };
}

/**
 * Longest slide that fits in `available` mm, or undefined. With a runner type, slides of that type first. With a slide
 * model (`slideId`), the slides of its series (the workshop's and the standard catalog's); else the workshop's slides.
 */
export function selectSlide(profile: CompanyProfile, available: number, runner?: Hardware["runner"], slideId?: string): Hardware | undefined {
  const chosen = hardwareOf(profile, slideId);
  const pool = chosen?.series
    ? [...profile.hardware, ...STANDARD_HARDWARE.filter((h) => !profile.hardware.some((o) => o.id === h.id))].filter((h) => h.series === chosen.series && h.brand === chosen.brand)
    : chosen ? [chosen] : profile.hardware;
  const fitting = pool
    .filter((h) => h.kind === "slide" && h.slideLength !== undefined && h.slideLength <= available)
    .sort((a, b) => (b.slideLength ?? 0) - (a.slideLength ?? 0) || a.id.localeCompare(b.id));
  return (runner ? fitting.find((h) => h.runner === runner) : undefined) ?? fitting[0];
}

/** Holes a handle puts through its front: two for a bar (hole spacing), one for a knob, none for push or nothing. */
export function handleHoleCount(profile: CompanyProfile, h: ResolvedHandle): number {
  if ((h.kind !== "model" && h.kind !== "predrill") || !h.hardwareId) return 0;
  const item = hardwareOf(profile, h.hardwareId);
  return item ? (item.holeSpacing ? 2 : 1) : 0;
}

/** The fitting of the profile that a piece needs, by key of `construction.fittings`. */
export type FittingKey = keyof NonNullable<Construction["fittings"]>;

/**
 * Hinge hardware of a front: the front's own model, else the model the design chooses for its role (glass doors and
 * wide openings have their own roles), else the workshop's fitting, falling back to the standard hinge.
 */
export function hingeOf(c: Construction, f: Pick<ResolvedFront, "glass" | "opening"> & Partial<Pick<ResolvedFront, "hinges">>, choices?: HardwareChoices): { id: string; fitting?: FittingKey; missing: boolean } {
  if (f.hinges?.hardwareId) return { id: f.hinges.hardwareId, missing: false };
  const key: FittingKey | undefined = f.glass ? "glassHinge" : f.opening === "wide" ? "wideHinge" : undefined;
  const chosen = choices?.[key ?? "hinge"];
  if (chosen) return key ? { id: chosen, fitting: key, missing: false } : { id: chosen, missing: false };
  if (!key) return { id: c.hingeId, missing: false };
  const id = c.fittings?.[key];
  return id ? { id, fitting: key, missing: false } : { id: c.hingeId, fitting: key, missing: true };
}

/** The role of each fitting key. */
const FITTING_ROLE: Record<FittingKey | "foot", HardwareRole> = {
  rail: "rail", railFoldDown: "railFoldDown", railPullOut: "railPullOut", liftUpStay: "liftUp", dropDownStay: "dropDown",
  pushLatch: "pushLatch", glassHinge: "glassHinge", wideHinge: "wideHinge", panelClip: "panelClip", wallHanger: "wallHanger", foot: "foot",
};

/** Hangers of a cabinet hung on the wall, when the design gives no count. */
export const WALL_HANGERS = 2;
/** Feet under a cabinet on feet, when the design gives no count: 4, and 2 more per extra column. */
export const feetRule = (columns: number) => 4 + 2 * (columns - 1);

/** Turn one resolved cabinet into raw parts and hardware, applying the workshop's construction standards. */
export function deriveCabinet(cab: ResolvedCabinet, profile: CompanyProfile, messages: EngineMessage[]): DerivedCabinet {
  const c = profile.construction;
  const t = cab.thickness;
  const carcass = boardOf(profile, cab.carcassBoardId);
  // The sides, top, bottom and uprights: the carcass board, each at its own thickness (board-thickness.ts).
  const pieceBoard = (kind: CarcassKind) => {
    const p = carcassPiece(cab, kind);
    return p.boardId === carcass.id && p.thickness === carcass.thickness ? carcass : boardOf(profile, p.boardId);
  };
  const sideBoard = pieceBoard("side");
  const topBoard = pieceBoard("top");
  const bottomBoard_ = pieceBoard("bottom");
  const uprightBoard = pieceBoard("upright");
  const tt = topBoard.thickness;
  const tb = bottomBoard_.thickness;
  const tu = uprightBoard.thickness;
  const back = boardOf(profile, cab.back.boardId);
  const bottomBoard = boardOf(profile, c.drawerBottomBoardId);
  const cpj = c.connectorsPerJoint;
  const mach = machiningOf(profile);
  const per = connectorBores(mach);
  const parts: RawPart[] = [];
  const hardware: DerivedCabinet["hardware"] = [];
  const hw = (hardwareId: string | undefined, quantity: number, source: string, role?: HardwareRole, rule?: number) => {
    if (!hardwareId || quantity <= 0) return;
    const line: DerivedCabinet["hardware"][number] = { cabinetId: cab.id, hardwareId, quantity, source };
    if (role) line.role = role;
    if (rule !== undefined && rule !== quantity) line.rule = rule;
    hardware.push(line);
  };
  const choices = cab.hardware;
  /** A fitting: the model given (`id`), else the design's for its role, else the workshop's. */
  const fitting = (key: FittingKey | "foot", quantity: number, source: string, id?: string, rule?: number) => {
    const role = FITTING_ROLE[key];
    const model = id ?? choices?.[role] ?? (key === "foot" ? c.footId : c.fittings?.[key]);
    if (model) hw(model, quantity, source, role, rule);
    else messages.push({ code: "fitting_not_set", level: "info", cabinetId: cab.id, path: source, params: { fitting: key } });
  };
  /** Holes and cut-outs of carcass boards, by part source, added when the parts are emitted at the end. */
  const holes = new Map<string, number>();
  const cuts = new Map<string, number>();
  const add = (map: Map<string, number>, source: string | null, n: number) => {
    // A kerf-bent piece is drilled by hand once bent: it takes no holes or cut-outs in the program.
    if (source && n && !stripOf.has(source) && !bent.has(source)) map.set(source, (map.get(source) ?? 0) + n);
  };
  const boards: Array<Omit<RawPart, "cabinetId" | "thickness" | "grain" | "boardId"> & { board: Board; shape?: Partial<Pick<RawPart, "bends" | "rounded" | "curve" | "cornerCuts">> }> = [];
  /** Boards taken out of the carcass: no part, no joint to them. */
  const gone = new Set(cab.removed);
  /** What a shaped piece carries besides angled cuts: its bends, rounded corners or curve (corners.ts). */
  type Shape = Partial<Pick<RawPart, "bends" | "rounded" | "curve" | "cornerCuts">>;
  const part = (role: PartRole, board: Board, length: number, width: number, edges: PartEdges, operations: PartOperations, source: string, cuts?: AngledCut[], shape?: Shape) => {
    if (gone.has(source)) return;
    const p: RawPart = {
      cabinetId: cab.id, role, boardId: board.id,
      length: round1(length), width: round1(width), thickness: board.thickness,
      grain: board.grain ? "length" : "none", edges: withPieceEdges(edges, cab.edges?.[pieceKey({ source, role })], profile), operations, source,
    };
    if (cuts?.length) p.cuts = cuts;
    if (shape?.bends) p.bends = shape.bends;
    if (shape?.rounded) p.rounded = shape.rounded;
    if (shape?.curve) p.curve = shape.curve;
    if (shape?.cornerCuts) p.cornerCuts = shape.cornerCuts;
    // A turned piece keeps its length along the sheet even on a board without grain: the decor on it has a direction.
    parts.push(isTurned(cab.turned, p) && canTurn(p, board.kind) ? { ...turnPart(p), grain: "length" } : p);
  };
  /** A carcass board: its holes and cut-outs are completed from the maps when all joints are known. */
  const board = (role: PartRole, b: Board, length: number, width: number, edges: PartEdges, operations: PartOperations, source: string, cuts?: AngledCut[], shape?: Shape) => {
    boards.push({ role, board: b, length, width, edges, operations, source, ...(cuts?.length ? { cuts } : {}), ...(shape ? { shape } : {}) });
  };
  // Rounded corners (corners.ts): the boards that meet in one are glued or bent there, not drilled; the boards joined by
  // kerf-bent corners are one flat piece, named after its top (else its bottom), assembled by hand.
  const corners = cab.corners ?? {};
  const rc = (c: CabinetCorner) => corners[c]?.radius ?? 0;
  const strips = kerfStrips(cab);
  const stripOf = new Map<string, KerfStrip>(strips.flatMap((s) => s.boards.map((b): [string, KerfStrip] => [`${cab.id}/${b}`, s])));
  // Rounded corners in the depth (depth-corners.ts): the kerf-bent walls, and the cuts of the boards the curves reach.
  const bent = new Set(bentWalls(cab).map((w) => `${cab.id}/${WALL_BOARD[w]}`));
  const wall = { left: wallRadii(cab, "left"), right: wallRadii(cab, "right"), top: wallRadii(cab, "top"), bottom: wallRadii(cab, "bottom") };
  const depthOf = (w: keyof typeof wall, depth: number) => depth - wall[w].front - wall[w].back;
  /** A lying board (from `x`) or a standing one (from `z`), `length` by `width`, its front edge at `y`: its cuts. */
  const cutsAt = (axis: "x" | "z", from: number, length: number, y: number, width: number, node?: ResolvedNode, clear = 0): Shape | undefined => {
    const cornerCuts: CornerCuts | undefined = boardCuts(cab, axis, [from, from + length], [y, y + width], node && postedFront(cab, node), clear);
    return cornerCuts ? { cornerCuts } : undefined;
  };
  /** The front edge of a wall that curves into the front is inside the curve: no band. */
  const wallEdges = (w: keyof typeof wall, edges: PartEdges): PartEdges => ({ ...edges, ...(wall[w].front ? { length1: null } : {}), ...(wall[w].back ? { length2: null } : {}) });
  const pair = (a: string, b: string) => [a, b].sort().join("|");
  const roundPairs = new Set(CABINET_CORNERS.filter((c) => corners[c]).map((c) => pair(`${cab.id}/${isTop(c) ? "top" : "bottom"}`, `${cab.id}/${isLeft(c) ? "sideL" : "sideR"}`)));
  let cornerJoints = 0;
  // A sloped top (slope.ts): the boards it reaches are cut along it, and its joints are not drilled.
  const g = slopeOf(cab);
  const topSource = `${cab.id}/top`;
  const cut = (c: AngledCut | null): AngledCut[] | undefined => (c ? [c] : undefined);
  /** A board standing front to back whose top end meets the slope between x0 and x1, from `z` up: its length and cut. */
  const bevelled = (x0: number, x1: number, z: number, top: (x: number) => number): { length: number; cuts?: AngledCut[] } => {
    const a = top(x0) - z;
    const b = top(x1) - z;
    const c = cut(slopeCut("bevel", "end", g!.angle, Math.max(a, b), Math.min(a, b)));
    return c ? { length: Math.max(a, b), cuts: c } : { length: Math.max(a, b) };
  };
  let joints = 0;
  let angledJoints = 0;
  /** A connector joint: bolts in the face of `face`, cams in the end of `end`. */
  const joint = (face: string | null, end: string | null) => {
    if (!face || !end || gone.has(face) || gone.has(end)) return;
    if (roundPairs.has(pair(face, end)) || stripOf.has(face) || stripOf.has(end) || bent.has(face) || bent.has(end)) {
      cornerJoints++;
      return;
    }
    // Joints at a sloped top meet at an angle: assembled by hand (dowels, screws), not drilled.
    if (g && (face === topSource || end === topSource)) {
      angledJoints++;
      return;
    }
    add(holes, face, cpj * per.face);
    add(holes, end, cpj * per.end);
    joints++;
  };
  /** The edges of a piece of kind `role` (edging.ts): its kind's rule, and the back edge too on double-sided cabinets. */
  const edgesOf = (role: PartRole, cases: EdgeCases = {}): PartEdges => edgesFor(role, profile, { doubleSided: cab.doubleSided, ...cases });

  const n = cab.columns.length;
  const id = cab.id;
  // Columns of the same size form runs; one run is the whole cabinet (carcass.ts).
  const runs = columnRuns(cab);
  if (cab.top.kind === "on") {
    joint(`${id}/top`, `${id}/sideL`);
    joint(`${id}/top`, `${id}/sideR`);
  }
  for (const r of runs) {
    // Top and bottom between the boards left and right of the run (sides, or step uprights between runs).
    if (cab.top.kind !== "on") {
      joint(r.left, r.top);
      joint(r.right, r.top);
    }
    joint(r.left, r.bottom);
    joint(r.right, r.bottom);
    for (let i = r.first + 1; i <= r.last; i++) {
      joint(r.top, `${id}/upright${i}`);
      joint(r.bottom, `${id}/upright${i}`);
    }
  }

  const nodes = cabinetNodes(cab);
  // Cut-outs first, so that every board knows its count.
  for (const node of nodes) {
    for (const e of node.elements) {
      if (e.type !== "cutout") continue;
      if (e.panelSource) add(cuts, e.panelSource, 1);
      else messages.push({ code: "cutout_no_panel", level: "warning", cabinetId: id, path: e.path, params: { panel: e.panel } });
    }
  }
  if (cab.base.skirting && cab.baseHeight >= 0) {
    add(cuts, `${id}/sideL`, 1);
    add(cuts, `${id}/sideR`, 1);
  }

  /** Handle of a front: hardware, holes through it, or a push latch. */
  const handleOf = (h: ResolvedHandle, source: string): number => {
    if (h.kind === "model") hw(h.hardwareId, 1, source);
    if (h.kind === "push") fitting("pushLatch", 1, source);
    return handleHoleCount(profile, h);
  };

  for (const node of nodes) {
    if (node.split) {
      const dividerBoard = boardOf(profile, node.split.boardId);
      node.split.children.slice(0, -1).forEach((kid) => {
        if (node.split!.along === "height") {
          const src = `${kid.path}/top`;
          board("fixed_shelf", dividerBoard, node.width, node.depth, edgesOf("fixed_shelf"), ops(), src, undefined, cutsAt("x", node.x, node.width, node.y, node.depth, node));
          joint(node.bounds.left, src);
          joint(node.bounds.right, src);
        } else {
          const src = `${kid.path}/right`;
          if (g && node.rise) {
            const x0 = kid.x + kid.width;
            const d = bevelled(x0, x0 + node.split!.thickness, node.z, (x) => ceilingAt(g, x));
            board("divider", dividerBoard, d.length, node.depth, edgesOf("divider"), ops(), src, d.cuts);
          } else {
            board("divider", dividerBoard, node.height, node.depth, edgesOf("divider"), ops(), src, undefined, cutsAt("z", node.z, node.height, node.y, node.depth, node));
          }
          joint(node.bounds.below, src);
          joint(node.bounds.above, src);
        }
      });
    }
    if (node.front) deriveFront(node.front, node);
    deriveElements(node);
  }

  function deriveFront(f: ResolvedFront, node: ResolvedNode) {
    if (!f.boardId) {
      messages.push({ code: "no_glass_board", level: "blocking", cabinetId: id, path: f.path, params: {} });
      return;
    }
    const b = boardOf(profile, f.boardId);
    const edges = (role: PartRole) => edgesOf(role, { bare: f.glass });
    /** A leaf under a sloped top is a trapezoid: as tall as its taller edge, its top end cut at the slope's angle. */
    const shaped = (leaf: { x: number; width: number }): { height: number; cuts?: AngledCut[] } => {
      if (!f.rise || !g) return { height: f.height };
      const e = leafEdges(f, leaf);
      const c = cut(slopeCut("face", "end", g.angle, Math.max(e.left, e.right), Math.min(e.left, e.right)));
      return c ? { height: Math.max(e.left, e.right), cuts: c } : { height: Math.max(e.left, e.right) };
    };
    /** A leaf that follows the cabinet's rounded corners has them in its outline. */
    const round = (leaf: { corners?: ResolvedFront["leaves"][number]["corners"] }) => (leaf.corners ? { rounded: leafRounded(leaf.corners) } : undefined);
    if (f.kind === "panel") {
      const sh = shaped(f);
      part("front_panel", b, sh.height, f.width, edges("front_panel"), ops(), `${f.path}/panel`, sh.cuts, round(f.leaves[0]!));
      fitting("panelClip", PANEL_CLIPS, f.path);
      return;
    }
    const flap = f.kind === "lift_up" || f.kind === "drop_down";
    const hinge = hingeOf(c, f, choices);
    if (hinge.missing) messages.push({ code: "fitting_not_set", level: "info", cabinetId: id, path: f.path, params: { fitting: hinge.fitting! } });
    // Where a hinge edge is at the end of a curve in the depth, a post stands behind it to carry the hinges.
    for (const w of f.posts ?? []) {
      const p = postBox(cab, node, w);
      const src = postSource(node.path, w);
      const standing = w === "left" || w === "right";
      board("hinge_post", sideBoard, standing ? p.dz : p.dx, p.dy, edgesOf("hinge_post"), ops(), src);
      joint(standing ? node.bounds.below : node.bounds.left, src);
      joint(standing ? node.bounds.above : node.bounds.right, src);
    }
    for (const leaf of f.leaves) {
      // Hinges along the hinge edge: the height of a door, the width of a flap.
      // Under a sloped top, a door's hinges follow its hinge edge.
      const lh = leafHinges(profile, f, round1(flap ? leaf.width : f.rise ? leafHingeHeight(f, leaf) : f.height), leaf.width, flap);
      const hinges = lh.count;
      const handleHoles = handleOf(f.handle, f.path);
      const plateBoard = leaf.hinge && f.posts?.includes(leaf.hinge) ? postSource(node.path, leaf.hinge) : leaf.hinge === "left" ? node.bounds.left : leaf.hinge === "right" ? node.bounds.right : leaf.hinge === "top" ? node.bounds.above : node.bounds.below;
      const sh = shaped(leaf);
      part(flap ? "flap" : "door", b, sh.height, leaf.width, edges(flap ? "flap" : "door"), ops({ hingeCups: f.glass ? 0 : hinges, holes: handleHoles }), `${f.path}/${flap ? "flap" : `door${leaf.suffix}`}`, sh.cuts, round(leaf));
      add(holes, plateBoard, mach.hinges.plateHoles * hinges);
      hw(hinge.id, hinges, f.path, f.glass ? "glassHinge" : f.opening === "wide" ? "wideHinge" : "hinge", lh.rule);
      if (lh.count < lh.rule) messages.push({ code: "hinge_count_below_rule", level: "info", cabinetId: id, path: f.path, params: { count: lh.count, rule: lh.rule } });
    }
    if (f.kind === "lift_up") fitting("liftUpStay", 1, f.path, f.mechanismId);
    if (f.kind === "drop_down") fitting("dropDownStay", 1, f.path, f.mechanismId);
  }

  function deriveElements(node: ResolvedNode) {
    const adjustable = node.elements.filter((e): e is ResolvedShelf => e.type === "shelf" && e.mount === "adjustable");
    for (const e of node.elements) {
      switch (e.type) {
        case "shelf": {
          if (!e.boardId) {
            messages.push({ code: "no_glass_board", level: "blocking", cabinetId: id, path: e.path, params: {} });
            break;
          }
          const b = boardOf(profile, e.boardId);
          if (e.mount === "fixed") {
            board("fixed_shelf", b, node.width, e.depth === "half" ? node.depth / 2 : node.depth, edgesOf("fixed_shelf"), ops(), e.path, undefined, cutsAt("x", node.x, node.width, e.depth === "half" ? node.y + node.depth / 2 : node.y, e.depth === "half" ? node.depth / 2 : node.depth, node));
            joint(node.bounds.left, e.path);
            joint(node.bounds.right, e.path);
          } else {
            const full = node.depth - c.adjustableShelf.frontSetback;
            const play = c.adjustableShelf.widthClearance;
            const deep = e.depth === "half" ? node.depth / 2 : full;
            part(e.glass ? "glass_shelf" : "adjustable_shelf", b, node.width - c.adjustableShelf.widthClearance, e.depth === "half" ? node.depth / 2 : full,
              edgesOf(e.glass ? "glass_shelf" : "adjustable_shelf", { bare: e.glass }), ops(), e.path, undefined, cutsAt("x", node.x + play / 2, node.width - play, node.y + node.depth - deep, deep, node, play / 2));
          }
          break;
        }
        case "pullout_shelf": {
          const available = round1(node.y + node.depth - c.drawer.rearClearance);
          const slide = selectSlide(profile, available);
          if (!slide) {
            messages.push({ code: "no_slide_fits", level: "blocking", cabinetId: id, path: e.path, params: { available, shortest: shortestSlide(profile) } });
            break;
          }
          part("pullout_shelf", boardOf(profile, e.boardId), node.width - c.drawer.boxWidthDeduction, slide.slideLength as number, edgesOf("pullout_shelf"), ops(), e.path);
          hw(slide.id, 1, e.path, "slide");
          add(holes, node.bounds.left, slide.mountHoles?.length ?? 0);
          add(holes, node.bounds.right, slide.mountHoles?.length ?? 0);
          break;
        }
        case "rail":
          fitting(e.kind === "fold_down" ? "railFoldDown" : e.kind === "pull_out" ? "railPullOut" : "rail", 1, e.path);
          break;
        case "drawers": {
          const available = round1(node.y + node.depth - e.boxY - c.drawer.rearClearance);
          const slide = selectSlide(profile, available, e.runner, e.slideId);
          if (!slide) {
            messages.push({ code: "no_slide_fits", level: "blocking", cabinetId: id, path: node.path, params: { available, shortest: shortestSlide(profile) } });
          }
          const front = boardOf(profile, e.boardId);
          const boxBoard = boardOf(profile, e.boxBoardId);
          const bt = boxBoard.thickness;
          const gd = c.back.grooveDepth;
          const boxWidth = node.width - 2 * (e.spacer ?? 0) - c.drawer.boxWidthDeduction;
          e.fronts.forEach((fr, k) => {
            const path = `${node.path}/drawer${k}`;
            const handleHoles = handleOf(e.handle, path);
            part("drawer_front", front, fr.width, fr.height, edgesOf("drawer_front"), ops({ holes: handleHoles + (slide ? FRONT_FIXING_HOLES : 0) }), path);
            if (!slide) return;
            const len = slide.slideLength as number;
            const boxHeight = fr.height - c.drawer.boxHeightDeduction;
            for (let s = 0; s < 2; s++) part("drawer_side", boxBoard, len, boxHeight, edgesOf("drawer_side"), ops({ grooves: 1, holes: 2 * cpj * per.face }), path);
            for (let s = 0; s < 2; s++) part("drawer_box_end", boxBoard, boxWidth - 2 * bt, boxHeight, edgesOf("drawer_box_end"), ops({ grooves: 1, holes: 2 * cpj * per.end }), path);
            part("drawer_bottom", bottomBoard, boxWidth - 2 * bt + 2 * gd, len - 2 * bt + 2 * gd, edgesOf("drawer_bottom"), ops(), path);
            hw(slide.id, 1, path, "slide");
            hw(choices?.connector ?? c.connectorId, 4 * cpj, path, "connector");
            const railHoles = slide.mountHoles?.length ?? 0;
            add(holes, node.bounds.left, railHoles);
            add(holes, node.bounds.right, railHoles);
          });
          break;
        }
        case "back":
          if (g && node.rise) {
            const hl = node.height + node.rise.left;
            const hr = node.height + node.rise.right;
            board("back", boardOf(profile, e.boardId), node.width, Math.max(hl, hr), edgesOf("back"), ops(), e.path, cut(slopeCut("face", "edge", g.angle, Math.max(hl, hr), Math.min(hl, hr))));
          } else {
            board("back", boardOf(profile, e.boardId), node.width, node.height, edgesOf("back"), ops(), e.path);
          }
          break;
        case "cutout":
          break;
      }
    }
    if (adjustable.length > 0) {
      hw(choices?.shelfPin ?? c.shelfPinId, PINS_PER_SHELF * adjustable.length, node.path, "shelfPin");
      // Front and rear rows.
      const pins = shelfPinHoles(cab, node, profile);
      add(holes, node.bounds.left, pins.left.length);
      add(holes, node.bounds.right, pins.right.length);
    }
  }

  /** How much shorter a top or bottom is at a rounded corner than between the sides. */
  const inset = (c: CabinetCorner) => (corners[c] ? rc(c) - t : 0);

  // Carcass, emitted after the compartments so that hole counts are complete.
  const grooves = cab.back.kind === "inset" ? 1 : 0;
  const firstRun = runs[0]!;
  const lastRun = runs[runs.length - 1]!;
  if (g) {
    // Under a sloped top the sides end along the slope, bevelled.
    const outer = (x: number) => topAt(g, x);
    const l = bevelled(0, t, cab.baseHeight, outer);
    const r = bevelled(cab.width - t, cab.width, cab.baseHeight, outer);
    board("side", sideBoard, l.length, firstRun.sideDepth, edgesOf("side"), ops({ grooves }), `${id}/sideL`, l.cuts);
    board("side", sideBoard, r.length, lastRun.sideDepth, edgesOf("side"), ops({ grooves }), `${id}/sideR`, r.cuts);
  } else {
    // A side stops where a rounded corner starts.
    const rounded = sideRounded(cab);
    const shape = rounded ? { rounded } : undefined;
    const side = (w: "left" | "right", length: number, depth: number) => {
      const src = `${id}/${WALL_BOARD[w]}`;
      if (!stripOf.has(src) && !bent.has(src)) board("side", sideBoard, length, depthOf(w, depth), wallEdges(w, edgesOf("side")), ops({ grooves: wall[w].back ? 0 : grooves }), src, undefined, shape);
    };
    side("left", (cab.top.kind === "on" ? cab.carcassHeight - tt : firstRun.carcassHeight) - rc("topLeft") - rc("bottomLeft"), firstRun.sideDepth);
    side("right", (cab.top.kind === "on" ? cab.carcassHeight - tt : lastRun.carcassHeight) - rc("topRight") - rc("bottomRight"), lastRun.sideDepth);
  }
  if (cab.top.kind === "on") {
    const o = cab.top.overhang;
    const edges = edgesOf("top", { overhang: { length2: o.back > 0, width1: o.left > 0, width2: o.right > 0 } });
    const rounded = roundedOf(cab.top.plan);
    board("top", topBoard, cab.width + o.left + o.right, cab.sideDepth + o.front + o.back, edges, ops({ grooves }), `${id}/top`, undefined, rounded ? { rounded } : undefined);
  }
  runs.forEach((r, k) => {
    if (r.top !== null && cab.top.kind === "between") {
      if (g) {
        // Along the slope between the sides, both ends bevelled to stand vertical against them.
        const a = radians(g.angle);
        const face = r.width / Math.cos(a);
        const long = face + tt * Math.tan(a);
        board("top", topBoard, long, r.sideDepth, edgesOf("top"), ops({ grooves }), r.top, cut(slopeCut("bevel", "ends", g.angle, long, face)));
      } else if (!stripOf.has(r.top) && !bent.has(r.top)) {
        // Between the sides, or from where a rounded corner ends.
        board("top", topBoard, r.width - inset("topLeft") - inset("topRight"), depthOf("top", r.sideDepth), wallEdges("top", edgesOf("top")), ops({ grooves: wall.top.back ? 0 : grooves }), r.top, undefined, cutsAt("x", r.x + inset("topLeft"), r.width - inset("topLeft") - inset("topRight"), wall.top.front, depthOf("top", r.sideDepth)));
      }
    }
    if (!stripOf.has(r.bottom) && !bent.has(r.bottom)) board("bottom", bottomBoard_, r.width - inset("bottomLeft") - inset("bottomRight"), depthOf("bottom", r.sideDepth), wallEdges("bottom", edgesOf("bottom")), ops({ grooves: wall.bottom.back ? 0 : grooves }), r.bottom, undefined, cutsAt("x", r.x + inset("bottomLeft"), r.width - inset("bottomLeft") - inset("bottomRight"), wall.bottom.front, depthOf("bottom", r.sideDepth)));
    const b = runBack(cab, runs, k, c.back);
    if (b && r.back) {
      const rounded = backRounded(cab, c.back.grooveDepth);
      if (rounded) {
        board("back", back, b.width, b.height, edgesOf("back"), ops(), r.back, undefined, { rounded });
      } else if (g) {
        const e = slopedBackEdges(cab, b, c.back.grooveDepth);
        board("back", back, b.width, Math.max(e.left, e.right), edgesOf("back"), ops(), r.back, cut(slopeCut("face", "edge", g.angle, Math.max(e.left, e.right), Math.min(e.left, e.right))));
      } else {
        board("back", back, b.width, b.height, edgesOf("back"), ops(), r.back);
      }
    }
  });
  for (let i = 1; i < n; i++) {
    const u = uprightOf(cab, runs, i);
    if (g) {
      // Up to the slope, bevelled.
      const x0 = cab.columns[i]!.x - tu;
      const v = bevelled(x0, x0 + tu, cab.baseHeight + tb, (x) => ceilingAt(g, x));
      board("upright", uprightBoard, v.length, u.depth, edgesOf("upright"), ops(), `${id}/upright${i}`, v.cuts);
      continue;
    }
    // A step upright carries the groove of the shallower run's inset back.
    board("upright", uprightBoard, u.length, u.depth, edgesOf("upright"), ops({ grooves: u.groove ? 1 : 0 }), `${id}/upright${i}`, undefined, cutsAt("z", u.z, u.length, 0, u.depth));
  }
  // The rounded corners in the depth: kerf-bent walls, solid blocks and bent shells (depth-corners.ts).
  for (const w of bentWalls(cab)) {
    const role = w === "left" || w === "right" ? "side" : w;
    const b = role === "side" ? sideBoard : role === "top" ? topBoard : bottomBoard_;
    const geo = bentWall(cab, w, { spacing: c.corners.kerfSpacing, skin: c.corners.kerfSkin });
    const kerfs = geo.bends.reduce((k, x) => k + x.kerfs, 0);
    board(role, b, geo.length, geo.width, edgesOf(role), ops({ grooves: (wall[w].back ? 0 : grooves) + kerfs }), `${id}/${WALL_BOARD[w]}`, undefined, { bends: geo.bends });
  }
  for (const k of DEPTH_CORNERS) {
    const corner = depthCorner(cab, k);
    if (!corner) continue;
    cornerJoints++;
    if (corner.method === "kerf") continue;
    const src = `${id}/${depthCornerSource(k)}`;
    const from = wallBoardOf(k);
    const b = from === "top" ? topBoard : from === "bottom" ? bottomBoard_ : sideBoard;
    const { length } = depthPiece(cab, k);
    const curve = { curve: { radius: corner.radius } };
    if (corner.method === "block") {
      const own = c.corners.blockBoardId ? profile.boards.find((x) => x.id === c.corners.blockBoardId) : undefined;
      part("corner_block", { ...(own ?? b), thickness: corner.radius }, length, corner.radius, edgesOf("corner_block"), ops(), src, undefined, curve);
    } else part("bent_corner", b, length, bendLength(corner.radius, b.thickness), edgesOf("bent_corner"), ops(), src, undefined, curve);
  }
  // The rounded corners: kerf-bent strips, solid blocks and bent shells.
  for (const s of strips) {
    const geo = stripGeometry(cab, s, { spacing: c.corners.kerfSpacing, skin: c.corners.kerfSkin });
    const kerfs = geo.bends.reduce((n, b) => n + b.kerfs, 0);
    board(s.main, sideBoard, geo.length, firstRun.sideDepth, edgesOf(s.main), ops({ grooves: grooves + kerfs }), `${id}/${s.main}`, undefined, { bends: geo.bends });
  }
  for (const k of CABINET_CORNERS) {
    const corner = corners[k];
    if (!corner || corner.method === "kerf") continue;
    const src = `${id}/${cornerSource(k)}`;
    if (corner.method === "block") {
      const own = c.corners.blockBoardId ? profile.boards.find((b) => b.id === c.corners.blockBoardId) : undefined;
      // Cut from a square bar as long as the cabinet is deep, rounded outside and rebated inside.
      part("corner_block", { ...(own ?? sideBoard), thickness: corner.radius }, firstRun.sideDepth, corner.radius, edgesOf("corner_block"), ops(), src, undefined, { curve: { radius: corner.radius } });
    } else {
      part("bent_corner", sideBoard, bendLength(corner.radius, t), firstRun.sideDepth, edgesOf("bent_corner"), ops(), src, undefined, { curve: { radius: corner.radius } });
    }
  }
  if (cornerJoints > 0) messages.push({ code: "corner_joints", level: "info", cabinetId: id, path: id, params: { joints: cornerJoints } });
  if (angledJoints > 0) messages.push({ code: "sloped_top_joints", level: "info", cabinetId: id, path: topSource, params: { joints: angledJoints } });
  hw(choices?.connector ?? c.connectorId, joints * cpj, id, "connector");

  // Before the carcass, a plinth or a fascia is cut lower, clear of the fronts (piece-depth.ts).
  const clearHeight = (h: number, id: string) => Math.max(1, round1(h - (cab.pieceDepths?.[id]?.clear ?? 0)));
  if (cab.base.kind === "plinth" && cab.baseHeight > 0) {
    // Plinth boards are fixed with brackets on assembly: no machining.
    // The front board is a piece of the unit: one under every cabinet beside this one on the same plinth, and the fillers.
    const pf = cab.plinthFront;
    if (pf) {
      // Its own board, else the carcass board; the rear board stays on the carcass board.
      const pb = pf.boardId ? boardOf(profile, pf.boardId) : carcass;
      const j = joinedLengths(profile, pb, pf.length, isTurned(cab.turned, { source: unitSource(pf.id), role: "plinth" }));
      for (let k = 0; k < j.count; k++) part("plinth", pb, j.length, clearHeight(cab.baseHeight, pf.id), edgesOf("plinth"), ops(), unitSource(pf.id));
    }
    // Behind it, adjustable feet (feet.ts); else the rear board: this cabinet's, or one behind its row (engine.ts),
    // longer than a board in equal lengths.
    if (cab.plinthFeet) fitting("foot", cab.plinthFeet.at.length, id, undefined, cab.plinthFeet.rule);
    else if (!cab.plinthRearIn) {
      const j = joinedLengths(profile, carcass, cab.plinthRearRun?.length ?? cab.width, isTurned(cab.turned, { source: `${id}/plinthRear`, role: "plinth" }));
      for (let k = 0; k < j.count; k++) part("plinth", carcass, j.length, cab.baseHeight, edgesOf("plinth", { bare: true }), ops(), `${id}/plinthRear`);
    }
  } else if (cab.base.kind === "feet") {
    fitting("foot", cab.feet ?? feetRule(n), id, undefined, feetRule(n));
  }
  if (cab.hung) fitting("wallHanger", cab.hangers ?? WALL_HANGERS, id, undefined, WALL_HANGERS);

  const front = boardOf(profile, cab.frontBoardId);
  // Fillers as high as the column next to them.
  // Fillers and the fascia are pieces of the unit, named after their trim.
  const fl = cab.fillerIds?.left;
  const fr = cab.fillerIds?.right;
  const own = (id: string | undefined) => (id ? boardOf(profile, id) : front);
  if (cab.fillers.left > 0 && fl) part("filler", own(cab.fillerBoardIds?.left), firstRun.carcassHeight, cab.fillers.left, edgesOf("filler"), ops(), unitSource(fl));
  if (cab.fillers.right > 0 && fr) part("filler", own(cab.fillerBoardIds?.right), lastRun.carcassHeight, cab.fillers.right, edgesOf("filler"), ops(), unitSource(fr));
  // The fascia covers its cabinets and their fillers; fixed with brackets on assembly, no machining.
  if (cab.fascia && cab.fasciaId) {
    const fb = own(cab.fasciaBoardId);
    const j = joinedLengths(profile, fb, cab.fasciaRun?.length ?? cab.fillers.left + cab.width + cab.fillers.right, isTurned(cab.turned, { source: unitSource(cab.fasciaId), role: "fascia" }));
    for (let k = 0; k < j.count; k++) part("fascia", fb, j.length, clearHeight(cab.fascia, cab.fasciaId), edgesOf("fascia"), ops(), unitSource(cab.fasciaId));
  }
  // The worktop: its own thickness on its board; fixed from below on assembly, no machining.
  const w = cab.worktop;
  const wr = roundedOf(w?.plan);
  if (w) part("worktop", { ...boardOf(profile, w.boardId), thickness: w.thickness }, w.length, w.depth, edgesOf("worktop"), ops(), unitSource(w.id), undefined, wr ? { rounded: wr } : undefined);

  for (const b of boards) {
    const o: PartOperations = { ...b.operations, holes: b.operations.holes + (holes.get(b.source) ?? 0) };
    const cut = cuts.get(b.source) ?? 0;
    if (cut > 0) o.cutouts = cut;
    part(b.role, b.board, b.length, b.width, b.edges, o, b.source, b.cuts, b.shape);
  }
  return { parts, hardware };
}

function shortestSlide(profile: CompanyProfile): number {
  return profile.hardware.filter((h) => h.kind === "slide").map((h) => h.slideLength ?? 0).sort((a, b) => a - b)[0] ?? 0;
}

const roleRank = new Map<PartRole, number>(PART_ROLES.map((r, i) => [r, i]));

function partKey(p: RawPart): string {
  const e = p.edges;
  const o = p.operations;
  return [p.cabinetId, p.role, p.boardId, p.length, p.width, p.thickness, p.grain, e.length1, e.length2, e.width1, e.width2, o.holes, o.hingeCups, o.grooves, ...(o.cutouts ? [o.cutouts] : []), ...(p.cuts ? [JSON.stringify(p.cuts)] : []), ...(p.bends ? [JSON.stringify(p.bends)] : []), ...(p.rounded ? [JSON.stringify(p.rounded)] : []), ...(p.curve ? [`R${p.curve.radius}`] : []), ...(p.cornerCuts ? [JSON.stringify(p.cornerCuts)] : []), ...(p.turned ? ["turned"] : []), ...(p.decor ? [p.decor] : [])].join("|");
}

/**
 * Merge identical raw parts into lines. Order: cabinet (design order), role, then size (largest first),
 * so ids are stable whatever the traversal order.
 */
export function mergeParts(raw: RawPart[], cabinetOrder: string[]): PartLine[] {
  const cabRank = new Map(cabinetOrder.map((id, i) => [id, i]));
  const groups = new Map<string, PartLine>();
  for (const p of raw) {
    const key = partKey(p);
    const g = groups.get(key);
    if (g) {
      g.quantity += 1;
      g.sources.push(p.source);
    } else {
      const { source, ...rest } = p;
      groups.set(key, { ...rest, id: "", quantity: 1, sources: [source] });
    }
  }
  const lines = [...groups.entries()].sort(([ka, a], [kb, b]) =>
    (cabRank.get(a.cabinetId) ?? 0) - (cabRank.get(b.cabinetId) ?? 0) ||
    (roleRank.get(a.role) ?? 0) - (roleRank.get(b.role) ?? 0) ||
    b.length - a.length || b.width - a.width || (ka < kb ? -1 : ka > kb ? 1 : 0));
  const pad = Math.max(2, String(lines.length).length);
  return lines.map(([, l], i) => ({ ...l, id: `P${String(i + 1).padStart(pad, "0")}`, sources: [...l.sources].sort() }));
}

const hwRank = new Map<string, number>(HARDWARE_ORDER.map((k, i) => [k, i]));

/** Merge hardware per cabinet and hardware id, ordered by cabinet, kind, then id. */
export function mergeHardware(raw: DerivedCabinet["hardware"], profile: CompanyProfile, cabinetOrder: string[]): HardwareLine[] {
  const cabRank = new Map(cabinetOrder.map((id, i) => [id, i]));
  const kindOf = (id: string) => hardwareOf(profile, id)?.kind ?? "other";
  const groups = new Map<string, HardwareLine>();
  for (const h of raw) {
    const key = `${h.cabinetId}|${h.hardwareId}`;
    let g = groups.get(key);
    if (g) {
      g.quantity += h.quantity;
      if (!g.sources.includes(h.source)) g.sources.push(h.source);
    } else {
      g = { cabinetId: h.cabinetId, hardwareId: h.hardwareId, kind: kindOf(h.hardwareId), quantity: h.quantity, sources: [h.source], pieces: [] };
      groups.set(key, g);
    }
    if (h.role && !g.role) g.role = h.role;
    // Per piece: its quantity, and the rule's (summed over its leaves) when any part of it is overridden.
    const piece = g.pieces!.find((p) => p.source === h.source);
    if (!piece) g.pieces!.push(h.rule !== undefined ? { source: h.source, quantity: h.quantity, rule: h.rule } : { source: h.source, quantity: h.quantity });
    else {
      if (h.rule !== undefined || piece.rule !== undefined) piece.rule = (piece.rule ?? piece.quantity) + (h.rule ?? h.quantity);
      piece.quantity += h.quantity;
    }
  }
  return [...groups.values()]
    .map((l) => ({ ...l, sources: [...l.sources].sort(), pieces: [...l.pieces!].sort((a, b) => a.source.localeCompare(b.source)) }))
    .sort((a, b) =>
      (cabRank.get(a.cabinetId) ?? 0) - (cabRank.get(b.cabinetId) ?? 0) ||
      (hwRank.get(a.kind) ?? 0) - (hwRank.get(b.kind) ?? 0) ||
      a.hardwareId.localeCompare(b.hardwareId));
}
