import type { cornersEn } from "./corners.en";

export const cornersDe: typeof cornersEn = {
  title: "Ecken",
  summary: (n: number) => (n === 0 ? "Rechtwinklig" : n === 1 ? "1 abgerundet" : `${n} abgerundet`),
  hint: "Rundet die Ecken ab, wo Deckel oder Boden auf eine Seite treffen. Ziehen Sie die Punkte in den Ecken der Zeichnung (Alt: auch die gegenüberliegende Ecke), oder geben Sie einen Radius ein; 0 macht die Ecke wieder rechtwinklig.",
  view: "Ansicht",
  views: { front: "Vorne", plan: "Oben", side: "Seite" },
  viewHint: {
    plan: "Von oben: rundet die senkrechten Kanten ab, wo eine Seite auf Front oder Rückseite trifft. Türen und Schubladen beginnen, wo die Rundung endet; Scharniere sitzen dort auf einer Leiste dahinter.",
    side: "Von der Seite: rundet die Querkanten ab, wo Deckel oder Boden auf Front oder Rückseite trifft. Die Fronten beginnen, wo die Rundung endet.",
  },
  drawing: (view: string) => `Ansicht: ${view}`,
  frontEdge: "Vorne",
  names: {
    topLeft: "Oben links", topRight: "Oben rechts", bottomLeft: "Unten links", bottomRight: "Unten rechts",
    frontLeft: "Vorne links", frontRight: "Vorne rechts", backLeft: "Hinten links", backRight: "Hinten rechts",
    topFront: "Vorne oben", topBack: "Hinten oben", bottomFront: "Vorne unten", bottomBack: "Hinten unten",
  },
  handle: (corner: string) => `Eckradius ${corner.toLowerCase()}`,
  same: "Gleicher Radius für alle Ecken",
  method: (corner: string) => `${corner}: ausgeführt als`,
  methods: { block: "Massivklotz", kerf: "Kerbgebogen", bent: "Formsperrholz" },
  methodHint: {
    block: "Ein Massivstück zwischen Deckel und Seite geleimt, aussen gerundet. Innen rechtwinklig bis etwa zur doppelten Plattenstärke; grösser auch innen rund, so stark wie die Platten.",
    kerf: "Deckel und Seite sind eine Platte, hinten gekerbt und gebogen: auch innen rund.",
    bent: "Eine gekaufte Schale aus Formsperrholz zwischen Deckel und Seite: auch innen rund.",
  },
  methodHintDepth: {
    block: "Ein Massivstück, an die Platte geleimt, die an der Rundung endet, aussen gerundet. Innen rechtwinklig bis etwa zur doppelten Plattenstärke; grösser auch innen rund, so stark wie die Platten.",
    kerf: "Die Platte selbst folgt der Rundung, hinten gekerbt und gebogen: auch innen rund.",
    bent: "Eine gekaufte Schale aus Formsperrholz, an die Platte geleimt, die an der Rundung endet: auch innen rund.",
  },
  blocked: {
    no_top: "Ohne Deckel", overhang: "Aufliegender Deckel mit Überstand", slope: "Schräger Deckel",
    column_sizes: "Spalten mit eigener Grösse", removed: "Platte entfernt", thickness: "Deckel oder Boden in anderer Stärke", closed: "Nicht alle vier kerbgebogen",
    filler: "Neben einem Passstück", skirting: "Sockelleisten-Ausschnitt", meets: "Trifft auf eine Rundung einer anderen Ansicht", two_ways: "Würde eine Platte in zwei Richtungen biegen",
  },
  adds: { block: (n: number) => (n === 1 ? "1 Massivklotz" : `${n} Massivklötze`), bent: (n: number) => (n === 1 ? "1 Formschale" : `${n} Formschalen`), kerf: (n: number) => (n === 1 ? "1 kerbgebogenes Teil" : `${n} kerbgebogene Teile`) },
  /** A door at a rounded corner. */
  follow: { label: "Der Rundung folgen", hint: "Die Tür wird rund zugeschnitten, wo sie eine abgerundete Ecke des Möbels erreicht. Aus: sie bleibt eckig.", inside: "Eckig ragt ihre Ecke in die innen runde Rundung: eine Warnung, bis sie der Rundung folgt oder aufliegend ist." },
  plan: {
    title: "Abgerundete Ecken von oben",
    hint: "Rundet die Ecken der Deckplatte ab, auf der CNC gefräst.",
    names: { frontLeft: "Vorne links", frontRight: "Vorne rechts", backLeft: "Hinten links", backRight: "Hinten rechts" },
    all: "Alle vier",
    onlyOn: "Nur mit Überstand: der Deckel liegt dann auf den Seiten.",
  },
  profile: {
    title: "Abgerundete Ecken",
    hint: "Wie eine abgerundete Ecke zwischen Deckel oder Boden und einer Seite ausgeführt wird, sofern der Korpus nichts anderes sagt.",
    method: "Ausgeführt als",
    kerfSpacing: "Kerbabstand",
    kerfSkin: "Holz unter den Kerben",
    block: "Platte der Massivklötze",
    blockSame: "Wie die Seiten",
  },
};
