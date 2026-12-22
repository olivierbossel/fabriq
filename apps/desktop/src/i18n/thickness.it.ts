import type { thicknessEn } from "./thickness.en";

export const thicknessIt: typeof thicknessEn = {
  title: "Spessori",
  hint: "Lo spessore di ogni tipo di pezzo. Uno spessore diverso da quello del pannello prende lo stesso pannello in quello spessore, e aggiunge il pannello generico quando il profilo non ce l’ha.",
  kinds: { side: "Fianchi", top: "Cielo", bottom: "Fondo", upright: "Montanti", divider: "Divisioni", shelf: "Ripiani", back: "Schienale" },
  board: (mm) => `${mm} mm · del pannello`,
  workshop: (mm) => `${mm} mm · laboratorio`,
  mm: (mm) => `${mm} mm`,
  adds: (mm, panel) => `${mm} mm · aggiunge ${panel}`,
  cabinetHint: "Dei pezzi di questo mobile, al posto di quelli del laboratorio.",
  history: (kind) => `Spessore · ${kind}`,
};
