import type { Board, PartLayout, PartLine } from "@timbr/engine";
import { useMemo } from "react";
import { flatFills, flatPieces, lineGrain, type FlatFillOf, type GrainAxis, type TextureOf } from "../lib/textures/flat";
import type { FlatView } from "../lib/session";
import { loadTexture, peekTexture, useTexturesVersion, type FinishOf } from "../lib/textures/service";

/** A texture's record for a drawing, asked for when it is not loaded yet. */
export const flatTextureOf: TextureOf = (id) => {
  const r = peekTexture(id);
  if (r === undefined) void loadTexture(id);
  return r && r.texture;
};

/** The fills of a drawing (by default the front view), or null while textures are off. */
export function useFlatFills(on: boolean, layout: PartLayout | undefined, boards: readonly Board[], finishOf: FinishOf, view: FlatView = "front"): FlatFillOf | null {
  const version = useTexturesVersion();
  return useMemo(() => (on && layout ? flatFills(layout, boards, finishOf, flatTextureOf, view) : null), [on, layout, boards, finishOf, version, view]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Which way the grain of a parts-list line runs in the furniture, or null while textures are off. */
export function useLineGrain(on: boolean, layout: PartLayout | undefined, boards: readonly Board[], finishOf: FinishOf): ((line: PartLine) => GrainAxis | null) | null {
  const version = useTexturesVersion();
  return useMemo(() => {
    if (!on || !layout) return null;
    const { byKey } = flatPieces(layout);
    return (line) => lineGrain(byKey, line, boards, finishOf, flatTextureOf);
  }, [on, layout, boards, finishOf, version]); // eslint-disable-line react-hooks/exhaustive-deps
}
