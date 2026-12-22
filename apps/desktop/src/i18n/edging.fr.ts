import type { edgingEn } from "./edging.en";

export const edgingFr: typeof edgingEn = {
  title: "Placage des chants",
  hint: "Les chants que reçoit chaque type de pièce, et avec quel chant. Chant du corps et Chant des faces suivent les deux chants choisis plus haut. Une pièce peut recevoir d’autres chants dans le dessin.",
  groups: { carcass: "Corps", shelves: "Tablettes", fronts: "Faces", drawers: "Tiroirs", unit: "Pièces du meuble" },
  none: "Aucun",
  carcassBand: "Chant du corps",
  frontBand: "Chant des faces",
  sides: {
    standing: { length1: "Chant avant", length2: "Chant arrière", width1: "Bout 1", width2: "Bout 2" },
    lying: { length1: "Chant avant", length2: "Chant arrière", width1: "Bout gauche", width2: "Bout droit" },
    other: { length1: "Chant long 1", length2: "Chant long 2", width1: "Bout 1", width2: "Bout 2" },
  },
  cell: (piece, side) => `${piece} · ${side}`,
  changed: "Modifié",
  reset: "Chants habituels",
  resetOf: (piece) => `Rendre à ${piece} ses chants habituels`,
  piece: {
    button: "Chants",
    hint: "Quels chants de cette pièce sont plaqués",
    title: (piece) => `Chants · ${piece}`,
    intro: "Cochez les chants à plaquer. Sans choix ici, la pièce suit les règles de l’atelier.",
    edge: (side) => `Plaquer : ${side.toLowerCase()}`,
    band: (side) => `Chant : ${side.toLowerCase()}`,
    own: "Chants propres",
    rules: "Règles de l’atelier",
    follow: "Suivre les règles de l’atelier",
    scope: "Appliquer à",
    scopePiece: "Cette pièce",
    scopeKind: (kind) => `Tous les éléments « ${kind.toLowerCase()} » du caisson`,
    picture: (piece, sides) => (sides ? `${piece}, plaqué : ${sides}` : `${piece}, aucun chant plaqué`),
  },
};
