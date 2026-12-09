import { useEffect, useMemo, type ReactNode } from "react";
import { Color, LatheGeometry, Vector2, type Material } from "three";
import type { Vec3 } from "../../lib/preview3d";
import type { PlacedProp } from "../../lib/scene/room";
import type { MaterialKit } from "./materials";
import { RBox } from "./shapes";

/**
 * The objects that give the room its use and the furniture its scale: sofa, rug, plant, lamps, island and stools,
 * bed, desk… Built from rounded boxes and lathed profiles with physical materials (fabric weave, oak grain, ceramic,
 * metal); neutral colours so the furniture stays the subject. Each prop is drawn facing +Z at the origin, in mm, then
 * placed and turned by the room layout.
 */

interface Kit {
  fabric: Material;
  fabricDark: Material;
  rug: Material;
  oak: Material;
  black: Material;
  brass: Material;
  ceramic: Material;
  terracotta: Material;
  stone: Material;
  paint: Material;
  leaf: Material;
  stem: Material;
  linen: Material;
  shade: Material;
  mirror: Material;
  fruit: Material;
  bulb: Material;
}

function useKit(kit: MaterialKit, onReady: () => void): Kit {
  return useMemo(() => ({
    fabric: kit.textured("prop-fabric", { color: new Color("#b9b2a6"), roughness: 1, sheen: 1, sheenRoughness: 0.7, sheenColor: new Color("#d9d3c8") }, "fabric", ["nor", "rough"], 0.9, onReady),
    fabricDark: kit.textured("prop-fabric-dark", { color: new Color("#6f6a63"), roughness: 1, sheen: 1, sheenRoughness: 0.65, sheenColor: new Color("#8d877e") }, "fabric", ["nor", "rough"], 0.9, onReady),
    rug: kit.textured("prop-rug", { color: new Color("#d8d1c4"), roughness: 1, sheen: 0.8, sheenRoughness: 0.8, sheenColor: new Color("#eee8dc") }, "carpet", ["diff", "nor", "rough"], 1, onReady),
    oak: kit.textured("prop-oak", { color: new Color("#ffffff"), roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.4 }, "oak", ["diff", "nor", "rough"], 0.4, onReady),
    black: kit.plain({ color: "#202122", metalness: 0.6, roughness: 0.42 }, "prop-black"),
    brass: kit.plain({ color: "#c7a463", metalness: 1, roughness: 0.25 }, "prop-brass"),
    ceramic: kit.plain({ color: "#efece6", roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.08 }, "prop-ceramic"),
    terracotta: kit.plain({ color: "#b8775a", roughness: 0.85 }, "prop-terracotta"),
    stone: kit.plain({ color: "#ebe8e2", roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12 }, "prop-stone"),
    paint: kit.plain({ color: "#cdc8be", roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.25 }, "prop-paint"),
    leaf: kit.plain({ color: "#2f4a24", roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: new Color("#6f8f4c") }, "prop-leaf"),
    stem: kit.plain({ color: "#4f5a35", roughness: 0.7 }, "prop-stem"),
    linen: kit.textured("prop-linen", { color: new Color("#f3f1ec"), roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new Color("#ffffff") }, "fabric", ["nor", "rough"], 0.7, onReady),
    shade: kit.plain({ color: "#f1ece2", roughness: 0.9, transmission: 0.35, thickness: 1, sheen: 0.6, sheenColor: new Color("#ffffff") }, "prop-shade"),
    mirror: kit.plain({ color: "#f4f5f6", metalness: 1, roughness: 0.02 }, "prop-mirror"),
    fruit: kit.plain({ color: "#e3a12f", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }, "prop-fruit"),
    bulb: kit.plain({ color: "#ffffff", emissive: new Color("#ffd9a8"), emissiveIntensity: 2, roughness: 0.3 }, "prop-bulb"),
  }), [kit, onReady]);
}

/** A lathed (turned) solid from a profile of [radius, height] points, mm. */
function Lathe({ profile, material, position, segments = 48, castShadow = true }: { profile: Array<[number, number]>; material: Material; position?: Vec3; segments?: number; castShadow?: boolean }) {
  const key = profile.flat().join(",");
  const geometry = useMemo(() => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments), [key, segments]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} position={position} castShadow={castShadow} receiveShadow />;
}

