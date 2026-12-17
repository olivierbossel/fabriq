import { useMemo, type ReactNode } from "react";
import { Color, type Material } from "three";
import { OBJECT_SIZES } from "../../lib/scene/objects";
import type { PlacedProp } from "../../lib/scene/room";
import type { CarcassHandlers } from "./FurnitureModel";
import type { MaterialKit } from "./materials";
import { COUNTER_LENGTH, type PropKind } from "../../lib/scene/presets";
import { FloorPlant, foliageKit, type FoliageKit } from "./Foliage";
import { Ball, Lathe, RBox, Rod } from "./shapes";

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
  stem: Material;
  steel: Material;
  steelDark: Material;
  hob: Material;
  ring: Material;
  foliage: FoliageKit;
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
    stem: kit.plain({ color: "#4f5a35", roughness: 0.7 }, "prop-stem"),
    steel: kit.plain({ color: "#c9ccce", metalness: 1, roughness: 0.22, anisotropy: 0.6 }, "prop-steel"),
    steelDark: kit.plain({ color: "#8e9294", metalness: 1, roughness: 0.38 }, "prop-steel-dark"),
    hob: kit.plain({ color: "#0e0f10", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }, "prop-hob"),
    ring: kit.plain({ color: "#4a4c4e", roughness: 0.4 }, "prop-hob-ring"),
    foliage: foliageKit(kit, kit.plain({ color: "#ece8e0", roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3 }, "prop-pot")),
    linen: kit.textured("prop-linen", { color: new Color("#f3f1ec"), roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new Color("#ffffff") }, "fabric", ["nor", "rough"], 0.7, onReady),
    shade: kit.plain({ color: "#f1ece2", roughness: 0.9, transmission: 0.35, thickness: 1, sheen: 0.6, sheenColor: new Color("#ffffff") }, "prop-shade"),
    mirror: kit.plain({ color: "#f4f5f6", metalness: 1, roughness: 0.02 }, "prop-mirror"),
    fruit: kit.plain({ color: "#e3a12f", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }, "prop-fruit"),
    bulb: kit.plain({ color: "#ffffff", emissive: new Color("#ffd9a8"), emissiveIntensity: 2, roughness: 0.3 }, "prop-bulb"),
  }), [kit, onReady]);
}

