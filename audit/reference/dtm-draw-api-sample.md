# DessineTonMeuble: observed `draw` API traffic (4 Dec 2026)

This was captured from the public configurator at https://dessinetonmeuble.fr/meuble/26 using normal browser use, with no authentication. It is shortened for readability and kept only as an internal benchmark. Do not reuse their code, strings or catalogue.

## Request: `POST https://dessinetonmeuble.fr/dajax`

```json
{
  "method": "draw",
  "data": {
    "design": {
      "general": { "renderWeb": "rlist", "assist": 0 },
      "modele": "pattern",
      "pattern": {
        "a": {
          "general": {
            "width_mm": 800, "height_mm": 1000, "depth_mm": 450,
            "stdthick": 18, "nb_divisions": 2, "defaultmaterial": 314, "hbackcolor": 215,
            "rooftype": 3, "roofthick_mm": 18, "basethick_mm": 18,
            "basetype": 1, "feettype": 7, "socletype": 1, "plinth_height_mm": 85,
            "has_plinth_front": 1, "plinth_front_mm": 15,
            "hdfpos": 0, "has_edge_back": 0, "hardback_excentrics": 1,
            "assembly": "Std", "ignore_maxwidth": 0, "ignore_minis": 0, "cuts": ""
          },
          "coldata": [
            { "id": 37, "itype": "A_TOP",   "col": 1, "pos": 1, "h_pos": 982, "height": 18 },
            { "id": 38, "itype": "A_SPACE", "col": 1, "pos": 2, "h_pos": 103, "height": 879 },
            { "id": 41, "itype": "A_BOT",   "col": 1, "pos": 3, "h_pos": 0,   "height": 103, "heightuse": 85 }
          ],
          "montants": [
            { "id": 0, "thickness": 18, "pos": 9,   "type": "Std" },
            { "id": 1, "thickness": 18, "pos": 400, "type": "Std" },
            { "id": 2, "thickness": 18, "pos": 791, "type": "Std" }
          ],
          "version": 3.1
        }
      }
    },
    "ref_id": 26,
    "save": false
  }
}
```

The design is a tree of cabinets. Each cabinet has:

- `general`: its global parameters.
- `coldata`: a list of items stacked in each column. Item types include `A_TOP`, `A_SPACE` and `A_BOT`; shelves, drawers and doors are further types.
- `montants`: the vertical uprights, each with a position and a thickness. The `type` value `Dble` means a double upright of 36 mm.

## Response, shortened (about 260 ms)

```json
{
  "serverresult": {
    "data": {
      "drawlist": { "rlist": {
        "panels": [
          { "ptype": "FP", "name": "Base-0-1", "x": 372.6, "y": 450, "thick": 18,
            "edges": "6-0-0-0", "material": 314, "wgDir": "x",
            "pos": [0, 18.4, 85], "n": [0, 0, 1],
            "works": [ { "wt": "HT", "x": 20, "y": 63, "di": 8 } ] },
          { "ptype": "VDP", "name": "Montant0", "x": 450, "y": 981, "thick": 18,
            "edges": "6-0-0-6-0-6",
            "points": [[0,0],[435,0],[435,84],[450,84],[450,981],[0,981]] }
        ],
        "materials": [ { "id": 314, "ref": "8685", "manufacturer": 1, "finish": "SM", "material_type": "mfc" },
                       { "id": 215, "ref": "D2201", "manufacturer": 3, "material_type": "hdf" } ],
        "hardwares": [ { "type": "leg", "ltype": "AdjFootHidden", "pos": [387, 38, 0] } ],
        "dimlines": [ ... ]
      }},
      "price": 385, "price_ht": 320.83, "ecotax_ht": 2.62, "taxRate": 20, "fullPrice": 385,
      "weight": 30,
      "messages_v2": [ { "code": "nobackstability", "level": 2, "cid": "a" } ],
      "features_v2": [ { "code": "IntegratoG", "cid": "a" } ]
    }
  }
}
```

### Panel fields

| Field | Meaning |
|---|---|
| `ptype` | Panel kind. `FP` is a horizontal (flat) panel, `VP` a vertical panel, `VDP` a vertical panel with a profile (a polygon). |
| `x`, `y`, `thick` | Finished size in mm. |
| `edges` | Edge-banding code for each side. `6` most likely means 0.6 mm ABS. The site also states 2 mm ABS on fronts. |
| `wgDir` | Wood-grain direction, which constrains nesting. |
| `points` | Contour for shaped parts, for example the plinth notch at the bottom front of an upright. |
| `works` | CNC operations. `HT` is a through hole and `di` the diameter. |
| `pos`, `n` | 3D placement and normal vector, used by the three.js renderer. |

## Stress test: 3200 × 2900 × 450 mm, 2 columns

Price: 988 € incl. VAT (823.33 € excl. VAT, 5.83 € eco-tax), 94 kg.

The engine changed the design by itself:

- Uprights over 2300 mm were made in two parts, 1499 + 1400 mm.
- The middle upright became `Dble`, 36 mm thick, and the top was split in two (758 mm + 2406 mm).

Messages returned:

| Code | Level | Text shown (FR) |
|---|---|---|
| `showplacardheight` | 1 (info) | Furniture designed to be assembled flat; needs 290–294.5 cm ceiling to lift it upright. |
| `longmontants` | 2 (warning) | Uprights > 230 cm are made in two parts. |
| `needwallfix` | 2 | Wall fixing especially important. |
| `montantdoubletop230` / `montantdoublebot230` | 1 | Top / plinth cannot exceed 230 cm (technical constraint). |
| `nobackstability` | 2 | Without a back panel the unit is less stable. |
| `toppaneltoobig` | 3 (blocking) | Top > 2300 mm is not manufacturable; add a column. |
| `paneltoosmall` | 3 | Part X too small to be manufactured. One part had a negative computed width (`x: -36`) after resizing: the engine reports this and does not fix it. |
