# Configurator feature matrix

The DTM editor (dessinetonmeuble.fr) as observed in December 2026, mapped to timbr phases. timbr keeps DTM's editing behaviour and covers its features, but uses its own style, wording and brand. Nothing in this file is copied DTM text. French option names in brackets are given only so a feature can be found in the live editor.

**Phases:** `2.2` engine (design schema v2, derivation, rules) · `2.3` editor (3D editor UI) · `3` scenes (room, presentation) · `later` · `out` (out of scope).

**Source of evidence:** live editing on `/meuble/26`, `/meuble/241434` and `/meuble/?new=1`; the design JSON and draw response from `POST /dajax`; the editor's feature catalogue and UI string table. Rows marked *(strings only)* were seen in the string table but not exercised.

## Structure (modules and carcass)

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Several modules per project | A project holds cabinets `a`, `b`, `c`…, each with its own location `[x,y,z]` mm. ("Ajouter un module") | 2.2 | v2 `Design.cabinets[]` with placement. |
| Module shapes | Rectangular, under-slope, corner, staircase. ("Formes classiques") | 2.2 rect, later others | Under-slope = sloped top cut (`cuts`, `cutheight_mm`). Corner and staircase are separate generators. |
| Extra free items | Loose board, metal frame, metal bar. ("Planche", "Cadre métal", "Barre métal") | later | Free board is cheap to add once panels are first-class. |
| Overall dimensions | Width, height, depth inputs plus 3D drag handles in a module "Dimensions" view. | 2.2 + 2.3 | Limits: panel max 2300 mm; uprights above 230 cm are made in two parts. |
| Width change policy | Dialog asks: resize all columns proportionally or only the last one. ("Proportionnel" / "Seulement à droite") | 2.2 + 2.3 | Engine helper `setCabinetWidth(policy)`. |
| Resize the whole set | Bounding box with per-side length chips, typed values, select which modules follow. ("Redimensionner") | 2.3 | Multi-cabinet resize; low priority after single cabinet. |
| Columns | Count = `nb_divisions`; uprights stored as x positions (`montants[].pos`). Add by "+" on an upright, which splits the right-hand column. | 2.2 + 2.3 | Min column width 27 cm (56 cm with a rail). |
| Balance columns | Equal inner width or equal door width. ("Équilibrer les colonnes") *(strings only)* | 2.2 | `equalise(mode)`. |
| Upright type | Standard, double, decoupling, none. Thickness, height, top/bottom join (auto/short/long), front and back setback. | 2.2 | Per-upright overrides in v2. |
| Per-column height/depth | Upright height stepper and forced dimensions per niche. | 2.2 | v2 per-column overrides. |
| Top | Normal top or no top; thickness 18 or 36 mm. ("Dessus") | 2.2 | `top: {kind, thickness}`; overhang is a v2 addition. |
| Mirror, rotate, duplicate | Mirror mode, rotate module, duplicate project. ("Mode Miroir", "Pivoter", "Dupliquer") *(rotate and mirror: strings only)* | 2.2 mirror, 2.3 duplicate | |
| Move / position | Module placement in the set. ("Déplacer", "Position") *(not observed)* | 2.3 | Cabinet `x, y, rotation`. |
| Groups | Group modules in the outline drawer. ("Créer un groupe") | later | |
| Expert mode | Toggle in the outline drawer. ("Mode expert") *(not exercised)* | later | |
| Right extension, joues | `rightextent_mm`, `joue_left/right` (side cheeks). | later | Fillers cover the common case. |

## Compartments

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Niche model | Each column is a vertical stack of slots: `A_TOP`, `A_SPACE`, `A_SHELF`, `A_DRAWER`, `A_BOT`, each with `h_pos` and `height`. | 2.2 | timbr uses a compartment tree instead (see data model). |
| Vertical dividers in a niche | Stepper for divider count, divider thickness and colour. ("Séparateurs verticaux") | 2.2 | Tree split `vertical` with `n` equal shares. |
| Forced niche dimensions | Front and rear setback per niche; forced height. ("Dimensions forcées") | 2.2 | Fixed vs shared sizes in the tree. |
| Inner heights display | Ruler toggle shows every niche height and column width. | 2.3 | |