/** A rod between two points (legs, stems, cords). */
function Rod({ a, b, r, material }: { a: Vec3; b: Vec3; r: number; material: Material }) {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  // Turn +Y onto d.
  const yaw = Math.atan2(d[0], d[2]);
  const pitch = Math.acos(Math.max(-1, Math.min(1, d[1] / (len || 1))));
  return (
    <group position={mid} rotation={[0, yaw, 0]}>
      <mesh rotation={[pitch, 0, 0]} material={material} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, len, 16]} />
      </mesh>
    </group>
  );
}

function Ball({ position, scale, material }: { position: Vec3; scale: Vec3 | number; material: Material }) {
  return (
    <mesh position={position} scale={scale} material={material} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 20]} />
    </mesh>
  );
}

/** Seeded random numbers, so a plant looks the same from one render to the next. */
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function Sofa({ k }: { k: Kit }) {
  const w = 2200;
  const d = 940;
  return (
    <group>
      <RBox size={[w, 220, d - 40]} position={[0, 290, 0]} material={k.fabric} radius={30} />
      {[-1, 1].map((s) => <RBox key={s} size={[180, 620, d]} position={[s * (w / 2 - 90), 400, 0]} material={k.fabric} radius={50} />)}
      <RBox size={[w - 360, 520, 200]} position={[0, 620, -d / 2 + 110]} material={k.fabric} radius={45} />
      {[-1, 1].map((s) => <RBox key={`c${s}`} size={[(w - 380) / 2, 150, d - 250]} position={[s * ((w - 380) / 4 + 2), 470, 80]} material={k.fabric} radius={55} />)}
      {[-1, 1].map((s) => <RBox key={`b${s}`} size={[(w - 400) / 2, 420, 170]} position={[s * ((w - 400) / 4 + 4), 690, -d / 2 + 290]} rotation={[-0.16, 0, 0]} material={k.fabric} radius={70} />)}
      <RBox size={[480, 420, 130]} position={[-w / 2 + 470, 700, -d / 2 + 400]} rotation={[-0.25, 0.2, 0.05]} material={k.fabricDark} radius={60} />
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <RBox key={`l${sx}${sz}`} size={[40, 180, 40]} position={[sx! * (w / 2 - 70), 90, sz! * (d / 2 - 70)]} material={k.oak} radius={6} />)}
    </group>
  );
}

function CoffeeTable({ k }: { k: Kit }) {
  return (
    <group>
      <RBox size={[1100, 34, 600]} position={[0, 383, 0]} material={k.oak} tile={1830} radius={6} />
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <RBox key={`${sx}${sz}`} size={[30, 366, 30]} position={[sx! * 500, 183, sz! * 250]} material={k.black} radius={4} />)}
      <RBox size={[260, 30, 200]} position={[150, 415, -40]} rotation={[0, 0.25, 0]} material={k.fabricDark} radius={5} />
      <RBox size={[240, 22, 180]} position={[150, 441, -40]} rotation={[0, 0.1, 0]} material={k.linen} radius={4} />
      <Lathe profile={[[0, 0], [60, 0], [75, 40], [70, 120], [40, 170], [30, 200], [0, 200]]} material={k.ceramic} position={[-300, 400, 60]} />
    </group>
  );
}

function Rug({ k, size }: { k: Kit; size: [number, number] }) {
  return <RBox size={[size[0], 10, size[1]]} position={[0, 5, 0]} material={k.rug} tile={1000} radius={4} castShadow={false} />;
}

