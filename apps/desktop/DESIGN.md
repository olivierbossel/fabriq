---
name: timbr
description: Desktop workbench that turns a scanned joinery drawing into a checked parts list and a reproducible quote.
colors:
  rail: "#33373a"
  rail-raised: "#454a4e"
  rail-hover: "#3d4245"
  rail-ink: "#f2f3f1"
  rail-text: "#c9cdca"
  rail-muted: "#a3a8a5"
  ground: "#e7e4dd"
  sheet: "#fbfaf7"
  strip: "#efece6"
  line: "#d3cfc6"
  line-soft: "#e3dfd6"
  line-row: "#efece5"
  ink: "#24272a"
  ink-muted: "#5c605e"
  ink-faint: "#8b8f8c"
  accent: "#2f6b4f"
  accent-hover: "#285c44"
  accent-ink: "#1f4a37"
  accent-soft: "#e6efe9"
  warn-bg: "#f4e6c9"
  warn-row: "#fbf3e2"
  warn-line: "#e3c88f"
  warn-ink: "#7a4e0b"
  block-bg: "#f6dcd8"
  block-row: "#fbeeee"
  block-line: "#e7b4ad"
  block-ink: "#9b2c22"
  scale: "#c9c3b6"
  drawing: "#45484a"
  dimension: "#7d8183"
typography:
  title:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  total:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  amount:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  body:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.25rem"
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.71875rem"
    fontWeight: 400
    lineHeight: "1rem"
    fontFeature: "\"tnum\" 1"
  caption:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: "1rem"
    fontFeature: "\"tnum\" 1"
rounded:
  scale-bar: "1px"
  chip: "3px"
  flag: "4px"
  control: "6px"
  sheet: "8px"
  pill: "9999px"
spacing:
  cell-x: "8px"
  cell-y: "6px"
  cell-x-wide: "10px"
  panel-x: "14px"
  panel-y: "12px"
  gutter: "14px"
  shell-x: "20px"
  page-x: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 14px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-primary-disabled:
    backgroundColor: "{colors.line}"
    textColor: "{colors.ink-muted}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  button-secondary-disabled:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-faint}"
  nav-item:
    textColor: "{colors.rail-text}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  nav-item-hover:
    backgroundColor: "{colors.rail-hover}"
    textColor: "{colors.rail-ink}"
  nav-item-active:
    backgroundColor: "{colors.rail-raised}"
    textColor: "{colors.rail-ink}"
  status-pill-warn:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  status-pill-block:
    backgroundColor: "{colors.block-bg}"
    textColor: "{colors.block-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  status-pill-clear:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  message-flag-warn:
    backgroundColor: "{colors.warn-bg}"
    textColor: "{colors.warn-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.flag}"
    padding: "0 4px"
  message-flag-block:
    backgroundColor: "{colors.block-bg}"
    textColor: "{colors.block-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.flag}"
    padding: "0 4px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
    padding: "16px 20px"
  board-card:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  board-card-selected:
    backgroundColor: "{colors.sheet}"
  select:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "4px 24px 4px 8px"
  table-row-hover:
    backgroundColor: "{colors.accent-soft}"
  table-row-warn:
    backgroundColor: "{colors.warn-row}"
  table-row-block:
    backgroundColor: "{colors.block-row}"
  chip-row:
    rounded: "{rounded.chip}"
    width: "15px"
    height: "10px"
  chip-legend:
    rounded: "{rounded.chip}"
    width: "30px"
    height: "20px"
  chip-header:
    rounded: "{rounded.chip}"
    width: "45px"
    height: "30px"
  chip-sample:
    rounded: "{rounded.chip}"
    width: "60px"
    height: "40px"
  cost-strip:
    backgroundColor: "{colors.strip}"
    height: "64px"
    padding: "0 20px"
---

# Design System: timbr

## Overview

**Creative North Star: "The Decor Sample Fan"**

