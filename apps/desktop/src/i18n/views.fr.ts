import type { ViewsMessages } from "./views.en";

export const viewsFr: ViewsMessages = {
  title: "Vues enregistrées",
  hint: "Chacune garde sa caméra : sa place, la focale, le format et la profondeur de champ.",
  none: "Aucune vue enregistrée.",
  save: "Enregistrer cette vue",
  name: "Nom de la vue",
  defaultName: (n) => `Vue ${n}`,
  go: (name) => `Aller à ${name}`,
  more: (name) => `${name} : plus`,
  rename: "Renommer",
  update: "Remplacer par cette vue",
  remove: "Supprimer",
  renderAll: (n) => `Rendre toutes les vues (${n})`,
  renderAllHint: "L’une après l’autre, avec ces réglages. Arrêter garde celles déjà faites.",
  progress: (name, at, of) => `${name} · ${at} sur ${of}`,
  saved: (n) => (n <= 1 ? `${n} rendu enregistré dans le projet` : `${n} rendus enregistrés dans le projet`),
};
