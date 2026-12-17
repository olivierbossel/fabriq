/**
 * The starter rules as earlier versions copied them into a profile (`starter: true`), in the language of the interface
 * then, by the rule of the General pack that replaced each. Kept as they were, to recognise those copies (`adoptPacks`):
 * the pack's own texts are in `i18n/rule-packs.*.ts` and may change.
 */
export const STARTER_TEXTS: Readonly<Record<string, readonly string[]>> = {
  kitchen_depth: [
    "Kitchen base units and tall units are {kitchen_depth} deep, doors excluded, unless the drawing says otherwise.",
    "Les meubles bas de cuisine et les colonnes font {kitchen_depth} de profondeur, portes non comprises, sauf indication contraire sur le dessin.",
    "Küchenunterschränke und Hochschränke sind {kitchen_depth} tief, ohne Türen, wenn die Zeichnung nichts anderes sagt.",
    "I mobili bassi da cucina e le colonne sono profondi {kitchen_depth}, ante escluse, salvo indicazione contraria sul disegno.",
  ],
  wardrobe_depth: [
    "Wardrobes and dressing units are {wardrobe_depth} deep, doors excluded, unless the drawing says otherwise.",
    "Les armoires et dressings font {wardrobe_depth} de profondeur, portes non comprises, sauf indication contraire sur le dessin.",
    "Kleiderschränke und Ankleiden sind {wardrobe_depth} tief, ohne Türen, wenn die Zeichnung nichts anderes sagt.",
    "Armadi e cabine armadio sono profondi {wardrobe_depth}, ante escluse, salvo indicazione contraria sul disegno.",
  ],
  sideboard_depth: [
    "Sideboards and low units are {sideboard_depth} deep unless the drawing says otherwise.",
    "Les buffets et meubles bas font {sideboard_depth} de profondeur sauf indication contraire sur le dessin.",
    "Sideboards und niedrige Möbel sind {sideboard_depth} tief, wenn die Zeichnung nichts anderes sagt.",
    "Credenze e mobili bassi sono profondi {sideboard_depth} salvo indicazione contraria sul disegno.",
  ],
  wall_units: [
    "Wall units are {wall_depth} deep and {wall_unit_height} high unless the drawing says otherwise.",
    "Les meubles hauts font {wall_depth} de profondeur et {wall_unit_height} de haut sauf indication contraire sur le dessin.",
    "Oberschränke sind {wall_depth} tief und {wall_unit_height} hoch, wenn die Zeichnung nichts anderes sagt.",
    "I pensili sono profondi {wall_depth} e alti {wall_unit_height} salvo indicazione contraria sul disegno.",
  ],
  shelving_depth: [
    "Shelving and bookcases are {shelving_depth} deep unless the drawing says otherwise.",
    "Les étagères et bibliothèques font {shelving_depth} de profondeur sauf indication contraire sur le dessin.",
    "Regale und Bücherregale sind {shelving_depth} tief, wenn die Zeichnung nichts anderes sagt.",
    "Scaffali e librerie sono profondi {shelving_depth} salvo indicazione contraria sul disegno.",
  ],
  desk_depth: [
    "Desks are {desk_depth} deep unless the drawing says otherwise.",
    "Les bureaux font {desk_depth} de profondeur sauf indication contraire sur le dessin.",
    "Schreibtische sind {desk_depth} tief, wenn die Zeichnung nichts anderes sagt.",
    "Le scrivanie sono profonde {desk_depth} salvo indicazione contraria sul disegno.",
  ],
  base_unit_height: [
    "Kitchen base units are {base_unit_height} high, plinth of {plinth_height} included, when only the worktop height is given.",
    "Les meubles bas de cuisine font {base_unit_height} de haut, socle de {plinth_height} compris, quand seule la hauteur du plan de travail est donnée.",
    "Küchenunterschränke sind {base_unit_height} hoch, Sockel von {plinth_height} inbegriffen, wenn nur die Arbeitshöhe angegeben ist.",
    "I mobili bassi da cucina sono alti {base_unit_height}, zoccolo di {plinth_height} compreso, quando è data solo l'altezza del piano di lavoro.",
  ],
  thicknesses: [
    "Visible end panels are {end_panel} thick, worktops {worktop_thickness}, fascia boards above tall units {fascia_height} high.",
    "Les joues de finition font {end_panel} d'épaisseur, les plans de travail {worktop_thickness}, les bandeaux au-dessus des colonnes {fascia_height} de haut.",
    "Sichtseiten sind {end_panel} dick, Arbeitsplatten {worktop_thickness}, Blenden über Hochschränken {fascia_height} hoch.",
    "I fianchi di finitura sono spessi {end_panel}, i piani di lavoro {worktop_thickness}, le velette sopra le colonne alte {fascia_height}.",
  ],
  module_step: [
    "Units are built in multiples of {module_step}; the usual module is {module}, a unit drawn twice as wide is two modules.",
    "Units are built in multiples of {module_step}; the usual module is {module}, a unit drawn twice as wide is 1200.",
    "Les caissons se font en multiples de {module_step} ; le module courant est {module}, un caisson dessiné deux fois plus large fait deux modules.",
    "Les caissons se font en multiples de {module_step} ; le module courant est {module}, un caisson dessiné deux fois plus large fait 1200.",
    "Korpusse werden in Vielfachen von {module_step} gebaut; das übliche Modul ist {module}, ein doppelt so breit gezeichneter Korpus ist zwei Module.",
    "Korpusse werden in Vielfachen von {module_step} gebaut; das übliche Modul ist {module}, ein doppelt so breit gezeichneter Korpus ist 1200.",
    "I moduli si fanno in multipli di {module_step}; il modulo usuale è {module}, un modulo disegnato largo il doppio è due moduli.",
    "I moduli si fanno in multipli di {module_step}; il modulo usuale è {module}, un modulo disegnato largo il doppio è 1200.",
  ],
  fillers_at_ends: [
    "The rest of a width goes into filler strips at the ends of the run, never shared over the units.",
    "Le reste d'une largeur va dans des fileurs en bout de ligne, jamais réparti sur les caissons.",
    "Der Rest einer Breite geht in Passleisten an den Enden der Zeile, nie auf die Korpusse verteilt.",
    "Il resto di una larghezza va in compensatori alle estremità della composizione, mai ripartito sui moduli.",
  ],
  desk_overhang: [
    "A desk top sticks out {desk_overhang} at the front.",
    "Le plateau d'un bureau dépasse de {desk_overhang} à l'avant.",
    "Eine Schreibtischplatte steht vorne {desk_overhang} über.",
    "Il piano di una scrivania sporge di {desk_overhang} sul davanti.",
  ],
  vertical_handles: [
    "Handles are vertical, in the middle of the doors, unless drawn otherwise.",
    "Les poignées sont verticales, au milieu des portes, sauf si elles sont dessinées autrement.",
    "Griffe sind senkrecht, in der Mitte der Türen, wenn sie nicht anders gezeichnet sind.",
    "Le maniglie sono verticali, al centro delle ante, salvo se disegnate diversamente.",
  ],
  equal_drawers: [
    "Drawer fronts are equal unless drawn otherwise.",
    "Les façades de tiroirs sont égales sauf si elles sont dessinées autrement.",
    "Schubladenfronten sind gleich hoch, wenn sie nicht anders gezeichnet sind.",
    "I frontali dei cassetti sono uguali salvo se disegnati diversamente.",
  ],
};
