/** Rounded corners: the handles in the drawing, the Corners panel, corners seen from above, the profile. English, the reference. */
export const cornersEn = {
  title: "Corners",
  /** The menu line's summary: how many corners are round. */
  summary: (n: number) => (n === 0 ? "Square" : n === 1 ? "1 rounded" : `${n} rounded`),
  hint: "Rounds the corners where the top or the bottom meets a side. Drag the dots inside the corners of the drawing (Alt: the corner across too), or type a radius; 0 makes the corner square again.",
  /** The three views whose corners can be round. */
  view: "View",
  views: { front: "Front", plan: "Top", side: "Side" },
  viewHint: {
    plan: "Seen from above: rounds the upright edges, where a side meets the front or the back. Doors and drawers start where the curve ends; hinges there go on a post behind it.",
    side: "Seen from the side: rounds the edges running across, where the top or the bottom meets the front or the back. The fronts start where the curve ends.",
  },
  /** The small drawing of a view, and its front edge. */
  drawing: (view: string) => `${view} view`,
  frontEdge: "Front",
  names: {
    topLeft: "Top left", topRight: "Top right", bottomLeft: "Bottom left", bottomRight: "Bottom right",
    frontLeft: "Front left", frontRight: "Front right", backLeft: "Back left", backRight: "Back right",
    topFront: "Front top", topBack: "Back top", bottomFront: "Front bottom", bottomBack: "Back bottom",
  },
  /** A corner handle's accessible name. */
  handle: (corner: string) => `${corner} corner radius`,
  same: "Same radius for all corners",
  method: (corner: string) => `${corner}: made as`,
  methods: { block: "Solid block", kerf: "Kerf-bent", bent: "Bent plywood" },
  methodHint: {
    block: "A solid piece glued between the top and the side, rounded outside. Square inside up to about twice the board’s thickness; larger, round inside too, as thick as the boards.",
    kerf: "The top and the side are one board, grooved on its back and bent: round inside too.",
    bent: "A bought bent plywood shell between the top and the side: round inside too.",
  },
  /** The same, for a curve seen from above or from the side. */
  methodHintDepth: {
    block: "A solid piece glued to the board that stops at the curve, rounded outside. Square inside up to about twice the board’s thickness; larger, round inside too, as thick as the boards.",
    kerf: "The board itself goes round the curve, grooved on its back and bent: round inside too.",
    bent: "A bought bent plywood shell glued to the board that stops at the curve: round inside too.",
  },
  /** Why a corner cannot be round (engine: cornerBlocked). */
  blocked: {
    no_top: "No top", overhang: "Top laid on with an overhang", slope: "Sloped top",
    column_sizes: "Columns of their own size", removed: "Board taken out", thickness: "Top or bottom of another thickness", closed: "Not all four kerf-bent",
    filler: "Beside a filler", skirting: "Cut out for the skirting board", meets: "Meets a curve of another view", two_ways: "Would bend a board two ways",
  } as Record<string, string>,
  /** A part list of what the corners add. */
  adds: { block: (n: number) => (n === 1 ? "1 solid block" : `${n} solid blocks`), bent: (n: number) => (n === 1 ? "1 bent shell" : `${n} bent shells`), kerf: (n: number) => (n === 1 ? "1 kerf-bent piece" : `${n} kerf-bent pieces`) },
  /** A door at a rounded corner. */
  follow: { label: "Follow the curve", hint: "The door is cut round where it reaches a rounded corner of the cabinet. Off: it stays square.", inside: "Kept square, its corner runs into the curve, round inside: a warning until it follows the curve or overlays the carcass." },
  plan: {
    title: "Rounded corners seen from above",
    hint: "Rounds the corners of the top board, cut on the CNC.",
    names: { frontLeft: "Front left", frontRight: "Front right", backLeft: "Back left", backRight: "Back right" },
    all: "All four",
    onlyOn: "With an overhang only: the top then lies on the sides.",
  },
  profile: {
    title: "Rounded corners",
    hint: "How a rounded corner between the top or the bottom and a side is made, unless the cabinet says otherwise.",
    method: "Made as",
    kerfSpacing: "Kerf spacing",
    kerfSkin: "Wood left under the kerfs",
    block: "Board of the solid blocks",
    blockSame: "As the sides",
  },
};
