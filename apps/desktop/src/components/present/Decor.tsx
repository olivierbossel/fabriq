import type { CabinetPlacement, ResolvedCabinet } from "@timbr/engine";
import { useMemo } from "react";
import { Color, type Material } from "three";
import { BOOK_COLOURS, BOX_COLOURS, CERAMIC_COLOURS, furnitureDecor, type DecorItem } from "../../lib/scene/decor";
import { foliageKit, ShelfPlant, type FoliageKit } from "./Foliage";
import type { MaterialKit } from "./materials";
import { Lathe, RBox } from "./shapes";

/**
 * Shelf styling (Present mode only): the decor of `lib/scene/decor.ts` drawn with the kit's materials. Books have cloth
 * covers and paper edges; ceramics are turned, some glazed and some matt; boxes are covered in linen. In the
 * furniture's coordinates (the same group as the furniture).
 */

interface DecorKit {
  covers: Material[];
  pages: Material;
  ceramics: Material[];
  boxes: Material[];
  foliage: FoliageKit;
}

function useDecorKit(kit: MaterialKit, onReady: () => void): DecorKit {
  return useMemo(() => {
    const ceramics = CERAMIC_COLOURS.map((c, i) => kit.plain(
      // Every other glaze is glossy; the rest are matt stoneware.
      i % 2 ? { color: c, roughness: 0.55, clearcoat: 0.1 } : { color: c, roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.1 },
      `decor-ceramic-${i}`,
    ));
    return {
      covers: BOOK_COLOURS.map((c, i) => kit.plain({ color: c, roughness: 0.68, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new Color(c).lerp(new Color("#ffffff"), 0.4) }, `decor-book-${i}`)),
      pages: kit.plain({ color: "#ede6d6", roughness: 0.92 }, "decor-pages"),
      ceramics,
      boxes: BOX_COLOURS.map((c, i) => kit.textured(`decor-box-${i}`, { color: new Color(c), roughness: 0.85, sheen: 0.3, sheenColor: new Color("#ffffff") }, "fabric", ["nor", "rough"], 0.4, onReady)),
      foliage: foliageKit(kit, ceramics[0]!),
    };
  }, [kit, onReady]);
}

/** Vase outlines (radius, height as fractions): a bottle, an ovoid and a straight cylinder with a lip. */
const VASES: Array<Array<[number, number]>> = [
  [[0, 0], [0.7, 0], [0.95, 0.12], [1, 0.38], [0.8, 0.62], [0.34, 0.78], [0.3, 0.97], [0.36, 1], [0.27, 1], [0.24, 0.86], [0, 0.86]],
  [[0, 0], [0.62, 0], [0.92, 0.18], [1, 0.45], [0.88, 0.78], [0.6, 0.96], [0.62, 1], [0.54, 1], [0.5, 0.94], [0, 0.94]],
  [[0, 0], [0.9, 0], [0.94, 0.04], [0.96, 0.96], [1, 1], [0.88, 1], [0.86, 0.97], [0, 0.97]],
];
const BOWL: Array<[number, number]> = [[0, 0], [0.45, 0], [0.8, 0.35], [1, 0.95], [0.97, 1], [0.92, 0.98], [0.74, 0.45], [0, 0.14]];

const scaled = (profile: Array<[number, number]>, r: number, h: number) => profile.map(([x, y]) => [x * r, y * h] as [number, number]);

function Item({ it, k }: { it: DecorItem; k: DecorKit }) {
  switch (it.kind) {
    case "book": {
      const c = k.covers[it.color]!;
      // Faces +X, −X, +Y, −Y, +Z, −Z: covers on the sides, paper on top, bottom and fore-edge, the spine to the front.
      return (
        <group position={it.position} rotation={[0, 0, it.tilt]}>
          <RBox size={it.size} position={[0, it.size[1] / 2, 0]} material={[c, c, k.pages, k.pages, c, k.pages]} radius={1.2} />
        </group>
      );
    }
    case "lyingBook": {
      const c = k.covers[it.color]!;
      return (
        <group position={it.position} rotation={[0, it.yaw, 0]}>
          <RBox size={it.size} position={[0, it.size[1] / 2, 0]} material={[k.pages, k.pages, c, c, c, k.pages]} radius={1.2} />
        </group>
      );
    }
    case "vase":
      return <Lathe position={it.position} profile={scaled(VASES[it.shape % VASES.length]!, it.radius, it.height)} material={k.ceramics[it.color]!} segments={32} />;
    case "bowl":
      return <Lathe position={it.position} profile={scaled(BOWL, it.radius, it.height)} material={k.ceramics[it.color]!} segments={40} />;
    case "plant":
      return (
        <group position={it.position}>
          <ShelfPlant k={k.foliage} seed={it.seed} height={it.height} pot={it.radius} />
        </group>
      );
    case "box": {
      const [w, h, d] = it.size;
      const m = k.boxes[it.color]!;
      // A lidded box: the lid a little wider than the body.
      return (
        <group position={it.position} rotation={[0, it.yaw, 0]}>
          <RBox size={[w - 4, h - 22, d - 4]} position={[0, (h - 22) / 2, 0]} material={m} tile={300} radius={2} />
          <RBox size={[w, 24, d]} position={[0, h - 12, 0]} material={m} tile={300} radius={2.5} />
        </group>
      );
    }
  }
}

export function ShelfDecor({ cabinets, placements, kit, onReady }: {
  cabinets: readonly ResolvedCabinet[];
  placements: readonly CabinetPlacement[];
  kit: MaterialKit;
  onReady: () => void;
}) {
  const k = useDecorKit(kit, onReady);
  const items = useMemo(() => furnitureDecor(cabinets, placements), [cabinets, placements]);
  return <>{items.map((it, i) => <Item key={i} it={it} k={k} />)}</>;
}
