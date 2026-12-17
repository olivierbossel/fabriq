# Kitchen standards (SMS, SMS+, EURO)

Dimension facts from **küche schweiz / Cuisine Suisse, *Manuel technique pour les cuisines*, edition 05/2023** (the Swiss kitchen trade association's technical manual). The manual itself is not in the repository; this file keeps only the figures, in our own words, with the manual's sheet number in brackets so each value can be checked.

In the app: Profile › Construction › **Dimension standard** (SMS, SMS+, EURO or none) applies the grid to **all** furniture, not only kitchens: `packages/engine/src/standards.ts` holds the figures, drawing conversion takes its defaults and module from it, and the editor offers its sizes. Profile › Drawing rules › **Rule packs… › Swiss kitchens** applies the figures that help read a drawing as rules and values (`packages/ai/src/packs.ts`); a correction there reaches every workspace with the next app update.

Use: industry defaults for kitchen furniture when a drawing does not state a value (see the intake rule "unstated values take industry defaults"), size grids for snapping read values and editor suggestions, and checks. Workshop habits learned from validated jobs override these values.

All sizes in mm. "Main" = the system's preferred size (*mesure principale*), "secondary" = also allowed (*mesure secondaire*). The manual gives recommendations, not binding rules; appliance makers' installation instructions always win.

## 1. The three systems (sheets 1-02, intro)

| System | What it is | Width base | Height base |
|---|---|---|---|
| **SMS** (*Système de mesure suisse*, formerly S.I.N.K.) | Swiss grid used by most Swiss makers since the 1960s | 550 | Sixths: 1/6 = 127, base unit 6/6 = 762 |
| **SMS+** | 2023 extension of SMS, not a separate system | 550 | 127 grid + 35 mm in the top drawer band: base unit 797 = 6/6 + 35, top drawer 162 = 127 + 35 |
| **EURO** | EN 1116:1995 coordinating sizes | 600 | Varies by manufacturer |

Swiss appliance suppliers sell most models in both 550 and 600 widths. SMS+ gives more room under the hob for thin worktops and more ventilation volume.

## 2. Widths

### SMS / SMS+ (2-01.1)

Main: **275, 550**. Secondary: 400, 450, 500, 600, 800, 825, 900, 1000, 1100, 1200.

| Width | Base unit | Wall unit | Tall unit | Appliances |
|---|---|---|---|---|
| 275 | ✓ | ✓ | ✓ | ✓ |
| 550 | ✓ | ✓ | ✓ | ✓ |
| 400 | ✓ | ✓ | ✓ | |
| 450 | ✓ | ✓ | ✓ | ✓ |
| 500 | ✓ | ✓ | ✓ | |
| 600 | ✓ | ✓ | ✓ | ✓ |
| 800 | ✓ | ✓ | | |
| 825 | ✓ | ✓ | | ✓ |
| 900 | ✓ | ✓ | | ✓ |
| 1000 | | ✓ | | |
| 1100 | ✓ | ✓ | | |
| 1200 | | ✓ | | |

Widths are grid widths between unit axes. A visible end side or an intermediate side adds its own thickness ("production dimension x", depends on the construction).

### EURO (2-02.1)

Main: **600**. Secondary: 300, 400, 450, 500, 900, 1200.

| Width | Base unit | Wall unit | Tall unit | Appliances |
|---|---|---|---|---|
| 600 | ✓ | ✓ | ✓ | ✓ |
| 300 | ✓ | ✓ | ✓ | |
| 400 | ✓ | ✓ | ✓ | |
| 450 | ✓ | ✓ | ✓ | ✓ |
| 500 | ✓ | ✓ | ✓ | |
| 900 | ✓ | ✓ | | ✓ |
| 1200 | ✓ | ✓ | | |

End sides (filler/visible panels): 16–19 thick.

## 3. Heights and depths

### SMS height grid (2-01.2)

Heights are counted from the top of the plinth in sixths of 127:

| n/6 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mm | 127 | 254 | 381 | 508 | 635 | 762 | 889 | 1016 | 1143 | 1270 | 1397 | 1524 | 1651 | 1778 | 1905 | 2032 | 2159 | 2286 |

### Main values per system

| | SMS (2-01.2) | SMS+ (2-01.3) | EURO (2-02.2) |
|---|---|---|---|
| Plinth height | 110 (secondary 50–160) | 110 (secondary 50–160) | min. 80, usually on feet |
| Base unit height (above plinth) | 762 (6/6) | 797 (6/6 + 35) | manufacturer-specific |
| Worktop | 30 thick (incl. fitting play) | 30 | — |
| Worktop height from floor | 902 (110 + 762 + 30) | 937 (110 + 797 + 30) | about 850–1000 |
| Base carcass depth | 575 | ~575 | min. 570 |
| Worktop depth | 600 (secondary 650 / 750) | 650 (secondary 700 / 750) | 600 (secondary 650 / 750) |
| Worktop front overhang | 20 beyond the fronts | 20 | max. 30 |
| Service space behind units | 150 or per appliance maker | 150 | per maker |
| Wall unit height | 762 (6/6) or 1016 (8/6) | 762 (6/6) or 889 (7/6) | manufacturer-specific |
| Wall unit min. depth | 330 | 350 | 330 |
| Gap worktop → wall unit | ~478 (4/6 − 30) | ~570 (5/6 − 35 − 30) | min. 450 |
| Top of wall units (above plinth) | 2286 (18/6) | 2286 (18/6) | — |
| Tall unit height (above plinth) | 2032 (16/6) main, 2286 (18/6) secondary | 2159 (17/6) main, 2286 (18/6) secondary | about 1900–2400 overall |
| Tall unit depth | 575 carcass (605 overall on the drawing) | 650 | min. 570 |

SMS+ base unit drawer split shown on the sheet (top to bottom): 162 / 254 / 381.

### EURO appliance niche heights (2-02.2, table 1)

Niche height by cabinet width. ++ preferred, + also recommended, others not recommended. Tolerance +10 / 0. Heights 330–450 assume a min. cabinet depth of 310, all others 550.

| Width | ++ | + |
|---|---|---|
| 450 | 820 | |
| 500 | 360, 450 | 330, 350, 370, 380 |
| 600 | 360, 370, 380, 450, 590, 820, 880, 1025, 1225, 1400, 1450, 1580, 1780, 1860 | 330, 350, 470, 700, 720 |
| 900 | 470 | 450 |

## 4. Worktop details (2-03, 4-01 … 4-04)

- Main: 30 thick, 20 overhang beyond the fronts.
- Secondary, "flush front": 10–100 thick, overhang up to 5 (≤ 5 counts as flush).
- Thin materials (glass, stainless) or postformed edges: the edge stands at least 3 proud of the fronts.
- Hob cutouts: ±1, corner radius 10, min. 8 support width, worktop min. 30 thick for the fixing clips. Ceramic hob cutouts (preferred): 265/270 × 490, 560 × 490, 750 × 490.
- Under a hob, no flammable parts in a zone 500 wide × 100 high × 560 deep (600 deep worktop, 550 niche); heat insulation of the cut edge about 2 mm mineral fibre where the maker asks for it (5-01).

## 5. Carcass and fronts (3-01 … 3-03)

- Recessed plinth (main): plinth front 50 behind the unit front, i.e. 70 behind the worktop edge; height 110 including levelling (secondary 50–150). The worktop edge stands at least 5 ahead of a tall unit front.
- Flush plinth (secondary): plinth flush with the fronts; mind the door swing (min. 90 shown).
- Joint between doors: 4 (maker-specific). Joint between drawer fronts: 3–5.
- Unit width tolerance: ±0.5 for every width.
- Between units separated by a visible or intermediate side: half a joint each side; the side's thickness is not fixed.

## 6. Appliances (chapter 5)

**Built-in 600 appliances (EURO, 5-11):** niche 600 wide (appliance 600 −2/−5), niche 600 high (−2/−5), niche depth min. 580 (SMS: min. 605), inner width 560–568. A filler ("compensation element") sits above or below the appliance.

**Fridges:**
- Under the worktop (5-12): appliance −2/−5 of the niche, 3 gap under the worktop; EURO niche 600 wide, 580 deep.
- In a tall unit, SMS (5-13.1): niche 550 wide, cabinet 565 deep, wall units above/below in multiples of 127.
- Ventilation (5-13, 5-14): min. 200 cm² at the bottom and at the top, inside the appliance width (a joint alone is not enough); 40–50 free space behind, min. 40 above the cabinet.
- Integrated fridge, EURO (5-14): width 600, niche 580 deep, inner width min. 560, depth min. 550; plinth grille 200 cm².

**Warming drawer / control box (5-07):** opening depth min. 400, min. 60 in front, joint min. 2, side overhang max. 20, side joint max. 2.

**Hob with drawers below (5-06):** joint 3–6 wider than the niche; spare cable kept outside the drawer; leave an air path (induction).

**Clearances above the hob (5-09):**

| Hob | To furniture above | To the hood |
|---|---|---|
| Ceramic (induction / electric) | 600 | 600 |
| Cast-iron plates | 600 | 600 |
| Teppan yaki | 600 | 600 |
| Open gas | — | 650 (EN 60335-2-31) |
| Solid fuel (wood) | per AEAI fire directive 24-15 | |

**Heat (5-10):** niche walls may rise at most 70 K (90 °C max); front edges next to an oven at most 45 K (55 K against an end side). Gap appliance → front: min. 4 (EURO), min. 3 (SMS).

**Levelness (5-02, 5-03):** built-in hob max. 5 ‰ (0.5 per 100); hot cooking plates max. 1.5 per 100.

## 7. Connections (chapter 6)

Heights from the floor. SMS with a 105 plinth (6-01), EURO with a 100 plinth (6-02):

| Item | SMS | EURO | Where |
|---|---|---|---|
| Cooker / oven in a base unit | 160 | 260 | centred |
| Hob control box, independent hob | 800 | 800 | centred |
| Oven in a tall unit at 5/6 (635) | 800 | 800 | centred |
| Oven in a tall unit at 6/6 (762) | 950 | — | centred |
| Two/three appliances stacked | 410, 800, 1180 | floor + 30–60 | centred |
| Fridge up to 12/6 / above 12/6 | 1850 / 2050 | 1850 / 2050 | centred |
| Dishwasher, under-counter fridge, water heater | 600 | 600 | side niche, 160 from the axis |
| Built-in hood, microwave in a tall unit | 2050 | 2050 | hood 180 off-centre |
| Lighting | 1360 | 1360 | free |

Plumbing (6-03, 6-04): drain Ø 56 at 400, cold and hot water G ½" at 600; in a 550 sink unit, from the axis: hot 70 + 100 to one side, drain 110 to the other, socket 160 off the axis; the whole block may shift max. 50 from the unit's centre. Gas cooker G ½" at 160 (6/6) or 220 (600 appliance).

Dishwasher in a tall unit (6-05): raised about 230–450 (SMS: 1/6–2/6); widths 450 / 550 / 600; protect the unit above from steam.

## 8. Hoods (chapter 7)

| Hood | Height above the hob | Recommended from the floor | Overhang over the hob |
|---|---|---|---|
| Built-in (in a wall unit) | 500–600 (max. 1150) | 1400–1500 | at least the hob's width |
| Wall / angled | 700–800 (max. 1150) | 1600–1700 | ≥ 100 each side, ideally 8° |
| Island / telescopic | 700–800 (max. 1150) | 1600–1700 | ≥ 180 each side, ideally 15° |
| Ceiling | 900–1100 (max. 1150) | 1800–2000 | ≥ 180 each side, ideally 15° |

Minimum distance to the hood body: electric 600, gas 650, wood stove 500–1200 (AEAI 24-15).

Ideal overhang per side (7-05.4): at 600 above the hob 84 (wall) / 161 (island); at 800, 112 / 214; at 1000, 141 / 268; at 1150, 162 / 308.

Airflow (7-04): room volume × 10–15 air changes per hour, minus 20 % for the furniture; e.g. 5 × 4 × 2.4 m → 384–576 m³/h. Normal level limited to 650 m³/h (EU 66/2014). Recirculation outlet ideally 500–600 cm², through a ducted grille rather than a shadow gap; recirculating downdraft systems need an air outlet in the plinth. Duct pressure-loss tables (Ø 125 / 150 / 180 round, flat ducts) are on sheets 7-08.1 … 7-08.3.

## 9. Sound-insulated fitting (chapter 8, SMS / SMS+)

Every fixing and contact point is insulated: one bare screw or nail bridges the sound. Rubber strips min. 4 thick, about 45 Shore A, under plinths and behind units; rubber dowels and sleeves for wall fixings; 5 mm min. left open between wall tiling and units for a permanently elastic joint; the back panel never touches the wall; each hanging rail fixed with min. 4 screws.

## 10. Standards cited (chapter 9)

SN EN 1116 (coordinating sizes), SN EN 14749 (safety of storage furniture and worktops), SN EN 16122 (strength and stability), SN EN 15828 / 15939 (hinges, wall fixings), SN EN 61591 (hoods), SN EN 60335-2-6 / -2-31 (cookers, hoods), SIA 181 (noise), SIA 241 (joinery), SIA 382/1 and 382/5 (ventilation), AEAI 2015 fire directives 1-15, 24-15, 25-15, panel standards SN EN 309 … 14323.