timbr looks like the workshop's own materials laid on a bench: an anthracite rail like the printed backing of a decor sample card, a warm stone ground, and off-white sheets of paper on which the real work happens. The system's colour does not come from the interface. It comes from the boards: every board in the company profile carries its real decor colour, and that colour travels as one small chip with every part, cost line and drawing face that uses it. The interface around those chips stays neutral and warm so that the materials are what the eye reads.

Density is high and deliberate. Staff compare a drawing with a parts list for long sessions, so the shell uses a 13px body, one grotesk family, tabular figures everywhere and hairline warm rules instead of boxes inside boxes. One forest green marks selection, the hover link between a drawn part and its list row, sheet fill, the primary action and the final total. Amber and red appear only when the engine says something is a warning or blocking.

The build is code-led: no raster imagery. The drawing itself is rendered as line work in the technique of a joinery elevation, with fronts filled in the front board's decor colour.

**Key Characteristics:**
- Anthracite rail, stone ground, off-white work sheets, warm strip for money.
- Decor chips in real board colours, one 3:2 form at four sizes.
- One typeface (Public Sans) with tabular figures on every surface.
- One forest accent; amber and red reserved for engine messages.
- Flat: depth by tone and 1px warm lines, never by drop shadow.
- Precision over polish: lengths always carry one decimal, money uses the market's own number style.

## Colors

A warm neutral workshop palette with one forest accent and two alarm tones; all other colour is board data.

### Primary
- **Forest Selection** (accent): selected board card ring and border, sheet-fill bars in the board legend, highlighted part strokes in the drawing, the Create quote button, focus outlines. Text on it is white.
- **Forest Hover** (accent-hover): hover state of the primary button only.
- **Deep Forest Ink** (accent-ink): the total including VAT in the cost strip; the one figure that reads in colour.
- **Forest Wash** (accent-soft): fill of the hovered part row and of the highlighted panel in the drawing, so the row and the drawn piece light up together.

### Secondary
- **Amber Warning** (warn-bg / warn-row / warn-line / warn-ink): engine warnings only. Pill and flag fill, the wash on a flagged part row, pill border, and text.
- **Brick Blocking** (block-bg / block-row / block-line / block-ink): engine blocking messages only, plus the "No price" line that replaces the totals when a design cannot be manufactured.

### Neutral
- **Anthracite Rail** (rail): the left navigation rail, like a sample card's printed backing.
- **Rail Raised** (rail-raised) and **Rail Hover** (rail-hover): active and hovered navigation items.
- **Rail Ink / Rail Text / Rail Muted** (rail-ink, rail-text, rail-muted): brand and active item, idle items, footer note.
- **Stone Ground** (ground): the app background between sheets.
- **Off-white Sheet** (sheet): every work area, card, table head, select and secondary button.
- **Bench Strip** (strip): the cost strip at the bottom of the project screen.
- **Warm Line / Soft Line / Row Line** (line, line-soft, line-row): sheet borders and top-bar rule; dividers inside a sheet; table row rules. Three steps, each lighter as it goes deeper into the content.
- **Graphite Ink / Muted Ink / Faint Ink** (ink, ink-muted, ink-faint): body text; labels, part numbers, secondary facts; disabled text and the select hover border.
- **Scale Tan** (scale): the to-scale length bars and scrollbar thumbs.
- **Drawing Graphite** (drawing) and **Dimension Grey** (dimension): carcass strokes, door swings and handles; dimension lines and dashed shelves in the elevation.

### Named Rules
**The Board Is Data Rule.** Board colours are never tokens. A chip, a drawn front or any material swatch takes its colour from the board's `color` field in the company profile. When a board has no colour, the neutral fallback (#d6d2c9) shows that the data is missing.

**The One Forest Rule.** Green means "selected, linked or go". It marks the selected board, the hovered part, sheet fill, the primary action and the final total. It is never decoration and never a second status colour.

**The Two Alarms Rule.** Amber and brick appear only when the engine issues a warning or a blocking message. Info-level messages use line-soft and muted ink.

