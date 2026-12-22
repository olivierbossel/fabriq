/** Edge banding: the workshop's rules per kind of piece (profile) and the edges of one piece (editor). English, the reference. */
export const edgingEn = {
  title: "Edge banding",
  hint: "The edges each kind of piece gets, and with which band. Carcass band and Front band follow the two bands chosen above. A single piece can be given other edges in the design.",
  groups: { carcass: "Carcass", shelves: "Shelves", fronts: "Fronts", drawers: "Drawers", unit: "Pieces of the unit" },
  none: "None",
  carcassBand: "Carcass band",
  frontBand: "Front band",
  /** The edges, in the piece's own frame: `length1`, `length2`, `width1`, `width2`. */
  sides: {
    standing: { length1: "Front edge", length2: "Back edge", width1: "End 1", width2: "End 2" },
    lying: { length1: "Front edge", length2: "Back edge", width1: "Left end", width2: "Right end" },
    other: { length1: "Long edge 1", length2: "Long edge 2", width1: "End 1", width2: "End 2" },
  },
  cell: (piece: string, side: string) => `${piece} · ${side}`,
  changed: "Changed",
  reset: "Usual edges",
  resetOf: (piece: string) => `Give ${piece} its usual edges`,
  piece: {
    button: "Edges",
    hint: "Which edges of this piece are banded",
    title: (piece: string) => `Edges · ${piece}`,
    intro: "Tick the edges to band. Without a choice here, the piece follows the workshop's rules.",
    edge: (side: string) => `Band the ${side.toLowerCase()}`,
    band: (side: string) => `Band on the ${side.toLowerCase()}`,
    own: "Own edges",
    rules: "Workshop rules",
    follow: "Follow the workshop rules",
    scope: "Apply to",
    scopePiece: "This piece",
    scopeKind: (kind: string) => `Every ${kind.toLowerCase()} of the cabinet`,
    picture: (piece: string, sides: string) => (sides ? `${piece}, banded: ${sides}` : `${piece}, no edge banded`),
  },
};
