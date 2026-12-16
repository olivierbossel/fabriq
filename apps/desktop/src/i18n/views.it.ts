import type { ViewsMessages } from "./views.en";

export const viewsIt: ViewsMessages = {
  title: "Viste salvate",
  hint: "Ognuna conserva la sua fotocamera: posizione, focale, formato e profondità di campo.",
  none: "Nessuna vista salvata.",
  save: "Salva questa vista",
  name: "Nome della vista",
  defaultName: (n) => `Vista ${n}`,
  go: (name) => `Vai a ${name}`,
  more: (name) => `${name}: altro`,
  rename: "Rinomina",
  update: "Sostituisci con questa vista",
  remove: "Rimuovi",
  renderAll: (n) => `Rendering di tutte le viste (${n})`,
  renderAllHint: "Una dopo l’altra, con queste impostazioni. Interrompi conserva quelle già fatte.",
  progress: (name, at, of) => `${name} · ${at} di ${of}`,
  saved: (n) => (n === 1 ? "1 rendering salvato nel progetto" : `${n} rendering salvati nel progetto`),
};