**The Guess Is Not An Alarm Rule.** A value an AI model guessed is marked by line style and text, never by colour: a dashed Faint Ink border and a "guess" tag (see Guess mark). Amber and brick stay with the engine; forest stays with selection and go.

## Typography

**Display Font:** none; the system has no display face.
**Body Font:** Public Sans (Variable), with ui-sans-serif and system-ui fallback.

**Character:** A workhorse grotesk that stays legible at 11px. One family, ranked by size and weight only, with tabular figures switched on globally so every column of numbers aligns.

### Hierarchy
- **Title** (600, 17px, 1.25): the screen heading in the top bar (project name) and on placeholder screens.
- **Total** (600, 20px, 1.25): the total including VAT, in Deep Forest Ink.
- **Amount** (600, 15px, 1.25): other money figures in the cost strip. The brand wordmark in the rail uses the same size at 700.
- **Body** (400, 13px, 20px line): table cells, navigation, buttons, prose in sheets. Part and board identifiers in rows sit at 600; quantity at 600.
- **Label** (400 to 600, 11.5px, 16px line): pills, guide-word line, sheet sub-headings, board names, market and channel labels.
- **Caption** (400 to 600, 11px, 16px line): table column heads, message flags, amount labels, the drawing caption, dimension figures and the rail footer.

### Named Rules
**The Tabular Everywhere Rule.** `font-variant-numeric: tabular-nums` and `"tnum" 1` are set on the body and never switched off. Numeric columns are right-aligned. Lengths always show one decimal (1920.0), because the engine rounds to 0.1 mm.

**The One Voice Rule.** One family carries the whole interface. Hierarchy comes from size and weight steps of 11 to 20px, never from a second face or from uppercase tracking.

## Layout

A fixed desktop shell for windows 960 to 1920px wide. The root is a two-column grid: a 208px rail and a flexible work column.

The project screen is a three-row grid: a 58px top bar, the work area, and a 64px cost strip. The work area holds two sheets side by side with a 14px gutter and 20px shell padding: the drawing on the left at full height, the parts list on the right. The drawing column takes 36% (min 220px) below 1100px, 33% (min 260px) from 1100px, and 38% (min 280px) from 1400px.

Density steps up with width instead of the layout reflowing:
- **1024px:** the project size summary appears in the top bar; market and channel labels become visible; cost strip gaps widen from 16 to 28px.
- **1100px:** board names appear in legend cards and part rows; the Edges column appears; cell padding widens from 8 to 10px.
- **1240px:** the Length to scale column appears.
- **1400px:** length bars widen from 72 to 96px; weight and engine version appear in the cost strip.

Inside a sheet, sections are divided by soft lines with 14px horizontal and 8 to 12px vertical padding. Table cells use 8px by 6px padding. Placeholder screens use 32px by 28px page padding and a two-column grid (content, 22rem aside) capped at 56rem.

Only one area scrolls at a time: the parts table scrolls under a sticky head; the shell, top bar and cost strip never move.

**Edit design mode** keeps the frame. From 1536px the work area has three columns: drawing (30 %, min 280px), design sheet (23rem) and parts sheet. Below 1536px the design sheet and the parts sheet share the right column and a Design | Parts list switch at the top of that column chooses one; the drawing, the status pill and the cost strip stay in view. Below 1100px the edit toggle uses its short label and the quote-saved confirmation is announced only, so the top bar fits 960px.

## Elevation & Depth

The system is flat. Depth is expressed by tone (anthracite rail, stone ground, off-white sheet, bench strip) and by 1px warm lines. There are no drop shadows on sheets, buttons, cards or menus.

### Shadow Vocabulary
- **Printed edge** (`box-shadow: inset 0 -1px 0 rgb(0 0 0 / 0.08)`): on decor chips only, with a 1px `rgb(0 0 0 / 0.15)` border, to read as the cut edge of a printed sample.

### Named Rules
**The Flat Sheet Rule.** Sheets lie on the ground; they do not float. Separation is a tone step plus a line, and the selected state is a ring, not a lift.

## Shapes

