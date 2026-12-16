import type { panelsEn } from "./panels.en";

export const panelsFr: typeof panelsEn = {
  title: "Panneaux génériques",
  add: "Ajouter des panneaux génériques…",
  hint: "Types et épaisseurs courants, sans décor. Décochez ceux que vous n’utilisez pas\u00a0; la texture se choisit ensuite dans le projet.",
  all: "Tout sélectionner",
  none: "Tout désélectionner",
  present: "Dans votre liste",
  submit: (n) => (n <= 1 ? `Ajouter ${n} panneau` : `Ajouter ${n} panneaux`),
  added: (n) => (n === 1 ? "1 panneau ajouté au profil" : `${n} panneaux ajoutés au profil`),
  failed: (e) => `Les panneaux n’ont pas été ajoutés\u00a0: ${e}`,
  cancel: "Annuler",
  empty: "Aucun panneau générique dans le profil de l’entreprise.",
  group: "Génériques",
  /** Names the boards take in the profile. */
  types: { melamine: "Aggloméré mélaminé", mdf: "MDF", plywood: "Contreplaqué", hdf: "HDF", compact: "Stratifié compact" },
};
