import type { Board, PartLayout, PlacedPart, ResolvedCabinet } from "@timbr/engine";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, type Material } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { motionAt, sceneHandles, type FrontMotion } from "../../lib/editor/motion";
import { sceneBox, type Vec3 } from "../../lib/preview3d";
import { HandleMesh } from "../three/HandleMesh";
import type { MaterialKit } from "./materials";

/**
 * The furniture as built by the engine, for presentation: every part a box with ~1 mm rounded edges (so its edges catch
 * the light like a real panel), its faces in the board's decor and its narrow faces in the edge band, UVs in mm along
 * the part's length (the grain direction) with a random start per part, doors and drawers in their resolved (collision-
 * free) poses, a front clickable when `onFront` is given. Parts are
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

/** A rounded box of the part's size whose UVs are mm / tile, u along the grain axis, from a random start. */
export function partGeometry(size: Vec3, grainAxis: number, tile: number, seed: number, radius = BEVEL, shrink = SHRINK, segments = 2): RoundedBoxGeometry {
  const s: Vec3 = [Math.max(0.5, size[0] - 2 * shrink), Math.max(0.5, size[1] - 2 * shrink), Math.max(0.5, size[2] - 2 * shrink)];
  const g = new RoundedBoxGeometry(s[0], s[1], s[2], segments, Math.min(radius, Math.min(...s) / 2.5));
  const pos = g.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const du = seed * 7.31;
  const dv = seed * 3.17;
  for (const group of g.groups) {
    const n = GROUP_AXIS[group.materialIndex ?? 0]!;
    const others = [0, 1, 2].filter((a) => a !== n);
    // On a face the grain axis runs along u; on an end face u follows the longer side.
    const u = others.includes(grainAxis) ? grainAxis : (s[others[0]!]! >= s[others[1]!]! ? others[0]! : others[1]!);
    const v = others.find((a) => a !== u)!;
    const index = g.index;
    for (let k = group.start; k < group.start + group.count; k++) {
      const i = index ? index.getX(k) : k;
      uv[i * 2] = (pos.getComponent(i, u) + 50000) / tile + du;
      uv[i * 2 + 1] = (pos.getComponent(i, v) + 50000) / tile + dv;
    }
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return g;
}

interface Piece {
  key: string;
  center: Vec3;
  geometry: RoundedBoxGeometry;
  materials: Material[];
  glass: boolean;
}

export function FurnitureModel({ layout, cabinets, boards, kit, motions, onFront, onReady }: {
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  boards: readonly Board[];
  kit: MaterialKit;
  /** Every moving front in its pose (from `resolveOpenFronts`; closed fronts move by 0). */
  motions: ReadonlyMap<string, FrontMotion>;
  /** Clicking a front (not a drag that orbits) gives its source. */
  onFront?: ((source: string) => void) | undefined;
  onReady: () => void;
}) {
  const handles = useMemo(() => sceneHandles(cabinets, layout), [cabinets, layout]);

  const pieces = useMemo(() => layout.parts.map((p: PlacedPart, i): Piece & { source: string } => {
    const board = boards.find((b) => b.id === p.boardId);
    const glassPart = board?.kind === "glass" || p.role === "glass_shelf";
    const look = kit.board(glassPart && board?.kind !== "glass" ? { ...(board ?? { id: "glass" }), kind: "glass" } as Board : board, undefined, onReady);
    const { center, size } = sceneBox(p);
    const thickness = SCENE_AXIS[p.axes.thickness];
    const geometry = partGeometry(size, SCENE_AXIS[p.axes.length], look.tile, hash(`${p.partId}:${i}`));
    const materials = GROUP_AXIS.map((axis) => (axis === thickness ? look.face : look.edge));
    return { key: `${p.partId}:${i}`, source: p.source, center, geometry, materials, glass: look.glass };
  }), [layout, boards, kit, onReady]);
  useEffect(() => () => pieces.forEach((x) => x.geometry.dispose()), [pieces]);

  const still = pieces.filter((x) => !motions.has(x.source));
  const groups = new Map<string, typeof pieces>();
  for (const x of pieces) {
    if (!motions.has(x.source)) continue;
    const list = groups.get(x.source);
    if (list) list.push(x);
    else groups.set(x.source, [x]);
  }

  // With fronts clickable, the still parts catch clicks too, so that a click on the carcass never reaches a drawer
  // behind it: the nearest part hit decides.
  const block = onFront ? { onClick: (e: ThreeEvent<MouseEvent>) => e.stopPropagation() } : {};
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
        const m = motionAt(mo, 1);
        const pick = onFront ? {
          onClick: (e: ThreeEvent<MouseEvent>) => {
            if (e.delta > 4) return; // a drag that orbits is not a click
            e.stopPropagation();
            onFront(source);
          },
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            (e.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", "pointer");
          },
          onPointerOut: (e: ThreeEvent<PointerEvent>) => (e.nativeEvent.target as HTMLElement | null)?.style.removeProperty("cursor"),
        } : {};
        return (
          <group key={source} position={[pivot[0] + m.offset[0], pivot[1] + m.offset[1], pivot[2] + m.offset[2]]} rotation={m.rotation} {...pick}>
            {list.map((x) => mesh(x, pivot))}
            {handles.filter((h) => h.source === source).map((h, j) => <HandleMesh key={j} h={h} pivot={pivot} material={kit.handle(h.finish)} />)}
          </group>
        );
      })}
      {handles.filter((h) => !motions.has(h.source)).map((h, j) => <HandleMesh key={`s${j}`} h={h} pivot={[0, 0, 0]} material={kit.handle(h.finish)} />)}
    </>
  );
}