## Shelves

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Fixed shelf | Inserted at click height. ("Fixe") | 2.2 | |
| Adjustable shelf | Pins with 1 position, 3 positions (40 mm) or every 32 mm. Red pin marks in 2D. | 2.2 | `adjustable: {pitch: 32, positions}`. |
| Shelf thickness, colour | Per-shelf thickness and material. | 2.2 | `MaterialRef` on element. |
| Triangular, half shelf | Corner/triangular shelf; half-depth shelf. ("Étagère triangulaire", "Demi-étagère") | 2.2 half, later triangular | |
| Glass shelf | Clamp, pad or suction-cup supports. ("Étagère en verre") | 2.2 | Glass material kind. |
| Pull-out shelf | Sliding shelf on runners. ("Tablette coulissante") | 2.2 | `pullout_shelf`. |
| Anti-fall lip | Lip height option. | later | |
| 85 mm reinforcement | Toggle for long shelves; warning when a shelf may sag. | 2.2 rule | Sag warning as engine message. |
| Cable grommet | Grommet hole in a shelf. | 2.2 | As a `cutout` on the shelf. |

## Doors and fronts

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Hinged door | Left hinges, right hinges, double doors. ("Charnières à gauche/droite", "Doubles portes") | 2.2 | |
| Clip-on front panel | Fixed front without hinges. ("Panneau de façade clipsé") | 2.2 | `door.kind = panel`. |
| Glass doors | Separate submenu; max 1 m × 60 cm, min 20 × 30 cm. *(submenu not opened)* | 2.2 | Glass rule. |
| Lift-up door | Lift-up flap on stays (several mechanisms). ("Porte relevable") Min 20 cm wide, 12 cm high. Warning when the open door rises above the cabinet. | 2.2 | Ceiling warning in rules. |
| Drop-down flap | Secretary flap, opening downwards. ("Abattant secrétaire") | 2.2 | |
| Overlay or inset | Door position card: overlay or inset. ("En applique" / "Encastrée") | 2.2 | `front: overlay|inset`. |
| Door span | A door covers one or more slots (`data-baseid` + `sizey`); top/bottom grips in 2D grow or shrink it slot by slot. | 2.2 + 2.3 | v2: door attaches to a compartment node, not a slot list. |
| Hinge type | 110°, 165°, push-to-open. | 2.2 | `openingAngle`, `push`. |
| Max door height | 2300 mm. | 2.2 rule | |

## Drawers

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Standard / double drawer | Inserted at click height; total and usable height steppers. Min 92 mm. | 2.2 | |
| Runners | Ball-bearing standard or premium soft-close (push variants). | 2.2 | `runner` enum. |
| Inner drawer | Drawer behind a door (inset position). ("Encastré") | 2.2 | |
| Box material | Box colour and thickness select. | 2.2 | |
| Trouser pull-out | Wardrobe pull-out. *(catalogue only)* | later | |

## Rails

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Hanging rail | Fixed rail. ("Penderie") | 2.2 | Min column width 56 cm. |
| Fold-down rail | Pull-down wardrobe lift. | 2.2 | |
| Pull-out rail | Sliding rail. | 2.2 | |

## Backs

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Back type | None, 3 mm HDF, 18 mm solid. ("Fond") Shown in the 2D "Fond" tab with a dot pattern. | 2.2 | Warning without a back. |
| Partial back | Back per slot (`backspace` on slots). | 2.2 | `back` element per compartment. |
| Wall brackets | Toggle for wall-fixing brackets. | 2.2 | Hardware line. |
| Rear edge banding | Toggle to band rear edges. | 2.2 | Edge banding on parts. |

## Base

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Base type | Fixed plinth (two variants), clip-on plinth, no plinth (sides to floor), no base (feet). ("Socle / plinthe") | 2.2 | `base: plinth|feet|none`. |
| Bottom rail thickness | 18 or 36 mm. | 2.2 | |
| Plinth height and setback | Two number fields (default 85 and 15 mm). | 2.2 | |
| Skirting cut-out | Checkbox for a cut-out at the back of the sides. | 2.2 | |
| Feet | Adjustable hidden feet, several models. | 2.2 | Hardware. |