function Plant({ k, seed = 7 }: { k: Kit; seed?: number }) {
  // A rubber plant: a few upright stems, broad leaves alternating up each stem, the lower ones drooping more.
  const { stems, leaves } = useMemo(() => {
    const rnd = seeded(seed);
    const stems: Array<[Vec3, Vec3]> = [];
    const leaves: Array<{ at: Vec3; yaw: number; pitch: number; roll: number; s: Vec3 }> = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.8;
      const lean = 0.08 + rnd() * 0.12;
      const height = 950 + rnd() * 550;
      const base: Vec3 = [Math.cos(a) * 30, 360, Math.sin(a) * 30];
      const top: Vec3 = [base[0] + Math.cos(a) * height * lean, 360 + height, base[2] + Math.sin(a) * height * lean];
      const count = 9 + Math.floor(rnd() * 4);
      for (let j = 0; j < count; j++) {
        const t = 0.12 + (0.86 * j) / (count - 1);
        const at: Vec3 = [base[0] + (top[0] - base[0]) * t, base[1] + (top[1] - base[1]) * t, base[2] + (top[2] - base[2]) * t];
        const yaw = a + (j % 2 ? 1 : -1) * (0.9 + rnd() * 0.8) + rnd() * 0.3;
        const size = 0.75 + 0.35 * (1 - Math.abs(t - 0.7));
        leaves.push({ at, yaw, pitch: 0.35 + (1 - t) * 0.6 + rnd() * 0.25, roll: (rnd() - 0.5) * 0.5, s: [46 * size, 2.5, 118 * size] });
      }
      // The stem ends in its top leaf.
      stems.push([base, [base[0] + (top[0] - base[0]) * 0.98, base[1] + (top[1] - base[1]) * 0.98, base[2] + (top[2] - base[2]) * 0.98]]);
    }
    return { stems, leaves };
  }, [seed]);
  return (
    <group>
      <Lathe profile={[[0, 0], [130, 0], [150, 20], [175, 380], [182, 400], [168, 400], [160, 380], [0, 380]]} material={k.ceramic} />
      <Lathe profile={[[0, 350], [160, 350], [160, 352], [0, 352]]} material={k.stem} castShadow={false} />
      {stems.map(([a, b], i) => <Rod key={i} a={a} b={b} r={5} material={k.stem} />)}
      {leaves.map((l, i) => (
        // The leaf's base sits on the stem; it reaches out along its own +Z, drooping by `pitch`.
        <group key={i} position={l.at} rotation={[0, l.yaw, 0]}>
          <group rotation={[l.pitch, 0, l.roll]}>
            <Ball position={[0, 0, l.s[2] * 0.95]} scale={l.s} material={k.leaf} />
            <Rod a={[0, 0, 0]} b={[0, 0, l.s[2] * 0.2]} r={3} material={k.stem} />
          </group>
        </group>
      ))}
    </group>
  );
}

function FloorLamp({ k }: { k: Kit }) {
  return (
    <group>
      <Lathe profile={[[0, 0], [150, 0], [150, 14], [20, 22], [0, 22]]} material={k.black} />
      <Rod a={[0, 20, 0]} b={[0, 1420, 0]} r={9} material={k.black} />
      <Lathe profile={[[195, 1300], [130, 1600], [128, 1600], [193, 1300]]} material={k.shade} segments={64} />
    </group>
  );
}

function Counter({ k }: { k: Kit }) {
  // A run of base units with a stone worktop, along a wall: its length along local X, its back at −Z.
  const l = 1400;
  const d = 620;
  return (
    <group>
      <RBox size={[l, 840, d - 40]} position={[0, 420 + 10, 0]} material={k.paint} radius={2} />
      <RBox size={[l - 20, 100, d - 120]} position={[0, 50, 0]} material={k.black} radius={1} />
      <RBox size={[l + 40, 30, d + 20]} position={[0, 885, 10]} material={k.stone} radius={3} />
      {[-1, 0, 1].map((s) => <RBox key={s} size={[3, 700, 3]} position={[s * (l / 3), 470, d / 2 - 18]} material={k.black} radius={0.5} />)}
      {[-1, 0, 1].map((s) => <RBox key={`h${s}`} size={[160, 10, 22]} position={[s * (l / 3) + l / 6 - 120, 790, d / 2 - 2]} material={k.black} radius={3} />)}
    </group>
  );
}

function Stool({ k }: { k: Kit }) {
  const h = 650;
  return (
    <group>
      <Lathe profile={[[0, h - 30], [180, h - 30], [185, h - 10], [175, h], [0, h]]} material={k.oak} />
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        return <Rod key={i} a={[Math.cos(a) * 110, h - 30, Math.sin(a) * 110]} b={[Math.cos(a) * 190, 0, Math.sin(a) * 190]} r={11} material={k.black} />;
      })}
      <Lathe profile={[[150, 240], [160, 240], [160, 252], [150, 252]]} material={k.black} />
    </group>
  );
}

