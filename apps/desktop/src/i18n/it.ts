import type { Messages } from "./en";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const _ = " ";

/** Italian UI text (Swiss Italian workshop vocabulary: offerta, IVA). */
export const it: Messages = {
  nav: {
    label: "Navigazione principale",
    projects: "Progetti",
    profile: "Profilo aziendale",
    models: "Modelli IA",
    settings: "Impostazioni",
  },
  rail: {
    profileVersion: (v) => `profilo v${v}`,
    sampleData: "dati di esempio, non calibrati",
  },

  project: {
    columns: (n) => plural(n, "colonna", "colonne"),
    blocking: (n) => plural(n, "bloccante", "bloccanti"),
    warnings: (n) => plural(n, "avviso", "avvisi"),
    showing: " · visualizzati",
    noWarnings: "Nessun avviso",
    quoteCreated: (n) => `Offerta ${n} creata`,
    notStored: " · non ancora salvata",
    readDrawing: "Leggi disegno",
    readDrawingHint: "Arriva con la lettura dei disegni (modelli IA)",
    createQuote: "Crea offerta",
    resolveBlocking: "Risolvi prima i controlli bloccanti",
    drawing: "Disegno",
    elevationCaption: "Vista frontale · dal progetto · mm",
    partsList: "Distinta di taglio",
    checks: "Controlli",
    productionCost: "Costo di produzione",
    net: (channel, coefficient) => `Netto (${channel} × ${coefficient})`,
    vat: (rate) => `IVA ${rate}`,
    totalInclVat: "Totale IVA incl.",
    noPrice: "Nessun prezzo: il progetto va verificato",
    market: "Mercato",
    channel: "Canale",
    engine: (v) => `motore ${v}`,
  },

  elevation: {
    aria: (w, h, cols) => `Vista frontale, ${w} per ${h} millimetri, ${plural(cols, "colonna", "colonne")}`,
  },

  boards: {
    inUse: "Pannelli utilizzati",
    sheets: (n) => plural(n, "lastra", "lastre"),
    sheetsUsed: (pct) => `lastre usate al ${pct}${_}%`,
  },

  parts: {
    none: "Nessun pezzo",
    lines: (n) => plural(n, "riga", "righe"),
    linesOf: (shown, total) => `${shown} di ${total} righe`,
    parts: (n) => plural(n, "pezzo", "pezzi"),
    head: { part: "Pezzo", board: "Pannello", length: "Lunghezza", width: "Larghezza", qty: "Qtà", scale: "Lunghezza in scala", edges: "Bordi" },
    edgesAll: "tutti",
    side: { length1: "L1", length2: "L2", width1: "La1", width2: "La2" },
  },

  role: {
    side: "Fianco",
    top: "Cielo",
    bottom: "Fondo",
    upright: "Divisorio",
    fixed_shelf: "Ripiano fisso",
    adjustable_shelf: "Ripiano regolabile",
    back: "Schienale",
    plinth: "Zoccolo",
    door: "Anta",
    drawer_front: "Frontale cassetto",
    drawer_side: "Fianco cassetto",
    drawer_box_end: "Davanti/retro cassetto",
    drawer_bottom: "Fondo cassetto",
  },

  message: {
    dimensions_overflow: (p) => `Le ${p.axis === "width" ? "larghezze" : "altezze"} indicate superano i ${p.available}${_}mm disponibili`,
    dimensions_adjusted: (p) => `${p.axis === "width" ? "Larghezza" : "Altezza"} adattata da ${p.from} a ${p.to}${_}mm per riempire lo spazio`,
    invalid_dimension: (p) => `La misura calcolata ${p.length} × ${p.width}${_}mm non è possibile`,
    part_exceeds_sheet: (p) => `Più grande della lastra utile di ${p.sheetLength} × ${p.sheetWidth}${_}mm`,
    part_exceeds_machine: (p) => `Troppo grande per la macchina ${p.machineId}`,
    part_too_small: (p) => `Troppo piccolo per la macchina ${p.machineId}`,
    shelf_span_exceeded: (p) => `Campata di ${p.span}${_}mm oltre ${p.max}${_}mm: può flettere`,
    door_too_wide: (p) => `Anta di ${p.width}${_}mm, più larga dei ${p.max}${_}mm consigliati`,
    door_too_tall: (p) => `Anta di ${p.height}${_}mm, più alta della tabella cerniere (${p.max}${_}mm)`,
    drawer_front_too_small: (p) => `Frontale di ${p.height}${_}mm sotto il minimo di ${p.min}${_}mm`,
    no_slide_fits: (p) => `Nessuna guida entra in ${p.available}${_}mm (la più corta: ${p.shortest}${_}mm)`,
    no_back_stability: () => "Nessuno schienale: verificare la stabilità",
  },

  flag: {
    dimensions_overflow: "eccedenza",
    dimensions_adjusted: "adattato",
    invalid_dimension: "non valido",
    part_exceeds_sheet: "oltre lastra",
    part_exceeds_machine: "oltre macchina",
    part_too_small: "troppo piccolo",
    shelf_span_exceeded: "flette",
    door_too_wide: "troppo larga",
    door_too_tall: "troppo alta",
    drawer_front_too_small: "troppo basso",
    no_slide_fits: "nessuna guida",
    no_back_stability: "schienale",
  },

  profile: {
    title: "Profilo aziendale",
    boards: "Pannelli",
    inUse: "Profilo in uso",
    workshop: "Laboratorio",
    version: "Versione",
    machines: "Macchine",
    hardware: "Ferramenta",
    markets: "Mercati",
    intro:
      "Qui si modificheranno le macchine e le tariffe orarie, i pannelli e i prezzi delle lastre, i bordi, la ferramenta, gli standard costruttivi e i coefficienti di vendita. Ogni offerta registra la versione del profilo con cui è stata calcolata.",
    meanwhile:
      "Nel frattempo le offerte usano il profilo di esempio di un laboratorio svizzero. I suoi numeri sono segnaposto, non prezzi da inviare a un cliente.",
  },

  models: {
    title: "Modelli IA",
    status: "Stato",
    configured: "Modelli configurati",
    none: "Nessuno",
    intake: "Lettura disegni",
    notYet: "Non ancora disponibile",
    intro:
      "La lettura di un disegno scansionato in un progetto di mobile userà un modello IA scelto qui: un servizio cloud con la tua chiave, oppure un modello che gira localmente su questo computer.",
    engineChecks: "Il modello propone solo un progetto. Il motore lo verifica e calcola ogni pezzo e ogni prezzo.",
  },

  settings: {
    title: "Impostazioni",
    language: "Lingua",
    languageHint: "La lingua dell’interfaccia. Offerte e pezzi mantengono i loro numeri, cambiano solo le parole.",
    about: "Informazioni",
    application: "Applicazione",
    engine: "Motore di calcolo",
    intro: "Unità e posizione dei dati verranno impostate qui.",
    traceBefore: "Ogni offerta registra la versione del motore che l’ha calcolata, così un risultato può sempre essere ricondotto a ",
    traceAfter: ".",
  },
};
