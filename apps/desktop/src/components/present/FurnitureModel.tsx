import { faceUv, type Board, type PartLayout, type PlacedPart, type ResolvedCabinet, type TextureMapping } from "@timbr/engine";
import type { ThreeElements } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, type BufferGeometry, type Material } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { isRailMotion, motionAt, sceneHandles, type FrontMotion } from "../../lib/editor/motion";
import type { FrontTransitions } from "../three/useFrontTransitions";
import { sceneBox, type Vec3 } from "../../lib/preview3d";
import { HandleMesh } from "../three/HandleMesh";
import { FittingMesh } from "../three/FittingMesh";
import type { SceneFitting } from "../../lib/editor/scene-fittings";
import { useTexturesVersion, type FinishOf } from "../../lib/textures/service";
import type { MaterialKit } from "./materials";
import { shapedGeometry } from "../three/shapedGeometry";

/**
 * The furniture as built by the engine, for presentation: every part a box with ~1 mm rounded edges (so its edges catch
 * the light like a real panel), its faces in the board's decor and its narrow faces in the edge band, UVs in mm along
 * the part's length (the grain direction) with a random start per part, doors and drawers in their resolved (collision-
 * free) poses, moved by `fronts` (transitions, clicks and drags). A piece under a sloped top is its outline extruded,
 * with sharp edges (lib/shaped-piece.ts). Parts are
 * shrunk by 0.1 mm per side so that touching or grooved parts never share a plane (no z-fighting). Scene units mm.
 */

/** Engine axis → scene axis index (X = x, Y = z, Z = −y). */
const SCENE_AXIS = { x: 0, z: 1, y: 2 } as const;
/** BoxGeometry face groups: +X, −X, +Y, −Y, +Z, −Z. */
const GROUP_AXIS = [0, 0, 1, 1, 2, 2] as const;
const BEVEL = 1;
const SHRINK = 0.1;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/**
 * Writes mm texture coordinates on a box geometry whose groups are its six faces (+X, −X, +Y, −Y, +Z, −Z): on each face
 * the coordinate along the grain axis (or, on an end face, the longer side) and the other one go through `faceUv`, so
 * one image covers the texture's tile, turned by its grain and the finish's rotation. `seed` moves the start so that
 * pieces of one board do not repeat the same patch.
 */
