import type { edgingEn } from "./edging.en";

export const edgingIt: typeof edgingEn = {
  title: "Bordatura",
  hint: "I bordi che riceve ogni tipo di pezzo, e con quale bordo. Bordo della struttura e Bordo dei frontali seguono i due bordi scelti sopra. Un singolo pezzo può avere altri bordi nel progetto.",
  groups: { carcass: "Struttura", shelves: "Ripiani", fronts: "Frontali", drawers: "Cassetti", unit: "Pezzi del mobile" },
  none: "Nessuno",
  carcassBand: "Bordo della struttura",
  frontBand: "Bordo dei frontali",
  sides: {
    standing: { length1: "Bordo anteriore", length2: "Bordo posteriore", width1: "Testa 1", width2: "Testa 2" },
    lying: { length1: "Bordo anteriore", length2: "Bordo posteriore", width1: "Testa sinistra", width2: "Testa destra" },
    other: { length1: "Bordo lungo 1", length2: "Bordo lungo 2", width1: "Testa 1", width2: "Testa 2" },
  },
  cell: (piece, side) => `${piece} · ${side}`,
  changed: "Modificato",
  reset: "Bordi abituali",
  resetOf: (piece) => `${piece}: bordi abituali`,
  piece: {
    button: "Bordi",
    hint: "Quali bordi di questo pezzo sono bordati",
    title: (piece) => `Bordi · ${piece}`,
    intro: "Spuntate i bordi da bordare. Senza scelta qui, il pezzo segue le regole del laboratorio.",
    edge: (side) => `Bordare: ${side.toLowerCase()}`,
    band: (side) => `Bordo: ${side.toLowerCase()}`,
    own: "Bordi propri",
    rules: "Regole del laboratorio",
    follow: "Seguire le regole del laboratorio",
    scope: "Applica a",
    scopePiece: "Questo pezzo",
    scopeKind: (kind) => `Tutti i pezzi «${kind.toLowerCase()}» del corpo`,
    picture: (piece, sides) => (sides ? `${piece}, bordato: ${sides}` : `${piece}, nessun bordo`),
  },
};
