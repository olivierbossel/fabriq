import type { Messages } from "./en";

const plural = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`;
/** Non-breaking space, before ":" and units as French typography wants. */
const _ = " ";

/** French UI text (Swiss workshop vocabulary). */
export const fr: Messages = {
  nav: {
    label: "Principal",
    projects: "Projets",
    profile: "Profil de l’entreprise",
    models: "Modèles d’IA",
    settings: "Réglages",
  },
  rail: {
    profileVersion: (v) => `profil v${v}`,
    sampleData: "données d’exemple, non calibrées",
  },

  project: {
    columns: (n) => plural(n, "colonne", "colonnes"),
    blocking: (n) => plural(n, "bloquant", "bloquants"),
    warnings: (n) => plural(n, "avertissement", "avertissements"),
    showing: " · affichés",
    noWarnings: "Aucun avertissement",
    quoteCreated: (n) => `Devis ${n} créé`,
    notStored: " · pas encore enregistré",
    readDrawing: "Lire un plan",
    readDrawingHint: "Arrive avec la lecture de plans (modèles d’IA)",
    createQuote: "Créer le devis",
    resolveBlocking: "Corrigez d’abord les contrôles bloquants",
    drawing: "Plan",
    elevationCaption: "Élévation de face · d’après la conception · mm",
    partsList: "Liste de débit",
    checks: "Contrôles",
    productionCost: "Coût de revient",
    net: (channel, coefficient) => `Net (${channel} × ${coefficient})`,
    vat: (rate) => `TVA ${rate}`,
    totalInclVat: "Total TTC",
    noPrice: `Pas de prix${_}: la conception doit être revue`,
    market: "Marché",
    channel: "Canal",
    engine: (v) => `moteur ${v}`,
  },

  elevation: {
    aria: (w, h, cols) => `Élévation de face, ${w} sur ${h} millimètres, ${plural(cols, "colonne", "colonnes")}`,
  },

  boards: {
    inUse: "Panneaux utilisés",
    sheets: (n) => plural(n, "panneau brut", "panneaux bruts"),
    sheetsUsed: (pct) => `panneaux utilisés à ${pct}${_}%`,
  },

  parts: {
    none: "Aucune pièce",
    lines: (n) => plural(n, "ligne", "lignes"),
    linesOf: (shown, total) => `${shown} sur ${total} lignes`,
    parts: (n) => plural(n, "pièce", "pièces"),
    head: { part: "Pièce", board: "Panneau", length: "Longueur", width: "Largeur", qty: "Qté", scale: "Longueur à l’échelle", edges: "Chants" },
    edgesAll: "tous",
    side: { length1: "L1", length2: "L2", width1: "l1", width2: "l2" },
  },

  role: {
    side: "Côté",
    top: "Dessus",
    bottom: "Dessous",
    upright: "Séparation",
    fixed_shelf: "Tablette fixe",
    adjustable_shelf: "Tablette mobile",
    back: "Dos",
    plinth: "Socle",
    door: "Porte",
    drawer_front: "Façade de tiroir",
    drawer_side: "Côté de tiroir",
    drawer_box_end: "Avant/arrière de tiroir",
    drawer_bottom: "Fond de tiroir",
  },

  message: {
    dimensions_overflow: (p) => `Les ${p.axis === "width" ? "largeurs" : "hauteurs"} données dépassent les ${p.available}${_}mm disponibles`,
    dimensions_adjusted: (p) => `${p.axis === "width" ? "Largeur" : "Hauteur"} ajustée de ${p.from} à ${p.to}${_}mm pour remplir l’espace`,
    invalid_dimension: (p) => `La dimension calculée ${p.length} × ${p.width}${_}mm est impossible`,
    part_exceeds_sheet: (p) => `Plus grand que le panneau utile de ${p.sheetLength} × ${p.sheetWidth}${_}mm`,
    part_exceeds_machine: (p) => `Trop grand pour la machine ${p.machineId}`,
    part_too_small: (p) => `Trop petit pour la machine ${p.machineId}`,
    shelf_span_exceeded: (p) => `Portée de ${p.span}${_}mm au-delà de ${p.max}${_}mm${_}: risque de fléchir`,
    door_too_wide: (p) => `Vantail de ${p.width}${_}mm, plus large que les ${p.max}${_}mm recommandés`,
    door_too_tall: (p) => `Vantail de ${p.height}${_}mm, plus haut que le tableau de charnières (${p.max}${_}mm)`,
    drawer_front_too_small: (p) => `Façade de ${p.height}${_}mm sous le minimum de ${p.min}${_}mm`,
    no_slide_fits: (p) => `Aucune coulisse ne tient dans ${p.available}${_}mm (la plus courte${_}: ${p.shortest}${_}mm)`,
    no_back_stability: () => `Pas de dos${_}: vérifier la stabilité`,
  },

  flag: {
    dimensions_overflow: "dépassement",
    dimensions_adjusted: "ajusté",
    invalid_dimension: "invalide",
    part_exceeds_sheet: "hors panneau",
    part_exceeds_machine: "hors machine",
    part_too_small: "trop petit",
    shelf_span_exceeded: "fléchit",
    door_too_wide: "trop large",
    door_too_tall: "trop haut",
    drawer_front_too_small: "trop bas",
    no_slide_fits: "sans coulisse",
    no_back_stability: "dos",
  },

  profile: {
    title: "Profil de l’entreprise",
    boards: "Panneaux",
    inUse: "Profil utilisé",
    workshop: "Atelier",
    version: "Version",
    machines: "Machines",
    hardware: "Quincaillerie",
    markets: "Marchés",
    intro:
      "Vos machines et tarifs horaires, panneaux et prix des plaques, chants, quincaillerie, standards de construction et coefficients de vente seront modifiés ici. Chaque devis garde la version du profil qui a servi à le chiffrer.",
    meanwhile:
      "En attendant, les devis utilisent le profil d’exemple d’un atelier suisse. Ses chiffres sont des valeurs de démonstration, pas des prix à envoyer à un client.",
  },

  models: {
    title: "Modèles d’IA",
    status: "État",
    configured: "Modèles configurés",
    none: "Aucun",
    intake: "Lecture de plans",
    notYet: "Pas encore disponible",
    intro: `La lecture d’un plan scanné en conception de meuble utilisera un modèle d’IA que vous choisirez ici${_}: un service en ligne avec votre propre clé, ou un modèle qui tourne sur cet ordinateur.`,
    engineChecks: "Le modèle ne fait que proposer une conception. Le moteur la vérifie et calcule chaque pièce et chaque prix.",
  },

  settings: {
    title: "Réglages",
    language: "Langue",
    languageHint: "La langue de l’interface. Les devis et les pièces gardent leurs chiffres, seuls les mots changent.",
    about: "À propos",
    application: "Application",
    engine: "Moteur de calcul",
    intro: "Les unités et l’emplacement des données seront réglés ici.",
    traceBefore: "Chaque devis enregistre la version du moteur qui l’a calculé, pour qu’un résultat puisse toujours être retracé jusqu’au ",
    traceAfter: ".",
  },
};