export function writeUvs<G extends BoxLike>(g: G, size: Vec3, grainAxis: number, mapping: TextureMapping | number, seed: number, origin?: Vec3): G {
  const m: TextureMapping = typeof mapping === "number" ? { tileU: mapping, tileV: mapping, swap: false } : mapping;
  const pos = g.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const du = seed * 7.31;
  const dv = seed * 3.17;
  for (const group of g.groups) {
    const n = GROUP_AXIS[group.materialIndex ?? 0]!;
    const others = [0, 1, 2].filter((a) => a !== n);
    // On a face the grain axis runs along u; on an end face u follows the longer side.
    const u = others.includes(grainAxis) ? grainAxis : (size[others[0]!]! >= size[others[1]!]! ? others[0]! : others[1]!);
    const v = others.find((a) => a !== u)!;
    const index = g.index;
    for (let k = group.start; k < group.start + group.count; k++) {
      const i = index ? index.getX(k) : k;
      // With an origin (the box's place) the coordinates are the room's, so neighbouring boxes continue the texture.
      const [a, b] = faceUv(pos.getComponent(i, u) + (origin?.[u] ?? 0) + 50000, pos.getComponent(i, v) + (origin?.[v] ?? 0) + 50000, m);
      uv[i * 2] = a + du;
      uv[i * 2 + 1] = b + dv;
    }
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return g;
}

type BoxLike = Pick<RoundedBoxGeometry, "getAttribute" | "setAttribute" | "groups" | "index">;

/** A rounded box of the part's size whose UVs are in mm (see `writeUvs`). */
export function partGeometry(size: Vec3, grainAxis: number, mapping: TextureMapping | number, seed: number, radius = BEVEL, shrink = SHRINK, segments = 2, origin?: Vec3): RoundedBoxGeometry {
  const s: Vec3 = [Math.max(0.5, size[0] - 2 * shrink), Math.max(0.5, size[1] - 2 * shrink), Math.max(0.5, size[2] - 2 * shrink)];
  const g = new RoundedBoxGeometry(s[0], s[1], s[2], segments, Math.min(radius, Math.min(...s) / 2.5));
  return writeUvs(g, s, grainAxis, mapping, seed, origin);
}

interface Piece {
  key: string;
  center: Vec3;
  geometry: RoundedBoxGeometry | BufferGeometry;
  materials: Material[];
  glass: boolean;
}

/** A clothes rail has no board: its own hardware is what the pointer meets, for the handlers of its group. */
const PICKED = {};
/** Pointer handlers for the still parts (the carcass): Render drags a meuble by them. */
export type CarcassHandlers = Partial<Pick<ThreeElements["mesh"], "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onPointerOver" | "onPointerOut" | "onContextMenu">>;

export function FurnitureModel({ layout, cabinets, boards, finishOf, kit, motions, fronts, carcass, onReady, fittings = [] }: {
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  boards: readonly Board[];
  /** The finish of each part: the design's over the board's (library textures, rotation, tint). */
  finishOf?: FinishOf | undefined;
  kit: MaterialKit;
  /** Every moving front's full motion (its opening comes from `fronts`). */
  motions: ReadonlyMap<string, FrontMotion>;
  fronts: FrontTransitions;
  /** Handlers for the still parts, in place of `fronts.still` (they must stop a press too). */
  carcass?: CarcassHandlers | undefined;
  onReady: () => void;
  /** Hardware on the furniture (hinge cups move with their door, runners with their drawer). */
  fittings?: readonly SceneFitting[] | undefined;
}) {
  const handles = useMemo(() => sceneHandles(cabinets, layout), [cabinets, layout]);
  // Library texture records arrive asynchronously: the pieces are made again with their real mapping.
  const textures = useTexturesVersion();

  const pieces = useMemo(() => layout.parts.map((p: PlacedPart, i): Piece & { source: string } => {
    const board = boards.find((b) => b.id === p.boardId);
    const glassPart = board?.kind === "glass" || p.role === "glass_shelf";
    const look = kit.board(glassPart && board?.kind !== "glass" ? { ...(board ?? { id: "glass" }), kind: "glass" } as Board : board, glassPart ? undefined : finishOf?.(p), onReady);
    const { center, size } = sceneBox(p);
    const thickness = SCENE_AXIS[p.axes.thickness];
    // A piece under a sloped top is its outline extruded (sharp edges), its two large faces in the decor.
    const shaped = shapedGeometry(p, { shrink: SHRINK, mapping: look.mapping, seed: hash(`${p.partId}:${i}`) });
    const geometry = shaped ?? partGeometry(size, SCENE_AXIS[p.axes.length], look.mapping, hash(`${p.partId}:${i}`));
    const materials = shaped ? [look.face, look.edge] : GROUP_AXIS.map((axis) => (axis === thickness ? look.face : look.edge));
    return { key: `${p.partId}:${i}`, source: p.source, center, geometry, materials, glass: look.glass };
  }), [layout, boards, kit, onReady, finishOf, textures]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => pieces.forEach((x) => x.geometry.dispose()), [pieces]);

  const still = pieces.filter((x) => !motions.has(x.source));
  const groups = new Map<string, typeof pieces>();
  for (const x of pieces) {
    if (!motions.has(x.source)) continue;
    const list = groups.get(x.source);
    if (list) list.push(x);
    else groups.set(x.source, [x]);
  }
  // A clothes rail that opens is hardware only.
  for (const [source, m] of motions) if (isRailMotion(m)) groups.set(source, []);

  // With fronts clickable, the still parts catch presses too, so that a press on the carcass never reaches a drawer
  // behind it: the nearest part hit decides.
  const block = carcass ?? fronts.still;
  const mesh = (x: Piece, pivot: Vec3, still = false) => (
    <mesh key={x.key} geometry={x.geometry} material={x.materials} castShadow={!x.glass} receiveShadow
      position={[x.center[0] - pivot[0], x.center[1] - pivot[1], x.center[2] - pivot[2]]} {...(still && !x.glass ? block : {})} />
  );

  return (
    <>
      {still.map((x) => mesh(x, [0, 0, 0], true))}
      {[...groups].map(([source, list]) => {
        const mo: FrontMotion = motions.get(source)!;
        const pivot: Vec3 = mo.kind === "turn" ? mo.pivot : [0, 0, 0];
        const m = motionAt(mo, fronts.animator.value(source));
        return (
          <group key={source} ref={fronts.register(source)} position={[pivot[0] + m.offset[0], pivot[1] + m.offset[1], pivot[2] + m.offset[2]]} rotation={m.rotation}
            {...fronts.handlers(source)}>
            {list.map((x) => mesh(x, pivot))}
            {handles.filter((h) => h.source === source).map((h, j) => <HandleMesh key={j} h={h} pivot={pivot} material={kit.handle(h.finish)} />)}
            {fittings.filter((f) => f.source === source && !f.fixed).map((f, j) => <FittingMesh key={`f${j}`} f={f} pivot={pivot} material={kit.handle(f.finish)} handlers={isRailMotion(motions.get(source)) ? PICKED : undefined} />)}
          </group>
        );
      })}
      {handles.filter((h) => !motions.has(h.source)).map((h, j) => <HandleMesh key={`s${j}`} h={h} pivot={[0, 0, 0]} material={kit.handle(h.finish)} />)}
      {fittings.filter((f) => !f.source || f.fixed || !motions.has(f.source)).map((f, j) => <FittingMesh key={`fs${j}`} f={f} pivot={[0, 0, 0]} material={kit.handle(f.finish)} handlers={f.fixed && f.source && motions.has(f.source) ? fronts.handlers(f.source) : undefined} />)}
    </>
  );
}
