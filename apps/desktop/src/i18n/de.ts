import type { Messages } from "./en";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const _ = " ";

/** German UI text (Swiss workshop vocabulary, Swiss spelling: ss, Offerte, Tablar). */
export const de: Messages = {
  nav: {
    label: "Hauptnavigation",
    projects: "Projekte",
    profile: "Firmenprofil",
    models: "KI-Modelle",
    settings: "Einstellungen",
  },
  rail: {
    profileVersion: (v) => `Profil v${v}`,
    sampleData: "Beispieldaten, nicht kalibriert",
  },

  project: {
    columns: (n) => plural(n, "Spalte", "Spalten"),
    blocking: (n) => `${n} blockierend`,
    warnings: (n) => plural(n, "Warnung", "Warnungen"),
    showing: " · angezeigt",
    noWarnings: "Keine Warnungen",
    quoteCreated: (n) => `Offerte ${n} erstellt`,
    notStored: " · noch nicht gespeichert",
    readDrawing: "Zeichnung lesen",
    readDrawingHint: "Kommt mit dem Einlesen von Zeichnungen (KI-Modelle)",
    createQuote: "Offerte erstellen",
    resolveBlocking: "Zuerst die blockierenden Prüfungen beheben",
    drawing: "Zeichnung",
    elevationCaption: "Frontansicht · aus der Konstruktion · mm",
    partsList: "Zuschnittliste",
    checks: "Prüfungen",
    productionCost: "Herstellkosten",
    net: (channel, coefficient) => `Netto (${channel} × ${coefficient})`,
    vat: (rate) => `MwSt. ${rate}`,
    totalInclVat: "Total inkl. MwSt.",
    noPrice: "Kein Preis: die Konstruktion muss geprüft werden",
    market: "Markt",
    channel: "Kanal",
    engine: (v) => `Engine ${v}`,
  },

  elevation: {
    aria: (w, h, cols) => `Frontansicht, ${w} auf ${h} Millimeter, ${plural(cols, "Spalte", "Spalten")}`,
  },

  boards: {
    inUse: "Verwendete Platten",
    sheets: (n) => plural(n, "Platte", "Platten"),
    sheetsUsed: (pct) => `Platten zu ${pct}${_}% genutzt`,
  },

  parts: {
    none: "Keine Teile",
    lines: (n) => plural(n, "Zeile", "Zeilen"),
    linesOf: (shown, total) => `${shown} von ${total} Zeilen`,
    parts: (n) => plural(n, "Teil", "Teile"),
    head: { part: "Teil", board: "Platte", length: "Länge", width: "Breite", qty: "Anz.", scale: "Länge massstäblich", edges: "Kanten" },
    edgesAll: "alle",
    side: { length1: "L1", length2: "L2", width1: "B1", width2: "B2" },
  },

  role: {
    side: "Seite",
    top: "Oberboden",
    bottom: "Unterboden",
    upright: "Mittelwand",
    fixed_shelf: "Tablar fest",
    adjustable_shelf: "Tablar verstellbar",
    back: "Rückwand",
    plinth: "Sockel",
    door: "Tür",
    drawer_front: "Schubladenfront",
    drawer_side: "Schubladenseite",
    drawer_box_end: "Schubladen-Vorder-/Hinterstück",
    drawer_bottom: "Schubladenboden",
  },

  message: {
    dimensions_overflow: (p) => `Die angegebenen ${p.axis === "width" ? "Breiten" : "Höhen"} überschreiten die verfügbaren ${p.available}${_}mm`,
    dimensions_adjusted: (p) => `${p.axis === "width" ? "Breite" : "Höhe"} von ${p.from} auf ${p.to}${_}mm angepasst, um den Platz zu füllen`,
    invalid_dimension: (p) => `Berechnete Grösse ${p.length} × ${p.width}${_}mm ist nicht möglich`,
    part_exceeds_sheet: (p) => `Grösser als die nutzbare Platte von ${p.sheetLength} × ${p.sheetWidth}${_}mm`,
    part_exceeds_machine: (p) => `Zu gross für Maschine ${p.machineId}`,
    part_too_small: (p) => `Zu klein für Maschine ${p.machineId}`,
    shelf_span_exceeded: (p) => `Spannweite ${p.span}${_}mm über ${p.max}${_}mm: kann sich durchbiegen`,
    door_too_wide: (p) => `Flügel ${p.width}${_}mm breiter als die empfohlenen ${p.max}${_}mm`,
    door_too_tall: (p) => `Flügel ${p.height}${_}mm höher als die Scharniertabelle (${p.max}${_}mm)`,
    drawer_front_too_small: (p) => `Front ${p.height}${_}mm unter dem Minimum von ${p.min}${_}mm`,
    no_slide_fits: (p) => `Kein Auszug passt in ${p.available}${_}mm (kürzester ${p.shortest}${_}mm)`,
    no_back_stability: () => "Keine Rückwand: Stabilität prüfen",
  },

  flag: {
    dimensions_overflow: "Überlauf",
    dimensions_adjusted: "angepasst",
    invalid_dimension: "ungültig",
    part_exceeds_sheet: "über Platte",
    part_exceeds_machine: "über Maschine",
    part_too_small: "zu klein",
    shelf_span_exceeded: "biegt durch",
    door_too_wide: "zu breit",
    door_too_tall: "zu hoch",
    drawer_front_too_small: "zu niedrig",
    no_slide_fits: "kein Auszug",
    no_back_stability: "Rückwand",
  },

  profile: {
    title: "Firmenprofil",
    boards: "Platten",
    inUse: "Verwendetes Profil",
    workshop: "Werkstatt",
    version: "Version",
    machines: "Maschinen",
    hardware: "Beschläge",
    markets: "Märkte",
    intro:
      "Hier werden Ihre Maschinen und Stundensätze, Platten und Plattenpreise, Kanten, Beschläge, Konstruktionsstandards und Verkaufskoeffizienten bearbeitet. Jede Offerte speichert die Profilversion, mit der sie berechnet wurde.",
    meanwhile: "Bis dahin verwenden Offerten das Beispielprofil einer Schweizer Werkstatt. Seine Zahlen sind Platzhalter, keine Preise für Kunden.",
  },

  models: {
    title: "KI-Modelle",
    status: "Status",
    configured: "Konfigurierte Modelle",
    none: "Keine",
    intake: "Zeichnungen einlesen",
    notYet: "Noch nicht verfügbar",
    intro:
      "Um eine gescannte Zeichnung in eine Möbelkonstruktion zu übersetzen, wird ein KI-Modell verwendet, das Sie hier wählen: ein Cloud-Dienst mit Ihrem eigenen Schlüssel oder ein Modell, das lokal auf diesem Computer läuft.",
    engineChecks: "Das Modell schlägt nur eine Konstruktion vor. Die Engine prüft sie und berechnet jedes Teil und jeden Preis.",
  },

  settings: {
    title: "Einstellungen",
    language: "Sprache",
    languageHint: "Die Sprache der Oberfläche. Offerten und Teile behalten ihre Zahlen, nur die Wörter ändern sich.",
    about: "Über",
    application: "Anwendung",
    engine: "Berechnungs-Engine",
    intro: "Einheiten und Speicherort der Daten werden hier eingestellt.",
    traceBefore: "Jede Offerte speichert die Engine-Version, die sie berechnet hat, damit ein Ergebnis immer auf ",
    traceAfter: " zurückgeführt werden kann.",
  },
};