## Cut-outs and fillers

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Extra holes | Round or rectangular hole on any panel, placed by X, Y, Z. ("Usinages supplémentaires") | 2.2 | `cutout` element; rule for edge distance. |
| Presets | Socket 68 mm, vent grille 50 mm, cable grommet. *(strings only)* | 2.2 | |
| Extra drillings | Custom drillings by coordinates. *(strings only)* | later | |
| Fillers / side cheeks | `joue_left/right`, right extension. | 2.2 fillers | |

## Materials

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Material per element | Every element has a colour card plus recent-colour circles; "Default" badge when inherited. | 2.2 + 2.3 | `MaterialRef` with fallback chain. |
| Colour picker | Modal grid, favourites first; preview, finish, reference; apply to this element, all elements of this type, or the whole cabinet. | 2.3 | |
| Colours in use | Finish menu lists materials in use; editing one swaps it everywhere. | 2.3 | Replace-all. |
| Colourless preview | Toolbar toggle shows the model without colours. | 2.3 | |
| Grain direction | `wgDir` per panel; stair treads can rotate grain. | 2.2 | |

## Hardware

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Handle catalogue | Modal with modes: handle, push-to-open, pre-drill only, nothing. Category filter, "used in this cabinet" strip, length and hole spacing. | 2.3 | |
| Handle scope | This front / all fronts of this type / whole cabinet. | 2.3 | |
| Handle position | Direction (vertical/horizontal), height (top/middle/bottom/110 cm from floor), fixed offset. | 2.2 | |
| Hinges, pins, runners, feet, stays | Generated automatically and listed in the build. | 2.2 | |

## Views

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| 3D orbit, zoom, fit | Zoom −/+, centre, fit button. | 2.3 | drei `CameraControls`. |
| Open/close doors | Toolbar toggle appears once a front exists; animated (door rotation, drawer 550 mm slide). | 2.3 | |
| Layer toggles | Structure, dimensions, back, doors, edges, drillings. | 2.3 | |
| 3D dimensions | Overall width and depth dimension lines in 3D. | 2.3 | |
| 2D elevation | Front view editor with Interior / Doors / Back tabs. | 2.3 | |
| Camera tool | Toolbar icon (labelled "Camera" in strings) *(effect unclear)* | 2.3 | Presets in timbr. |
| Explode view | *(not observed)* | 2.3 | Already in timbr. |
| See it in my room | AR / room view. *(not observed)* | 3 | |
| Download 3D model | In the outline drawer. | 2.3 | GLB export. |

## Outputs

| Feature | DTM behaviour | Phase | Notes |
|---|---|---|---|
| Assembly guide | "See the assembly guide" *(strings only)* | later | |
| Cutting / nesting | "Nesting" string *(strings only)* | existing | timbr already has nesting. |
| Messages | "Points of attention" panel with a count badge; limits and warnings. | 2.2 + 2.3 | |
| Save / rename / duplicate | Save button, unsaved-changes warning; ⋯ menu Duplicate, Rename. | 2.4 | `.timbr` files. |
| Price, add to cart | Live price after each redraw. | out (no pricing) | |
| Order, samples, contact | | out (no pricing) | |

## Proposed data model (design v2)

DTM stores each cabinet as flat slot lists per column, plus upright x positions, plus a door overlay that references the first slot and a span count. That is compact but makes nested splits and spans fragile. timbr keeps DTM's concepts and stores them as a tree.

