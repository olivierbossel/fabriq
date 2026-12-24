import type { cornersEn } from "./corners.en";

export const cornersFr: typeof cornersEn = {
  title: "Coins",
  summary: (n: number) => (n === 0 ? "Droits" : n === 1 ? "1 arrondi" : `${n} arrondis`),
  hint: "Arrondit les coins où le dessus ou le fond rejoint un côté. Glissez les points à l’intérieur des coins du dessin (Alt : aussi le coin en face), ou tapez un rayon ; 0 rend le coin droit.",
  view: "Vue",
  views: { front: "Face", plan: "Dessus", side: "Côté" },
  viewHint: {
    plan: "Vu de dessus : arrondit les arêtes verticales, où un côté rejoint l’avant ou l’arrière. Les portes et tiroirs commencent où l’arrondi finit ; les charnières s’y fixent sur un montant placé derrière.",
    side: "Vu de côté : arrondit les arêtes horizontales, où le dessus ou le fond rejoint l’avant ou l’arrière. Les façades commencent où l’arrondi finit.",
  },
  drawing: (view: string) => `Vue : ${view.toLowerCase()}`,
  frontEdge: "Avant",
  names: {
    topLeft: "Haut gauche", topRight: "Haut droit", bottomLeft: "Bas gauche", bottomRight: "Bas droit",
    frontLeft: "Avant gauche", frontRight: "Avant droit", backLeft: "Arrière gauche", backRight: "Arrière droit",
    topFront: "Avant haut", topBack: "Arrière haut", bottomFront: "Avant bas", bottomBack: "Arrière bas",
  },
  handle: (corner: string) => `Rayon du coin ${corner.toLowerCase()}`,
  same: "Même rayon pour tous les coins",
  method: (corner: string) => `${corner} : réalisé en`,
  methods: { block: "Bloc massif", kerf: "Rainuré cintré", bent: "Contreplaqué cintré" },
  methodHint: {
    block: "Une pièce massive collée entre le dessus et le côté, arrondie à l’extérieur. Angle droit à l’intérieur jusqu’à environ deux fois l’épaisseur du panneau ; au-delà, arrondie aussi à l’intérieur, de l’épaisseur des panneaux.",
    kerf: "Le dessus et le côté sont un seul panneau, rainuré au dos et cintré : arrondi aussi à l’intérieur.",
    bent: "Une coque de contreplaqué cintré achetée, entre le dessus et le côté : arrondie aussi à l’intérieur.",
  },
  methodHintDepth: {
    block: "Une pièce massive collée au panneau qui s’arrête à l’arrondi, ronde à l’extérieur. Angle droit à l’intérieur jusqu’à environ deux fois l’épaisseur du panneau ; au-delà, arrondie aussi à l’intérieur, de l’épaisseur des panneaux.",
    kerf: "Le panneau lui-même suit l’arrondi, rainuré au dos et cintré : arrondi aussi à l’intérieur.",
    bent: "Une coque de contreplaqué cintré achetée, collée au panneau qui s’arrête à l’arrondi : arrondie aussi à l’intérieur.",
  },
  blocked: {
    no_top: "Sans dessus", overhang: "Dessus posé avec débord", slope: "Dessus incliné",
    column_sizes: "Colonnes de taille propre", removed: "Panneau retiré", thickness: "Dessus ou fond d’une autre épaisseur", closed: "Pas les quatre rainurés cintrés",
    filler: "À côté d’un fileur", skirting: "Découpe de plinthe murale", meets: "Rejoint un arrondi d’une autre vue", two_ways: "Cintrerait un panneau dans deux sens",
  },
  adds: { block: (n: number) => (n === 1 ? "1 bloc massif" : `${n} blocs massifs`), bent: (n: number) => (n === 1 ? "1 coque cintrée" : `${n} coques cintrées`), kerf: (n: number) => (n === 1 ? "1 pièce rainurée cintrée" : `${n} pièces rainurées cintrées`) },
  /** A door at a rounded corner. */
  follow: { label: "Suivre la courbe", hint: "La porte est découpée en arrondi là où elle atteint un angle arrondi du meuble. Désactivé : elle reste carrée.", inside: "Gardée carrée, son angle entre dans l’arrondi, rond à l’intérieur : un avertissement tant qu’elle ne suit pas la courbe ou n’est pas en applique." },
  plan: {
    title: "Coins arrondis vus de dessus",
    hint: "Arrondit les coins du panneau de dessus, découpés sur la CNC.",
    names: { frontLeft: "Avant gauche", frontRight: "Avant droit", backLeft: "Arrière gauche", backRight: "Arrière droit" },
    all: "Les quatre",
    onlyOn: "Seulement avec un débord : le dessus est alors posé sur les côtés.",
  },
  profile: {
    title: "Coins arrondis",
    hint: "Comment un coin arrondi entre le dessus ou le fond et un côté est réalisé, sauf si le caisson dit autre chose.",
    method: "Réalisé en",
    kerfSpacing: "Espacement des rainures",
    kerfSkin: "Bois laissé sous les rainures",
    block: "Panneau des blocs massifs",
    blockSame: "Comme les côtés",
  },
};
