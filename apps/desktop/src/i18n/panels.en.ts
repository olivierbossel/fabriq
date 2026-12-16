/** Generic panels: the list to add from, and their names (English, the reference). */
export const panelsEn = {
  title: "Generic panels",
  add: "Add generic panels…",
  hint: "Common types and thicknesses, with no decor. Untick what you do not use; give each one its texture in the project.",
  all: "Select all",
  none: "Select none",
  present: "In your list",
  submit: (n: number) => (n === 1 ? "Add 1 panel" : `Add ${n} panels`),
  added: (n: number) => (n === 1 ? "1 panel added to the profile" : `${n} panels added to the profile`),
  failed: (e: string) => `The panels were not added: ${e}`,
  cancel: "Cancel",
  empty: "No generic panel in the company profile yet.",
  group: "Generic",
  /** Names the boards take in the profile. */
  types: { melamine: "Melamine chipboard", mdf: "MDF", plywood: "Plywood", hdf: "HDF", compact: "Compact laminate" },
};
