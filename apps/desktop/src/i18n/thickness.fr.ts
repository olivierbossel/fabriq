import type { thicknessEn } from "./thickness.en";

const _ = " ";

export const thicknessFr: typeof thicknessEn = {
  title: "Épaisseurs",
  hint: "L’épaisseur de chaque type de pièce. Une autre épaisseur que celle de son panneau prend le même panneau dans cette épaisseur, et ajoute le panneau générique quand le profil ne l’a pas.",
  kinds: { side: "Côtés", top: "Dessus", bottom: "Fond", upright: "Montants", divider: "Séparations", shelf: "Rayons", back: "Dos" },
  board: (mm) => `Du panneau · ${mm}${_}mm`,
  workshop: (mm) => `Atelier · ${mm}${_}mm`,
  mm: (mm) => `${mm}${_}mm`,
  adds: (mm, panel) => `${mm}${_}mm · ajoute ${panel}`,
  cabinetHint: "Des pièces de ce meuble, au lieu de celles de l’atelier.",
  history: (kind) => `Épaisseur · ${kind}`,
};
