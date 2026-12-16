import type { Board } from "./profile.ts";

/**
 * Generic panels: the board types a workshop cuts whatever the manufacturer, by type and thickness. The panel is the
 * technical choice (type, thickness, sheet, grain); its look is a texture given to the board or to each piece. A workshop
 * copies the ones it uses into its own list.
 *
 * DRAFT: common sizes, not a supplier's range, to be replaced by the workshop's own list. No prices.
 */

export const GENERIC_PANELS = ["melamine", "mdf", "plywood", "hdf", "compact"] as const;
export type GenericPanel = (typeof GENERIC_PANELS)[number];

interface Range extends Pick<Board, "kind" | "name" | "color" | "sheetLength" | "sheetWidth" | "grain" | "densityKgM3"> {
  code: string;
  thicknesses: number[];
}

const RANGES: Record<GenericPanel, Range> = {
  melamine: { code: "MEL", name: "Melamine chipboard", kind: "chipboard", color: "#e9e7e1", thicknesses: [8, 10, 16, 18, 19, 22, 25], sheetLength: 2800, sheetWidth: 2070, grain: false, densityKgM3: 650 },
  mdf: { code: "MDF", name: "MDF", kind: "mdf", color: "#c9ad86", thicknesses: [10, 16, 19, 22, 25], sheetLength: 2800, sheetWidth: 2070, grain: false, densityKgM3: 750 },
  plywood: { code: "PLY", name: "Plywood", kind: "plywood", color: "#dcc39a", thicknesses: [9, 12, 15, 18, 21], sheetLength: 2500, sheetWidth: 1250, grain: true, densityKgM3: 680 },
  hdf: { code: "HDF", name: "HDF", kind: "hdf", color: "#8a6a4c", thicknesses: [3], sheetLength: 2800, sheetWidth: 2070, grain: false, densityKgM3: 850 },
  compact: { code: "HPL", name: "Compact laminate", kind: "other", color: "#5c5f63", thicknesses: [12, 13], sheetLength: 3050, sheetWidth: 1300, grain: false, densityKgM3: 1400 },
};

/** The generic panels, by type then thickness. Their names are in English; the app gives them in its language. */
export const STANDARD_BOARDS: readonly (Board & { generic: GenericPanel })[] = GENERIC_PANELS.flatMap((generic) => {
  const { code, thicknesses, ...r } = RANGES[generic];
  return thicknesses.map((thickness) => ({ id: `${code}-${thickness}`, generic, ...r, thickness, sheetTrim: 10, sheetPrice: 0, wasteFactor: 0.15, chargeFullSheets: false }));
});