Corners are small and functional, scaled to the size of the object: 1px on length bars, 3px on decor chips, 4px on message flags, 6px on buttons, selects, navigation items and board cards, 8px on sheets. Status pills in the top bar are the one fully round form, so the warning count reads as a status and not as a button group.

The decor chip is the system's signature form: a 3:2 rectangle at fixed sizes, nearly square-cornered, with a thin dark border and a printed bottom edge. The brand mark in the rail is three chips joined edge to edge (white, oak, walnut).

Borders are 1px throughout. Selected states add a 1px accent ring to the 1px accent border (2px of green total), never a heavier stroke.

## Components

### Buttons
Quiet, rectangular, compact.
- **Shape:** gently rounded (6px).
- **Primary:** forest fill with white 13px medium text, 6px by 14px. One per screen: Create quote on a project, Create project on the project list, Read drawing on the intake screen (Open AI models when no model is usable), Apply to project on the review screen. A stored quote is read-only and has none.
- **Hover / Focus:** hover darkens to Forest Hover; focus shows a 2px forest outline at 2px offset (in the rail, the outline is Rail Ink).
- **Disabled:** primary turns to Warm Line fill with Muted Ink text and a not-allowed cursor; the reason sits in the title.
- **Secondary:** sheet fill, warm-line border, ink text, 6px by 12px. Quotes (with the count) opens the quote history. Read drawing opens drawing intake; below 1240px it uses its short label (Drawing, Plan, Zeichnung, Disegno) so the top bar fits 960px.

### Chips
- **Decor chip:** one 3:2 form at four sizes: row (15×10), legend (30×20), header (45×30) and sample (60×40). Fill is the board's colour; border `rgb(0 0 0 / 0.15)`; printed bottom edge. Decorative and `aria-hidden`; the board code always sits next to it as text.
- **Status pill:** round, 11.5px medium. Amber or brick by worst level, with the count ("2 warnings", "1 blocking"). It is a toggle: pressed, it filters the list to flagged parts, adds a 2px ring in the current colour at 40%, and appends "showing". With no messages it becomes a neutral outlined "No warnings".
- **Message flag:** a short inline tag after the part name ("may sag"), 11px semibold, 4px corners, amber, brick or line-soft by level. The full message text is in the row title.

### Cards / Containers
- **Sheet:** off-white, 1px Warm Line border, 8px corners, no shadow. Placeholder and fact sheets use 20px by 16px padding; work sheets are padded by their sections.
- **Facts list:** a two-column definition grid inside a sheet: muted keys, medium-weight values, 24px column gap.

### Inputs / Fields
- **Select:** sheet fill, warm-line border, 6px corners, 13px medium ink, 4px top and bottom padding. Hover darkens the border to Faint Ink. Labels sit inline to the left in 11.5px muted text and become screen-reader only below 1024px.

- **Number field:** a text input (`inputMode="decimal"`) styled like the select, right-aligned tabular figures, the unit in 11px Faint Ink inside the right edge. It accepts a dot or a comma and shows the number in the interface language's style. An automatic size leaves it empty with the resolved value as placeholder ("auto · 581.0").
- **Field label and error:** 11.5px muted label above the control; a schema error sits under it in 11.5px medium ink, the control's border turns ink and it carries `aria-invalid`. Input errors never use amber or brick: those stay for engine messages.
- **Guess mark:** a value the AI model guessed. The field's border turns dashed Faint Ink, and its label is followed by a tag: 11px muted "guess" text and a ✓ confirm button inside a 1px dashed Faint Ink box with 4px corners. The label truncates rather than wrapping, so marked and unmarked fields stay aligned. Column toggles and section cards containing a guess take the dashed border too; a guess on a whole column or section puts the tag next to its actions or kind switch. Editing the value or pressing ✓ removes the mark. No colour is involved (see The Guess Is Not An Alarm Rule).
- **Switch:** a small radio group of 2 or 3 options in one warm-line box (2px inner padding); the checked option takes Forest Wash with Deep Forest Ink text. Used for a section's kind, for the Design | Parts list switch and for the 2D | 3D switch of the drawing sheet.

