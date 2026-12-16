import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, type Material } from "three";
import type { Vec3 } from "../../lib/preview3d";
import type { MaterialKit } from "./materials";
import { FLOOR_PLANT_SPREAD } from "../../lib/scene/presets";
import { Lathe, Rod, seeded } from "./shapes";

/**
 * Potted plants built in code: one shared leaf surface (a pointed blade folded along its midrib and bending down along
 * its length, seen from both sides) scaled, turned and drooped per leaf, on stems that rise from a pot filled with
 * soil. Leaves follow the golden angle around each stem, so they never line up. Seeded: the same seed, the same plant.
 * Scene units mm; the plant stands on its origin.
 */

/** The unit leaf: length 1 along +Z from its base, about 0.42 wide; built once and shared. */
let unitLeaf: BufferGeometry | null = null;
export function leafGeometry(): BufferGeometry {
  if (unitLeaf) return unitLeaf;
  const nu = 12;
  const nv = 6;
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    // Broad past the middle, a pointed tip, a narrow base.
    const half = 0.21 * Math.sin(Math.PI * u ** 0.85) ** 0.8 * (1 - 0.25 * u);
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1;
      const x = v * half;
      // Folded up from the midrib, bending down towards the tip.
      const y = Math.abs(v) * half * 0.45 - 0.22 * u * u;
      pos.push(x, y, u);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  unitLeaf = g;
  return g;
}

export interface FoliageKit {
  leaves: Material[];
  stem: Material;
  soil: Material;
  pot: Material;
}

/** Leaf greens (three, so a plant is not one flat colour), stem, soil and a glazed pot. */
export function foliageKit(kit: MaterialKit, pot: Material): FoliageKit {
  const leaf = (name: string, color: string, sheen: string) =>
    kit.plain({ color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.35, sheenColor: new Color(sheen), side: DoubleSide }, name);
  return {
    leaves: [leaf("leaf-deep", "#2c4521", "#6c8a4a"), leaf("leaf-mid", "#3a5a28", "#7f9c57"), leaf("leaf-young", "#557a34", "#9cb96a")],
    stem: kit.plain({ color: "#4a5632", roughness: 0.7 }, "leaf-stem"),
    soil: kit.plain({ color: "#3a2c22", roughness: 1 }, "plant-soil"),
    pot,
  };
}

interface LeafPose { at: Vec3; yaw: number; pitch: number; roll: number; length: number; material: number }

function Leaf({ l, k }: { l: LeafPose; k: FoliageKit }) {
  return (
    <group position={l.at} rotation={[0, l.yaw, 0]}>
      <group rotation={[l.pitch, 0, l.roll]}>
        <mesh geometry={leafGeometry()} material={k.leaves[l.material]!} scale={l.length} castShadow receiveShadow />
      </group>
    </group>
  );
}

/** A pot (lathed, with a rim) with soil in it: `radius` at the rim, `height` tall. */
function Pot({ radius: r, height: h, k }: { radius: number; height: number; k: FoliageKit }) {
  const wall = Math.max(4, r * 0.06);
  const soil = h * 0.9;
  return (
    <group>
      <Lathe material={k.pot} profile={[[0, 0], [r * 0.78, 0], [r * 0.82, h * 0.04], [r * 0.97, h * 0.9], [r, h * 0.94], [r, h], [r - wall, h], [r - wall, h * 0.92], [0, h * 0.92]]} />
      {/* Soil: a low mound just under the rim. */}
      <Lathe material={k.soil} castShadow={false} profile={[[0, soil + r * 0.05], [r * 0.5, soil + r * 0.035], [r - wall - 0.5, soil], [r - wall - 0.5, soil - 2], [0, soil - 2]]} />
    </group>
  );
}

/**
 * A floor plant (rubber-plant habit): several stems from the soil, leaning out, each with leaves of varied size up its
 * length, the lower ones drooping. `height` is the whole plant's; no stem or leaf reaches further than `spread` from the
 * pot's axis, so the plant can stand beside the furniture without growing into it.
 */
