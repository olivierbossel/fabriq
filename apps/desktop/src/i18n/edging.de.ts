import type { edgingEn } from "./edging.en";

export const edgingDe: typeof edgingEn = {
  title: "Bekantung",
  hint: "Welche Kanten jede Teileart bekommt, und mit welcher Kante. Korpuskante und Frontkante folgen den zwei oben gewählten Kanten. Ein einzelnes Teil kann im Entwurf andere Kanten bekommen.",
  groups: { carcass: "Korpus", shelves: "Tablare", fronts: "Fronten", drawers: "Schubladen", unit: "Teile des Möbels" },
  none: "Keine",
  carcassBand: "Korpuskante",
  frontBand: "Frontkante",
  sides: {
    standing: { length1: "Vorderkante", length2: "Hinterkante", width1: "Stirnseite 1", width2: "Stirnseite 2" },
    lying: { length1: "Vorderkante", length2: "Hinterkante", width1: "Linke Stirnseite", width2: "Rechte Stirnseite" },
    other: { length1: "Längskante 1", length2: "Längskante 2", width1: "Stirnseite 1", width2: "Stirnseite 2" },
  },
  cell: (piece, side) => `${piece} · ${side}`,
  changed: "Geändert",
  reset: "Übliche Kanten",
  resetOf: (piece) => `${piece}: übliche Kanten`,
  piece: {
    button: "Kanten",
    hint: "Welche Kanten dieses Teils bekantet werden",
    title: (piece) => `Kanten · ${piece}`,
    intro: "Kanten zum Bekanten ankreuzen. Ohne Wahl hier folgt das Teil den Regeln der Werkstatt.",
    edge: (side) => `Bekanten: ${side}`,
    band: (side) => `Kante: ${side}`,
    own: "Eigene Kanten",
    rules: "Regeln der Werkstatt",
    follow: "Den Regeln der Werkstatt folgen",
    scope: "Anwenden auf",
    scopePiece: "Dieses Teil",
    scopeKind: (kind) => `Alle „${kind}“ des Korpus`,
    picture: (piece, sides) => (sides ? `${piece}, bekantet: ${sides}` : `${piece}, keine Kante bekantet`),
  },
};