function Pendant({ k, drop }: { k: Kit; drop: number }) {
  // Hangs from the ceiling (the prop's origin): a cord and a metal dome.
  return (
    <group>
      <Lathe profile={[[0, 0], [60, 0], [60, -20], [0, -20]]} material={k.black} />
      <Rod a={[0, -20, 0]} b={[0, -drop, 0]} r={2.5} material={k.black} />
      <Lathe profile={[[30, -drop], [60, -drop - 40], [150, -drop - 200], [160, -drop - 230], [154, -drop - 230], [144, -drop - 200], [55, -drop - 45], [0, -drop - 40]]} material={k.black} segments={64} />
      <Ball position={[0, -drop - 120, 0]} scale={45} material={k.bulb} />
    </group>
  );
}

function Bowl({ k }: { k: Kit }) {
  return (
    <group>
      <Lathe profile={[[0, 0], [70, 0], [130, 50], [150, 95], [143, 97], [122, 55], [0, 12]]} material={k.ceramic} />
      <Ball position={[-35, 65, 10]} scale={42} material={k.fruit} />
      <Ball position={[40, 62, -20]} scale={40} material={k.fruit} />
      <Ball position={[10, 70, 50]} scale={38} material={k.fruit} />
      <Ball position={[5, 115, 0]} scale={39} material={k.fruit} />
    </group>
  );
}

function Bed({ k }: { k: Kit }) {
  const w = 1600;
  const l = 2050;
  return (
    <group>
      {/* Head at −Z (against the wall). */}
      <RBox size={[w + 60, 1000, 60]} position={[0, 500, -l / 2 - 30]} material={k.fabric} radius={20} />
      <RBox size={[w + 40, 260, l]} position={[0, 160, 0]} material={k.oak} tile={1830} radius={5} grain={2} />
      <RBox size={[w, 220, l - 40]} position={[0, 400, 0]} material={k.linen} radius={40} />
      <RBox size={[w + 40, 90, l * 0.68]} position={[0, 545, l * 0.16]} rotation={[0.01, 0, 0]} material={k.linen} radius={45} />
      <RBox size={[w + 20, 40, 420]} position={[0, 600, l * 0.36]} material={k.fabricDark} radius={18} />
      {[-1, 1].map((s) => <RBox key={s} size={[680, 160, 420]} position={[s * 380, 600, -l / 2 + 260]} rotation={[-0.35, 0, 0]} material={k.linen} radius={70} />)}
    </group>
  );
}

function Nightstand({ k }: { k: Kit }) {
  return (
    <group>
      <RBox size={[460, 420, 400]} position={[0, 330, 0]} material={k.oak} tile={1830} radius={3} />
      <RBox size={[440, 2, 6]} position={[0, 420, 200]} material={k.black} radius={0.5} />
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <RBox key={`${sx}${sz}`} size={[24, 120, 24]} position={[sx! * 205, 60, sz! * 175]} material={k.black} radius={3} />)}
    </group>
  );
}

function TableLamp({ k }: { k: Kit }) {
  return (
    <group>
      <Lathe profile={[[0, 0], [70, 0], [95, 90], [90, 180], [40, 240], [12, 260], [0, 260]]} material={k.ceramic} />
      <Rod a={[0, 255, 0]} b={[0, 330, 0]} r={5} material={k.brass} />
      <Lathe profile={[[170, 280], [125, 470], [123, 470], [168, 280]]} material={k.shade} segments={64} />
    </group>
  );
}

function Desk({ k }: { k: Kit }) {
  const l = 1400;
  const d = 700;
  return (
    <group>
      <RBox size={[l, 28, d]} position={[0, 726, 0]} material={k.oak} tile={1830} radius={4} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <RBox size={[20, 712, 20]} position={[s * (l / 2 - 60), 356, -d / 2 + 50]} material={k.black} radius={3} />
          <RBox size={[20, 712, 20]} position={[s * (l / 2 - 60), 356, d / 2 - 50]} material={k.black} radius={3} />
          <RBox size={[20, 20, d - 80]} position={[s * (l / 2 - 60), 690, 0]} material={k.black} radius={3} />
        </group>
      ))}
      <RBox size={[330, 20, 240]} position={[200, 750, 0]} rotation={[0, 0.2, 0]} material={k.fabricDark} radius={3} />
    </group>
  );
}