function Sofa({ k }: { k: Kit }) {
  // Proportions of a real three-seater: seat at about 450 mm, arms at 620, back cushions to about 850; oak legs.
  const w = 2200;
  const d = 940;
  const arm = 150;
  const inner = w - 2 * arm;
  const backDepth = 180;
  return (
    <group>
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => <RBox key={`l${sx}${sz}`} size={[34, 110, 34]} position={[sx! * (w / 2 - 60), 55, sz! * (d / 2 - 60)]} material={k.oak} radius={5} />)}
      <RBox size={[w, 210, d]} position={[0, 215, 0]} material={k.fabric} radius={28} />
      {[-1, 1].map((s) => <RBox key={s} size={[arm, 510, d]} position={[s * (w / 2 - arm / 2), 365, 0]} material={k.fabric} radius={48} />)}
      <RBox size={[inner, 470, backDepth]} position={[0, 555, -d / 2 + backDepth / 2]} material={k.fabric} radius={40} />
      {[-1, 1].map((s) => <RBox key={`c${s}`} size={[inner / 2 - 4, 140, d - backDepth - 10]} position={[s * (inner / 4), 390, (backDepth + 10) / 2 - 5]} material={k.fabric} radius={50} />)}
      {[-1, 1].map((s) => <RBox key={`b${s}`} size={[inner / 2 - 8, 420, 170]} position={[s * (inner / 4), 650, -d / 2 + backDepth + 70]} rotation={[-0.14, 0, 0]} material={k.fabric} radius={70} />)}
      <RBox size={[430, 410, 130]} position={[-inner / 2 + 230, 655, -d / 2 + backDepth + 190]} rotation={[-0.28, 0.22, 0.05]} material={k.fabricDark} radius={60} />
      <RBox size={[400, 390, 120]} position={[inner / 2 - 220, 650, -d / 2 + backDepth + 185]} rotation={[-0.3, -0.18, -0.04]} material={k.linen} radius={60} />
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
  return <FloorPlant k={k.foliage} seed={seed} />;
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
  // A run of base units with a stone worktop and a backsplash, along a wall: its length along local X, its back at −Z.
  // On the worktop: an inset sink with a tap, a glass-ceramic hob, a utensil crock and a cutting board.
  const l = COUNTER_LENGTH;
  const d = 620;
  const top = 900;
  const back = -d / 2;
  const sinkX = -l / 2 + 330;
  const hobX = 200;
  return (
    <group>
      <RBox size={[l, 840, d - 40]} position={[0, 420 + 10, 0]} material={k.paint} radius={2} />
      <RBox size={[l - 20, 100, d - 120]} position={[0, 50, 0]} material={k.black} radius={1} />
      <RBox size={[l + 40, 30, d + 20]} position={[0, top - 15, 10]} material={k.stone} radius={3} />
      <RBox size={[l + 40, 560, 12]} position={[0, top + 280, back + 6]} material={k.stone} radius={2} />
      {[-1, 0, 1].map((s) => <RBox key={s} size={[3, 700, 3]} position={[s * (l / 3), 470, d / 2 - 18]} material={k.black} radius={0.5} />)}
      {[-1, 0, 1].map((s) => <RBox key={`h${s}`} size={[160, 10, 22]} position={[s * (l / 3) + l / 6 - 120, 790, d / 2 - 2]} material={k.black} radius={3} />)}
      {/* Sink: a steel rim, a darker basin floor, and a gooseneck tap at the back. */}
      <RBox size={[520, 3, 430]} position={[sinkX, top + 1.5, 20]} material={k.steel} radius={1} />
      <RBox size={[460, 2, 370]} position={[sinkX, top + 3, 20]} material={k.steelDark} radius={8} castShadow={false} />
      <Lathe profile={[[0, 0], [28, 0], [26, 30], [0, 30]]} material={k.steel} position={[sinkX, top, back + 75]} />
      <Rod a={[sinkX, top + 28, back + 75]} b={[sinkX, top + 300, back + 75]} r={11} material={k.steel} />
      <Rod a={[sinkX, top + 300, back + 75]} b={[sinkX, top + 330, back + 150]} r={11} material={k.steel} />
      <Rod a={[sinkX, top + 330, back + 150]} b={[sinkX, top + 250, back + 250]} r={11} material={k.steel} />
      {/* Hob: black glass with four rings. */}
      <RBox size={[580, 6, 510]} position={[hobX, top + 3, 20]} material={k.hob} radius={2} />
      {([[-130, -110, 95], [-130, 120, 75], [140, -110, 75], [140, 120, 105]] as const).map(([x, z, r]) => (
        <Lathe key={`${x}${z}`} profile={[[r - 5, 0], [r, 0], [r, 0.6], [r - 5, 0.6]]} material={k.ring} position={[hobX + x, top + 6.1, 20 + z]} castShadow={false} />
      ))}
      {/* A utensil crock with wooden spoons, and a cutting board leaning on the backsplash. */}
      <Lathe profile={[[0, 0], [52, 0], [58, 150], [54, 150], [48, 12], [0, 12]]} material={k.ceramic} position={[-100, top, back + 90]} />
      {([[-0.18, 0.1], [0.12, -0.15], [0.05, 0.2]] as const).map(([a, b], i) => (
        <group key={i} position={[-100, top + 20, back + 90]} rotation={[b, 0, a]}>
          <Rod a={[0, 0, 0]} b={[0, 280, 0]} r={6} material={k.oak} />
          <Ball position={[0, 290, 0]} scale={[22, 34, 9]} material={k.oak} />
        </group>
      ))}
      <RBox size={[300, 380, 18]} position={[-330, top + 186, back + 40]} rotation={[-0.12, 0, 0]} material={k.oak} tile={600} radius={6} />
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
  // Layered bedding: a fitted sheet on the mattress, a duvet turned back at the head, a throw across the foot, two
  // pillows and a cushion, in front of an upholstered headboard. Head at −Z (against the wall).
  const w = 1600;
  const l = 2050;
  const mattress = 520;
  const duvetFrom = -l / 2 + 560;
  return (
    <group>
      <RBox size={[w + 80, 1050, 90]} position={[0, 525, -l / 2 - 45]} material={k.fabric} radius={30} />
      <RBox size={[w + 40, 260, l]} position={[0, 160, 0]} material={k.oak} tile={1830} radius={5} grain={2} />
      <RBox size={[w, 230, l - 40]} position={[0, mattress - 115, 0]} material={k.linen} radius={40} />
      <RBox size={[w + 70, 80, l / 2 - duvetFrom + 30]} position={[0, mattress + 30, (duvetFrom + l / 2 + 30) / 2]} material={k.linen} radius={40} />
      <RBox size={[w + 74, 34, 240]} position={[0, mattress + 82, duvetFrom + 120]} rotation={[0.04, 0, 0]} material={k.linen} radius={16} />
      <RBox size={[w + 90, 26, 460]} position={[0, mattress + 82, l / 2 - 260]} material={k.fabricDark} radius={12} />
      {[-1, 1].map((s) => <RBox key={s} size={[700, 170, 460]} position={[s * 385, mattress + 70, -l / 2 + 290]} rotation={[-0.32, s * 0.03, 0]} material={k.linen} radius={75} />)}
      <RBox size={[480, 360, 140]} position={[-120, mattress + 150, -l / 2 + 490]} rotation={[-0.36, 0.08, 0]} material={k.fabric} radius={60} />
    </group>
  );
}

