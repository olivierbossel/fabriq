import type { panelsEn } from "./panels.en";

export const panelsDe: typeof panelsEn = {
  title: "Standardplatten",
  add: "Standardplatten hinzufügen…",
  hint: "Gängige Arten und Stärken ohne Dekor. Wählen Sie ab, was Sie nicht brauchen; die Textur kommt im Projekt dazu.",
  all: "Alle auswählen",
  none: "Keine auswählen",
  present: "In Ihrer Liste",
  submit: (n) => (n === 1 ? "1 Platte hinzufügen" : `${n} Platten hinzufügen`),
  added: (n) => (n === 1 ? "1 Platte zum Profil hinzugefügt" : `${n} Platten zum Profil hinzugefügt`),
  failed: (e) => `Die Platten wurden nicht hinzugefügt: ${e}`,
  cancel: "Abbrechen",
  empty: "Noch keine Standardplatte im Firmenprofil.",
  group: "Standard",
  /** Names the boards take in the profile. */
  types: { melamine: "Spanplatte melaminbeschichtet", mdf: "MDF", plywood: "Sperrholz", hdf: "HDF", compact: "Kompaktplatte (HPL)" },
};