function Chair({ k }: { k: Kit }) {
  return (
    <group>
      <RBox size={[440, 30, 420]} position={[0, 455, 0]} material={k.oak} tile={1830} radius={8} />
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <Rod key={`${sx}${sz}`} a={[sx! * 190, 440, sz! * 175]} b={[sx! * 205, 0, sz! * 195]} r={14} material={k.oak} />)}
      {[-1, 1].map((s) => <Rod key={`b${s}`} a={[s * 190, 440, -185]} b={[s * 200, 820, -215]} r={13} material={k.oak} />)}
      <RBox size={[420, 110, 22]} position={[0, 760, -205]} rotation={[-0.08, 0, 0]} material={k.oak} tile={1830} radius={6} />
    </group>
  );
}

function Bench({ k }: { k: Kit }) {
  return (
    <group>
      <RBox size={[1100, 36, 380]} position={[0, 432, 0]} material={k.oak} tile={1830} radius={6} />
      <RBox size={[1000, 60, 340]} position={[0, 480, 0]} material={k.fabric} radius={25} />
      {[-1, 1].map((s) => <RBox key={s} size={[36, 414, 340]} position={[s * 500, 207, 0]} material={k.oak} tile={1830} radius={6} />)}
    </group>
  );
}

function Mirror({ k }: { k: Kit }) {
  return (
    <group>
      <Lathe profile={[[0, 0], [360, 0], [360, 18], [0, 18]]} material={k.brass} segments={96} />
      <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 19]}>
        <mesh material={k.mirror}>
          <cylinderGeometry args={[345, 345, 2, 96]} />
        </mesh>
      </group>
    </group>
  );
}

function CoatRack({ k }: { k: Kit }) {
  return (
    <group>
      <Lathe profile={[[0, 0], [180, 0], [180, 12], [0, 12]]} material={k.black} />
      <Rod a={[0, 10, 0]} b={[0, 1750, 0]} r={14} material={k.oak} />
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2;
        return <Rod key={i} a={[0, 1640, 0]} b={[Math.cos(a) * 150, 1720, Math.sin(a) * 150]} r={8} material={k.oak} />;
      })}
      <RBox size={[300, 700, 60]} position={[60, 1300, 120]} rotation={[0.08, 0.6, 0.04]} material={k.fabricDark} radius={28} />
    </group>
  );
}

export function Props({ props, kit, ceiling, onReady }: { props: readonly PlacedProp[]; kit: MaterialKit; ceiling: number; onReady: () => void }) {
  const k = useKit(kit, onReady);
  const draw = (p: PlacedProp, i: number): ReactNode => {
    switch (p.kind) {
      case "sofa": return <Sofa k={k} />;
      case "coffeeTable": return <CoffeeTable k={k} />;
      case "rug": return <Rug k={k} size={[2600, 1800]} />;
      case "runner": return <Rug k={k} size={[2200, 800]} />;
      case "plant": return <Plant k={k} seed={7 + i} />;
      case "floorLamp": return <FloorLamp k={k} />;
      case "counter": return <Counter k={k} />;
      case "stool": return <Stool k={k} />;
      case "pendant": return <Pendant k={k} drop={Math.max(400, ceiling - 1750)} />;
      case "bowl": return <Bowl k={k} />;
      case "bed": return <Bed k={k} />;
      case "nightstand": return <Nightstand k={k} />;
      case "tableLamp": return <TableLamp k={k} />;
      case "desk": return <Desk k={k} />;
      case "chair": return <Chair k={k} />;
      case "bench": return <Bench k={k} />;
      case "mirror": return <Mirror k={k} />;
      case "coatRack": return <CoatRack k={k} />;
    }
  };
  return (
    <>
      {props.map((p, i) => (
        <group key={`${p.kind}${i}`} position={p.position} rotation={[0, p.rotation, 0]}>
          {draw(p, i)}
        </group>
      ))}
    </>
  );
}