```ts
type Mm = number;

interface DesignV2 {
  version: 2;
  defaults: { carcass: MaterialRef; fronts: MaterialRef; back: MaterialRef; handle: HandleRef };
  cabinets: Cabinet[];
}

interface Cabinet {
  id: string;
  name: string;
  placement: { x: Mm; y: Mm; rotation: 0 | 90 | 180 | 270; against: 'wall' | 'free' };
  size: { width: Mm; height: Mm; depth: Mm };
  shape: { kind: 'rect' } | { kind: 'slope'; side: 'left' | 'right'; lowHeight: Mm };
  thickness: Mm;                                  // default board, DTM stdthick
  top: { kind: 'board' | 'none'; thickness: Mm; overhang?: Partial<Record<'front'|'left'|'right', Mm>> };
  base: { kind: 'plinth'; height: Mm; setback: Mm; clip: boolean; skirtingCut: boolean; railThickness: Mm }
      | { kind: 'feet'; model: string; height: Mm }
      | { kind: 'none' };
  back: BackSpec;                                 // cabinet default, compartments may override
  mirror: boolean;
  material?: MaterialRef;
  columns: Column[];                              // left to right
  uprights: Upright[];                            // columns.length + 1, incl. sides
  fillers?: { left?: Mm; right?: Mm };
}

interface Column {
  id: string;
  width: Size;                                    // fixed mm or share
  height?: Mm; depth?: Mm;                        // per-column overrides
  root: Compartment;
}

interface Upright { id: string; kind: 'standard' | 'double' | 'none'; thickness?: Mm; setback?: { front: Mm; back: Mm } }

type Size = { fixed: Mm } | { share: number };    // shares divide the remaining space

interface Compartment {
  id: string;
  size: Size;                                     // along the parent's split axis
  split?: { axis: 'horizontal' | 'vertical'; dividerThickness?: Mm; dividerMaterial?: MaterialRef; children: Compartment[] };
  elements: Element[];                            // only on leaves, plus fronts on any node
  front?: Front;                                  // a door or drawer front covering this node
  back?: BackSpec;
  setback?: { front: Mm; back: Mm };
}

type Element =
  | { id: string; type: 'shelf'; at: Mm; mount: 'fixed' | { pitch: 32; positions: 1 | 3 | 'all' }; depth: 'full' | 'half'; glass?: boolean; material?: MaterialRef; grommet?: Cutout }
  | { id: string; type: 'pullout_shelf'; at: Mm }
  | { id: string; type: 'rail'; at: Mm; kind: 'fixed' | 'fold_down' | 'pull_out' }
  | { id: string; type: 'drawer'; height: Mm; runner: 'ball' | 'soft_close' | 'push'; inner: boolean; boxMaterial?: MaterialRef; front?: MaterialRef; handle?: HandleRef }
  | { id: string; type: 'cutout'; panel: PanelRef; shape: 'round' | 'rect'; size: [Mm, Mm?]; offset: [Mm, Mm] };

interface Front {
  kind: 'hinged_left' | 'hinged_right' | 'double' | 'panel' | 'lift_up' | 'drop_down';
  glass?: boolean;
  position: 'overlay' | 'inset';
  hinge: '110' | '165' | 'push';
  material?: MaterialRef;
  handle?: HandleRef;
}

type BackSpec = { kind: 'none' } | { kind: 'hdf'; thickness: 3 } | { kind: 'solid'; thickness: 18 } ;
type MaterialRef = { board: string; finish?: { textureId?: string; roughness?: number; tint?: string } } | 'inherit';
type HandleRef = { kind: 'model'; modelId: string; finish?: string; direction: 'h' | 'v'; height: 'top' | 'middle' | 'bottom' | { fromFloor: Mm } }
               | { kind: 'push' } | { kind: 'predrill' } | { kind: 'none' };
```

**Mapping from DTM:**
- DTM column slots (`A_SPACE`, `A_SHELF`, `A_DRAWER`) become a horizontal split of the column root. Each `A_SPACE` is a child compartment; each `A_SHELF` is the divider between two children (or a `shelf` element when it is adjustable); each `A_DRAWER` is a child holding a `drawer` element.
- DTM vertical dividers in a niche become a vertical split of that compartment.
- A DTM door spanning `sizey` slots becomes a `front` on the smallest node that covers those slots. When the slots do not share one parent, the editor wraps them into a new intermediate node first (merge spans by restructuring, as DTM does by slot count).
- DTM `montants[].pos` is derived from column widths. Columns store sizes, uprights store type and thickness only.
- Material inheritance follows DTM's "Default" badge: element → compartment → column → cabinet → design defaults.
- Fronts, hardware and animations are derived, never stored, as in DTM's server-side drawlist (`panels`, `hardwares`, `animations`, `dimlines`). timbr derives them locally in the engine.
- Every node has a stable `id`, so selection, undo and engine messages can point to it (DTM uses `col*1000+n`).
