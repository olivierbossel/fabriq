import type { cornersEn } from "./corners.en";

export const cornersIt: typeof cornersEn = {
  title: "Angoli",
  summary: (n: number) => (n === 0 ? "Retti" : n === 1 ? "1 arrotondato" : `${n} arrotondati`),
  hint: "Arrotonda gli angoli dove il cielo o il fondo incontra un fianco. Trascinate i punti all'interno degli angoli del disegno (Alt: anche l'angolo opposto), o digitate un raggio; 0 rende l'angolo di nuovo retto.",
  view: "Vista",
  views: { front: "Fronte", plan: "Alto", side: "Lato" },
  viewHint: {
    plan: "Visto dall'alto: arrotonda gli spigoli verticali, dove un fianco incontra il davanti o il dietro. Ante e cassetti iniziano dove finisce la curva; lì le cerniere vanno su un montante dietro.",
    side: "Visto di lato: arrotonda gli spigoli orizzontali, dove il cielo o il fondo incontra il davanti o il dietro. I frontali iniziano dove finisce la curva.",
  },
  drawing: (view: string) => `Vista: ${view.toLowerCase()}`,
  frontEdge: "Davanti",
  names: {
    topLeft: "In alto a sinistra", topRight: "In alto a destra", bottomLeft: "In basso a sinistra", bottomRight: "In basso a destra",
    frontLeft: "Davanti a sinistra", frontRight: "Davanti a destra", backLeft: "Dietro a sinistra", backRight: "Dietro a destra",
    topFront: "Davanti in alto", topBack: "Dietro in alto", bottomFront: "Davanti in basso", bottomBack: "Dietro in basso",
  },
  handle: (corner: string) => `Raggio dell'angolo ${corner.toLowerCase()}`,
  same: "Stesso raggio per tutti gli angoli",
  method: (corner: string) => `${corner}: realizzato in`,
  methods: { block: "Blocco massiccio", kerf: "Curvato a intagli", bent: "Compensato curvato" },
  methodHint: {
    block: "Un pezzo massiccio incollato tra il cielo e il fianco, arrotondato all'esterno. Retto all'interno fino a circa due volte lo spessore del pannello; più grande, tondo anche all'interno, spesso come i pannelli.",
    kerf: "Il cielo e il fianco sono un solo pannello, intagliato sul retro e curvato: tondo anche all'interno.",
    bent: "Un guscio di compensato curvato acquistato, tra il cielo e il fianco: tondo anche all'interno.",
  },
  methodHintDepth: {
    block: "Un pezzo massiccio incollato al pannello che si ferma alla curva, arrotondato all'esterno. Retto all'interno fino a circa due volte lo spessore del pannello; più grande, tondo anche all'interno, spesso come i pannelli.",
    kerf: "Il pannello stesso segue la curva, intagliato sul retro e curvato: tondo anche all'interno.",
    bent: "Un guscio di compensato curvato acquistato, incollato al pannello che si ferma alla curva: tondo anche all'interno.",
  },
  blocked: {
    no_top: "Senza cielo", overhang: "Cielo appoggiato con sporgenza", slope: "Cielo inclinato",
    column_sizes: "Colonne di misura propria", removed: "Pannello tolto", thickness: "Cielo o fondo di altro spessore", closed: "Non tutti e quattro curvati a intagli",
    filler: "Accanto a un tamponamento", skirting: "Taglio per il battiscopa", meets: "Incontra una curva di un'altra vista", two_ways: "Piegherebbe un pannello in due sensi",
  },
  adds: { block: (n: number) => (n === 1 ? "1 blocco massiccio" : `${n} blocchi massicci`), bent: (n: number) => (n === 1 ? "1 guscio curvato" : `${n} gusci curvati`), kerf: (n: number) => (n === 1 ? "1 pezzo curvato a intagli" : `${n} pezzi curvati a intagli`) },
  /** A door at a rounded corner. */
  follow: { label: "Segui la curva", hint: "L’anta è tagliata arrotondata dove raggiunge un angolo arrotondato del mobile. Disattivato: resta squadrata.", inside: "Squadrata, il suo angolo entra nella curva tonda all’interno: un avviso finché non segue la curva o non è in appoggio." },
  plan: {
    title: "Angoli arrotondati visti dall'alto",
    hint: "Arrotonda gli angoli del pannello del cielo, fresati sulla CNC.",
    names: { frontLeft: "Davanti a sinistra", frontRight: "Davanti a destra", backLeft: "Dietro a sinistra", backRight: "Dietro a destra" },
    all: "Tutti e quattro",
    onlyOn: "Solo con una sporgenza: il cielo appoggia allora sui fianchi.",
  },
  profile: {
    title: "Angoli arrotondati",
    hint: "Come si realizza un angolo arrotondato tra il cielo o il fondo e un fianco, salvo indicazione diversa del mobile.",
    method: "Realizzato in",
    kerfSpacing: "Passo degli intagli",
    kerfSkin: "Legno lasciato sotto gli intagli",
    block: "Pannello dei blocchi massicci",
    blockSame: "Come i fianchi",
  },
};