export function FloorPlant({ k, seed, height = 1700, pot = 175, spread = FLOOR_PLANT_SPREAD }: { k: FoliageKit; seed: number; height?: number; pot?: number; spread?: number }) {
  const potH = pot * 2.2;
  const { stems, leaves } = useMemo(() => {
    const rnd = seeded(seed);
    const stems: Array<[Vec3, Vec3, Vec3]> = [];
    const leaves: LeafPose[] = [];
    const n = 5 + Math.floor(rnd() * 3);
    const soil = potH * 0.9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.9;
      const top = (height - soil) * (0.5 + rnd() * 0.45);
      const lean = Math.min(0.1 + rnd() * 0.2, (spread * 0.5) / top);
      const base: Vec3 = [Math.cos(a) * pot * 0.2, soil, Math.sin(a) * pot * 0.2];
      // A slight bow: the middle point leans less than the top.
      const mid: Vec3 = [base[0] + Math.cos(a) * top * lean * 0.35, soil + top * 0.5, base[2] + Math.sin(a) * top * lean * 0.35];
      const tip: Vec3 = [base[0] + Math.cos(a) * top * lean, soil + top, base[2] + Math.sin(a) * top * lean];
      stems.push([base, mid, tip]);
      const count = 11 + Math.floor(rnd() * 6);
      const phase = rnd() * Math.PI * 2;
      for (let j = 0; j < count; j++) {
        const t = 0.12 + (0.88 * j) / (count - 1);
        const p = t < 0.5
          ? base.map((b, q) => b + (mid[q]! - b) * (t / 0.5)) as Vec3
          : mid.map((m, q) => m + (tip[q]! - m) * ((t - 0.5) / 0.5)) as Vec3;
        const yaw = phase + j * 2.39996 + (rnd() - 0.5) * 0.5;
        // Bigger in the middle of the stem, small new leaves at the tip.
        const want = (170 + 140 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * (0.8 + rnd() * 0.35);
        const length = Math.max(90, Math.min(want, spread - Math.hypot(p[0], p[2])));
        leaves.push({
          at: p, yaw, pitch: -0.3 + (1 - t) * 1.15 + (rnd() - 0.5) * 0.35, roll: (rnd() - 0.5) * 0.7, length,
          material: t > 0.85 ? 2 : rnd() < 0.55 ? 0 : 1,
        });
      }
    }
    return { stems, leaves };
  }, [seed, height, pot, potH, spread]);
  return (
    <group>
      <Pot radius={pot} height={potH} k={k} />
      {stems.map(([a, m, b], i) => (
        <group key={i}>
          <Rod a={a} b={m} r={7} material={k.stem} />
          <Rod a={m} b={b} r={5} material={k.stem} />
        </group>
      ))}
      {leaves.map((l, i) => <Leaf key={i} l={l} k={k} />)}
    </group>
  );
}

/** A small shelf plant (peperomia habit): leaves on short stalks fanning out of the soil. */
export function ShelfPlant({ k, seed, height, pot }: { k: FoliageKit; seed: number; height: number; pot: number }) {
  const potH = Math.min(pot * 1.9, height * 0.45);
  const leaves = useMemo(() => {
    const rnd = seeded(seed);
    const out: Array<LeafPose & { stalk: [Vec3, Vec3] }> = [];
    const n = 11 + Math.floor(rnd() * 7);
    const crown = height - potH;
    for (let i = 0; i < n; i++) {
      const yaw = i * 2.39996 + rnd() * 0.4;
      const inner = i / n;
      // Inner leaves stand up and higher; outer ones lie out over the rim.
      const rise = crown * (0.25 + 0.5 * (1 - inner) * (0.7 + rnd() * 0.3));
      const out0: Vec3 = [Math.sin(yaw) * pot * 0.15, potH * 0.9, Math.cos(yaw) * pot * 0.15];
      const end: Vec3 = [Math.sin(yaw) * pot * (0.3 + 0.3 * inner), potH * 0.9 + rise * 0.55, Math.cos(yaw) * pot * (0.3 + 0.3 * inner)];
      const length = Math.min(crown * 0.6, pot * (0.85 + rnd() * 0.35));
      out.push({ at: end, yaw, pitch: -0.9 + inner * 1.6 + (rnd() - 0.5) * 0.3, roll: (rnd() - 0.5) * 0.6, length, material: rnd() < 0.4 ? 2 : rnd() < 0.6 ? 1 : 0, stalk: [out0, end] });
    }
    return out;
  }, [seed, height, pot, potH]);
  return (
    <group>
      <Pot radius={pot} height={potH} k={k} />
      {leaves.map((l, i) => (
        <group key={i}>
          <Rod a={l.stalk[0]} b={l.stalk[1]} r={2} material={k.stem} />
          <Leaf l={l} k={k} />
        </group>
      ))}
    </group>
  );
}
