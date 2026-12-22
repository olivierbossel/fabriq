/** Thicknesses per kind of piece: the workshop's (profile) and a cabinet's (editor). English, the reference. */
export const thicknessEn = {
  title: "Thicknesses",
  hint: "The thickness of each kind of piece. Another thickness than its board's takes the same panel at that thickness, and adds the generic panel when the profile has none.",
  kinds: { side: "Sides", top: "Top", bottom: "Bottom", upright: "Uprights", divider: "Dividers", shelf: "Shelves", back: "Back" },
  /** The choice that keeps the board's own thickness. */
  board: (mm: number) => `Board's · ${mm} mm`,
  /** The workshop's value, on a cabinet. */
  workshop: (mm: number) => `Workshop · ${mm} mm`,
  mm: (mm: number) => `${mm} mm`,
  /** A thickness whose panel the profile does not have yet. */
  adds: (mm: number, panel: string) => `${mm} mm · adds ${panel}`,
  cabinetHint: "Of this cabinet's pieces, over the workshop's.",
  history: (kind: string) => `Thickness · ${kind}`,
};
