import type { panelsEn } from "./panels.en";

export const panelsIt: typeof panelsEn = {
  title: "Pannelli generici",
  add: "Aggiungi pannelli generici…",
  hint: "Tipi e spessori comuni, senza decoro. Deseleziona quelli che non usi; la texture si sceglie poi nel progetto.",
  all: "Seleziona tutto",
  none: "Deseleziona tutto",
  present: "Nella tua lista",
  submit: (n) => (n === 1 ? "Aggiungi 1 pannello" : `Aggiungi ${n} pannelli`),
  added: (n) => (n === 1 ? "1 pannello aggiunto al profilo" : `${n} pannelli aggiunti al profilo`),
  failed: (e) => `I pannelli non sono stati aggiunti: ${e}`,
  cancel: "Annulla",
  empty: "Nessun pannello generico nel profilo aziendale.",
  group: "Generici",
  /** Names the boards take in the profile. */
  types: { melamine: "Truciolare melaminico", mdf: "MDF", plywood: "Compensato", hdf: "HDF", compact: "Laminato compatto (HPL)" },
};