function SideTable({ k }: { k: Kit }) {
  // A round side table beside the sofa: oak top on a black stem and base, a mug and a book on it.
  const h = 540;
  return (
    <group>
      <Lathe profile={[[0, 0], [180, 0], [180, 10], [40, 18], [0, 18]]} material={k.black} />
      <Rod a={[0, 15, 0]} b={[0, h - 24, 0]} r={20} material={k.black} />
      <Lathe profile={[[0, h - 24], [250, h - 24], [252, h - 20], [252, h - 4], [248, h], [0, h]]} material={k.oak} segments={64} />
      <RBox size={[220, 26, 160]} position={[-40, h + 13, -30]} rotation={[0, 0.3, 0]} material={k.fabricDark} radius={3} />
      <Lathe profile={[[0, 0], [40, 0], [44, 95], [40, 95], [36, 8], [0, 8]]} material={k.ceramic} position={[110, h, 60]} />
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
      {/* Turned up to hang on the wall, like the glass. */}
      <group rotation={[Math.PI / 2, 0, 0]}>
        <Lathe profile={[[0, 0], [360, 0], [360, 18], [0, 18]]} material={k.brass} segments={96} />
      </group>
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

/** The footprint of the object being edited, drawn on the floor. */
function Footprint({ kind }: { kind: PropKind }) {
  const { hx, hz } = OBJECT_SIZES[kind];
  return <FloorMark hx={hx} hz={hz} />;
}

/** A frame on the floor around what stands there (half sizes): what is selected, or pointed at in a list. */
export function FloorMark({ hx, hz }: { hx: number; hz: number }) {
  const w = 14;
  const x = hx + 30;
  const z = hz + 30;
  const bar = (size: [number, number], at: [number, number]) => (
    <mesh position={[at[0], 14, at[1]]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={size} />
      <meshBasicMaterial color="#2f7d57" />
    </mesh>
  );
  return <group>{bar([2 * x, w], [0, z])}{bar([2 * x, w], [0, -z])}{bar([w, 2 * z], [x, 0])}{bar([w, 2 * z], [-x, 0])}</group>;
}

/** The objects of the room; with `handlers` they can be picked and dragged (the Scene step). */
export function Props({ props, kit, ceiling, selected = null, lit = null, handlers, onReady }: {
  props: readonly PlacedProp[];
  kit: MaterialKit;
  ceiling: number;
  selected?: string | null;
  /** Pointed at in a list. */
  lit?: string | null;
  handlers?: ((id: string) => CarcassHandlers | undefined) | undefined;
  onReady: () => void;
}) {
  const k = useKit(kit, onReady);
  const draw = (p: PlacedProp, i: number): ReactNode => {
    switch (p.kind) {
      case "sofa": return <Sofa k={k} />;
      case "coffeeTable": return <CoffeeTable k={k} />;
      case "rug": return <Rug k={k} size={[2600, 1800]} />;
      case "runner": return <Rug k={k} size={[2200, 800]} />;
      // Seeded by its rank among the plants, so other props coming and going do not reshape it.
      case "plant": return <Plant k={k} seed={p.seed ?? 7 + props.slice(0, i).filter((q) => q.kind === "plant").length} />;
      case "floorLamp": return <FloorLamp k={k} />;
      case "counter": return <Counter k={k} />;
      case "stool": return <Stool k={k} />;
      case "pendant": return <Pendant k={k} drop={Math.max(400, ceiling - 1750)} />;
      case "bowl": return <Bowl k={k} />;
      case "bed": return <Bed k={k} />;
      case "sideTable": return <SideTable k={k} />;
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
        <group key={p.id ?? `${p.kind}${i}`} position={p.position} rotation={[0, p.rotation, 0]} {...(p.id ? handlers?.(p.id) : undefined)}>
          {draw(p, i)}
          {p.id && (p.id === selected || p.id === lit) && p.kind !== "mirror" && p.kind !== "pendant" && <Footprint kind={p.kind} />}
        </group>
      ))}
    </>
  );
}