### Design Sheet
The editor of the project's design, a sheet like the others. A toolbar row (switch on narrow windows, Undo and Redo as small secondary buttons, the save status in muted 11.5px, in ink when the design is not saved), then three sections divided by soft lines: Cabinet (fields, board selects with their legend chip), Columns (one toggle per column, flex-grown by its resolved width so the row reads as a plan; selected = forest border and ring) and the selected column's Sections, listed top to bottom as drawn, each a card with the kind switch, its fields and up/down/remove icon buttons; the selected card takes the forest border and ring. Secondary actions (Add, Duplicate, Remove, Move) are quiet text links. Engine messages about an element are listed under it in amber, brick or muted text by level. In the drawing, the selected opening is outlined in a 2px dashed forest line; clicking a piece selects its column and section.

While the design is invalid, the drawing and parts list show the last valid result at half opacity with a caption saying so, the status pill becomes a neutral "Design incomplete" and the cost strip shows one ink line instead of amounts.

### Drawing intake
Two screens in the Projects section with the project screen's frame.
- **Intake screen:** top bar with the back link to the project, the title, the model in use (from 1100px) and the primary Read drawing (Read again after a failure). Work area: the scan sheet (a dashed 2px Warm Line drop zone with "Drop a drawing here" until a file is chosen, then the scan viewer) and a 16–22rem side sheet: intro, file facts (name, pixel size sent), a page select for multi-page PDFs, Choose another file; while reading, the attempt line ("Reading the drawing · attempt 1 of 3", then "Correcting the reading · attempt 2 of 3"), elapsed seconds, a 4px Scale Tan progress bar by attempt, the problems being corrected and Cancel; after a failure, the outcome and the remaining problems in ink. Dropping a file anywhere on the work area tints it Forest Wash. Without a usable model the work area is one sheet explaining why, with Open AI models as the primary button.
- **Review screen ("Confirm these values"):** top bar with "‹ Discard" (back to the project, nothing stored), the title, an outlined pill counting the guesses left ("3 to check", dashed while any remain), then New project (secondary) and Apply to project (primary). Apply on a project with quotes opens a confirmation row under the top bar (ink text, Replace design and Cancel as secondary buttons). Work area: scan sheet, values sheet (the design sheet with the model's notes at the top, status "Proposal · not stored yet") and, from 1400px, an elevation sheet of the proposal; below 1400px a Values | Elevation switch chooses the right sheet. The bottom strip shows parts count, the engine's status pill (amber or brick only for engine messages), production cost and the total for the first market and the pro channel, and the line "The model proposes; the engine computes parts and price" from 1100px.
- **Scan viewer:** the image fitted with a 12px margin; wheel zooms around the pointer, drag pans, double-click fits; bottom-right zoom percentage in caption muted ink and three small 24px tool buttons (−, Fit, +) in sheet fill with a Warm Line border. No shadow.

### Navigation
- **Rail:** anthracite, 208px, 20px by 14px padding. Brand mark and 15px bold wordmark, then a vertical list of 13px items with 8px by 10px padding and 6px corners. Idle in Rail Text; hover lifts to Rail Hover with Rail Ink text; the current item uses Rail Raised, semibold Rail Ink and `aria-current="page"`. The footer pins the active profile and version in 11px Rail Muted.

### Board Legend
The parts sheet opens with one card per board in use, auto-fit at 132px minimum. Each card shows the legend chip, net area, board code and thickness, board name (from 1100px), and a 4px sheet-fill bar in forest with the sheet count. Cards are toggle buttons: pressed, they filter the list to that board and take the forest border and ring.

### Parts Table
- **Guide words:** above the table, a muted 11.5px line names the first and last part in view ("P01 Side — P13 Drawer front") and the line and part counts, updated on scroll and announced politely.
- **Head:** sticky, sheet fill, 11px semibold muted, soft-line rule.
- **Rows:** 13px, row-line rule, numbers right-aligned, quantity semibold. Each row carries the row chip with the board code, length, width, quantity, a to-scale length bar and an edge summary ("L1 · 1.0", "all · 2.0").
- **Length to scale:** a 6px Scale Tan bar whose width is the part length over the usable sheet length.
- **States:** flagged rows take a warn or block wash; the hovered or focused row takes Forest Wash, and its pieces light up in the drawing. Hovering a piece in the drawing lights its row. Rows are focusable.

### Drawing Sheet
The front elevation is drawn from the resolved design at the largest scale that fits, centred, in the line technique of a joinery drawing: carcass in Drawing Graphite at 1.2px, shelves dashed in Dimension Grey, door swings dashed, handles at 2.4px with round caps, fronts filled with the front board's decor colour. Dimension lines with ticks and 11px figures sit outside the carcass. Highlighted pieces switch to forest at 2.2 to 3.5px with Forest Wash fill. A caption in the top left corner names the view and the unit.

### 3D View
The drawing sheet's 2D | 3D switch (right of its caption) swaps the elevation for a 3D model of every cabinet of the design, built from the engine's part layout; the cabinet choice belongs to 2D and hides in 3D. The view is a joinery model, not a rendering:
- **Boards:** each part is a box in its board's decor colour, lit by an ambient light and two soft directional lights so that faces differ by tone, (Board Is Data; missing colour shows the #d6d2c9 fallback), with Drawing Graphite edge lines at about 55 % opacity so that panels read separately. No textures, no cast shadows, no environment; the canvas is transparent on the sheet.
- **Camera:** perspective, from front-right and slightly above, fitted to the design (refitted when the exploded view is turned on or off). Drag turns, the wheel zooms, right-drag pans. It never turns by itself.
- **Highlight:** the hovered or focused part line lights all its pieces: decor mixed 60 % with forest, forest edges. When the lit pieces sit behind the fronts (shelves, drawer boxes), the fronts turn translucent so they show. Pointing at a piece lights its row; in edit mode a click selects its cabinet, column and section.
- **Tools:** a row of small secondary buttons at the bottom left of the sheet, 11.5px medium: Hide fronts and Exploded (toggles: pressed = forest border and ring, `aria-pressed`) and Reset view. Exploded moves sides apart, the top up, the base down, the back away and shelves, drawer boxes and fronts forward over 250 ms; with reduced motion it jumps.
- **Loading:** three.js is fetched the first time 3D is chosen; meanwhile the sheet shows "Loading the 3D view…" in muted caption text. Without WebGL the sheet shows one ink line saying so and pointing back to 2D.

### Cost Strip
A 64px bench-strip band: amount stacks (11px muted label over a 15px semibold figure) from production cost to net and VAT, ending with the total in 20px Deep Forest Ink. Market and channel selects sit at the right. When the design is blocked, the price stacks are replaced by one brick line.

## Do's and Don'ts

### Do:
- **Do** take every material colour from the board data and show it through the decor chip at one of its four sizes.
- **Do** keep tabular figures on and right-align numeric columns; show lengths with one decimal and money in the market's number style.
- **Do** separate surfaces by tone and 1px warm lines (line, line-soft, line-row) in that order of depth.
- **Do** reserve forest for selection, the part-to-drawing link, sheet fill, the single primary action and the total.
- **Do** link the drawing and the list both ways on hover and focus with Forest Wash.
- **Do** reveal columns and secondary facts as the window widens (1100, 1240, 1400px) rather than reflowing the layout.

### Don't:
- **Don't** add board or decor colours to the token set, or use a decor colour for interface chrome.
- **Don't** use amber or brick for anything other than engine warnings and blocking messages.
- **Don't** add drop shadows to sheets, cards, buttons or menus; the inset printed edge belongs to the decor chip alone.
- **Don't** introduce a second typeface, a display face or uppercase tracked labels.
- **Don't** add a second green or a second primary button to a screen.
- **Don't** show a price when the engine has blocked the design; replace it with the brick "No price" line.
