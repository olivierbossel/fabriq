---
name: Fabriq
description: Desktop workbench that turns a scanned joinery drawing into a checked parts list, a cutting plan and production files.
colors:
  ink: "#034fc3"
  background: "#ecf0f8"
  foreground: "#152238"
  card: "#ffffff"
  popover: "#ffffff"
  canvas: "#f3f7ff"
  grid: "rgb(3 79 195 / 0.075)"
  primary: "#034fc3"
  primary-foreground: "#ffffff"
  primary-soft: "#e4ecfa"
  primary-ink: "#023890"
  highlight: "#034fc3"
  ring: "#4b7ed6"
  secondary: "#eff3fb"
  muted: "#f0f4fc"
  muted-foreground: "#546073"
  faint: "#647185"
  accent: "#ebeff7"
  border: "#dbe2ee"
  border-soft: "#e9edf5"
  input: "#d2d9e5"
  warn-soft: "#f7ecd4"
  warn-row: "#fcf6e9"
  warn-border: "#e6cd94"
  warn-foreground: "#7a4e0b"
  block-soft: "#f8e0dc"
  block-row: "#fdf1ef"
  block-border: "#ebb8b0"
  block-foreground: "#9b2c22"
  destructive: "#b3362a"
  drawing: "#33435e"
  dimension: "#637188"
  scale: "#c6cdd9"
  chip-border: "rgb(0 0 0 / 0.16)"
  dark-background: "#061125"
  dark-foreground: "#e1e8f4"
  dark-card: "#0f1b30"
  dark-popover: "#152137"
  dark-canvas: "#0a162b"
  dark-grid: "rgb(140 180 255 / 0.065)"
  dark-primary: "#306ace"
  dark-primary-soft: "#102d5e"
  dark-primary-ink: "#91b2e9"
  dark-highlight: "#7aa1e3"
  dark-ring: "#6e98e0"
  dark-secondary: "#19263c"
  dark-muted: "#152238"
  dark-muted-foreground: "#9da8b9"
  dark-faint: "#7f8a9c"
  dark-accent: "#1c2a40"
  dark-border: "#212f45"
  dark-border-soft: "#19263c"
  dark-input: "#2d3a52"
  dark-warn-soft: "#3a2f17"
  dark-warn-row: "#261f12"
  dark-warn-border: "#6d5527"
  dark-warn-foreground: "#f1c76e"
  dark-block-soft: "#3e1f1b"
  dark-block-row: "#2a1916"
  dark-block-border: "#74392f"
  dark-block-foreground: "#f4a497"
  dark-destructive: "#d9584b"
  dark-drawing: "#c1cde0"
  dark-dimension: "#8491a6"
  dark-scale: "#415068"
  dark-chip-border: "rgb(255 255 255 / 0.3)"
typography:
  heading:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  panel-title:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.5
    fontFeature: "\"tnum\" 1"
  title:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  total:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.25
    fontFeature: "\"tnum\" 1"
  body:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "22px"
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "18px"
    fontFeature: "\"tnum\" 1"
  caption:
    fontFamily: "Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    fontFeature: "\"tnum\" 1"
rounded:
  chip: "3px"
  sm: "6px"
  control: "8px"
  lg: "10px"
  panel: "14px"
  pill: "9999px"
spacing:
  gutter: "12px"
  panel-x: "24px"
  panel-x-wide: "32px"
  panel-y: "24px"
  inspector-x: "24px"
  card: "24px"
  dialog: "24px"
  list-row: "48px"
  cell-x: "8px"
  cell-y: "8px"
  control-height: "40px"
  control-compact: "32px"
  topbar-height: "64px"
  topbar-height-short: "56px"
components:
  panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.panel}"
  floating-control:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "4px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "8px 16px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "8px 16px"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "40px"
  button-ghost-hover:
    backgroundColor: "{colors.accent}"
  icon-button:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.control}"
    width: "40px"
    height: "40px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "40px"
  segmented:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "32px"
  segmented-selected:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
  option-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
  option-card-selected:
    backgroundColor: "{colors.primary-soft}"
  tab-line:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label}"
    height: "44px"
  tab-line-active:
    textColor: "{colors.foreground}"
  badge-count:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
  badge-warn:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  badge-block:
    backgroundColor: "{colors.block-soft}"
    textColor: "{colors.block-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
  tooltip:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  table-row-hover:
    backgroundColor: "{colors.primary-soft}"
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
    width: "22px"
    height: "14px"
  chip-header:
    rounded: "{rounded.chip}"
    width: "45px"
    height: "30px"
---

# Design System: Fabriq

## Overview

**Creative North Star: "The Drafting Table"**

Fabriq is a drafting table under good light. The work fills the window: a quiet white top bar with the project's name and its steps (Drawing, Design, Scene, Render, Build), then the step edge to edge, with panels meeting on 1 px rules. In Design the elevation is the surface the cabinet is built on, with its inspector on the left and the live 3D beside it; in Build a canvas on a faint 24 px grid shows the cabinet in line technique next to an inspector with the parts, the checks and similar past jobs. There is no sidebar: Projects, the library, textures, the profile and settings open in one overlay over the project and Esc puts it back, and every frequent action has a key. The canvas is the work; everything else is a tool laid next to it.

The interface carries almost no colour of its own. The colour comes from the boards: every board in the company profile has its real decor colour, and that colour travels as a small chip with every part, board row, drawn front and 3D face that uses it. One ink blue marks what is selected, linked or ready to go (the hovered part, the selected column, the primary action). Amber and brick appear only when the engine issues a warning or a blocking message.

Calm and readable rather than dense: staff compare a drawing with a parts list for long sessions, often at arm's length, so the body is 15 px Public Sans with tabular figures everywhere, controls are 40 px, panels breathe with 24–32 px gutters, and secondary columns appear only when their panel is wide enough. The copy is short: labels, not sentences; explanations wait in tooltips.

The components are shadcn/ui (Radix primitives, copied into `src/components/ui/` and sized to the scale below), with lucide icons. A light and a dark theme share every token name.

**Key characteristics:**
- The work edge to edge under a 56 px top bar: panels meet on 1 px rules; list pages keep white cards (dark: raised graphite) with 14 px corners on the grey ground.
- A canvas on a grid with controls floating over it; an inspector with tabs and count badges.
- Decor chips in real board colours; the interface stays neutral around them.
- One accent, the ink blue of the app icon, written once (`--ink`); every other blue is derived from it. The whole interface reads as blue ink on white paper; dark, as a blueprint.
- Amber and brick only for engine messages, with their own dark values.
- One typeface (Public Sans), tabular figures on every surface.

## Colors

Tokens use shadcn's variable scheme (`background`, `card`, `primary`, `muted`, `accent`, `border`, `ring`…) plus Fabriq extensions. Light values are on `:root`, dark values on `.dark`; components use the token names only (`bg-card`, `text-muted-foreground`, `stroke-drawing`) and never branch on the theme.

### Accent
- **Ink** (`--ink`, #034fc3): the ink of `assets/fabriq-app-icon.png`, the one place the blue is written. Changing the accent is one line.
- **Primary** (= ink; dark: 86 % with white, to stand out on navy): fill of the primary button, white text. `src/theme/contrast.test.ts` checks every text and ground of both themes (4.5:1).
- **Primary Soft** (ink 11 % into white; dark: 34 % into the panel): the wash on the hovered part row, the selected column and section, the highlighted piece in the drawing, the selected board in the legend, the selected option card, the pressed Edit button.
- **Primary Ink** (ink 80 % with black; dark: 45 % with white): the accent as text: the total, link buttons. Ink itself is too dark as text on the dark panel.
- **Highlight** (ink; dark: 55 % with white): the accent as a line on the canvas and as the selection ring.
- **Ring** (ink 75 % with white; dark: 60 %): focus rings.

### Neutrals
- **Background** (#ecf0f8 / dark #061125): the ground between panels. Every neutral has the ink's hue (OKLCH 260.5): a tint in light (chroma 0.011 to 0.018, text up to 0.05), navy in dark (0.045 for surfaces, about 0.02 to 0.03 for text), so the warm decor chips and wood stand out against a cool ground.
- **Card** (#ffffff / #0f1b30): every panel; **Popover** (#ffffff / #152137): menus, selects, dialogs.
- **Canvas** (#f3f7ff / #0a162b) with **Grid** (7.5 % ink / 6.5 % light blue) lines every 24 px.
- **Foreground** (#152238 / #e1e8f4), **Muted Foreground** (#546073 / #9da8b9), **Faint** (#647185 / #7f8a9c): text in three steps; all three pass 4.5:1 on their panel.
- **Muted** and **Secondary**: tracks of segmented controls, count badges, the model-notes block. **Accent** (#ebeff7 / #1c2a40): shadcn's neutral hover fill in menus, ghost buttons and inactive tabs. It is not the brand colour.
- **Border** (#dbe2ee / #212f45), **Border Soft** (#e9edf5 / #19263c), **Input** (#d2d9e5 / #2d3a52): panel edges; dividers and row rules inside a panel; field borders.

### Engine messages
- **Amber warning** (`warn-soft`, `warn-row`, `warn-border`, `warn-foreground`): pill and flag fill, the wash on a flagged row, borders, text. Dark: text #f1c76e on #3a2f17 (8.2:1).
- **Brick blocking** (`block-*`): the same four roles. Dark: #f4a497 on #3e1f1b (7.5:1). The dark row washes (#261f12, #2a1916) keep body text above 13:1.
- **Destructive** (#b3362a / #d9584b): the confirm button of a delete or remove alert dialog only.

### Drawing
- **Drawing** (#33435e / #c1cde0): carcass, handles, door swings in the elevation. **Dimension** (#637188 / #8491a6): dimension lines, figures and dashed shelves. **Scale** (#c6cdd9 / #415068): to-scale bars, scrollbar thumbs.
- **Chip Border** (16 % black / 30 % white): the edge of every decor chip, so a white or a walnut chip keeps an outline on either panel.

### Named Rules
**The Board Is Data Rule.** Board colours are never tokens and never change with the theme. A chip, a drawn front or a 3D face takes its colour from the board's `color` in the company profile. A board without colour shows the neutral fallback #d6d2c9.

**The One Ink Rule.** Saturated blue means "selected, linked or go": the hovered part and its pieces, the selected column, section and board, the single primary button, the total. Never decoration, never a status.

**The Two Alarms Rule.** Amber and brick are the engine's. Input errors, guesses and info messages stay neutral.

**The Guess Is Not An Alarm Rule.** A value the AI model guessed has a dashed Faint border and a "guess" tag with a ✓ confirm button. No colour.

## Theme

- Preference Light, Dark or System (default System), chosen in Settings › General and in the command palette, saved in `localStorage` as `timbr.theme` next to the language.
- An inline script in `index.html` applies `class="dark"` and `color-scheme` on `<html>` before the first paint. `ThemeProvider` (`src/theme`) follows the operating system while the preference is System.
- three.js cannot read CSS variables: `lib/css-color.ts` resolves a token (computed style, then a 1×1 canvas for `color-mix`) and the 3D view re-reads its edge and highlight colours on a theme change.

## Typography

**Family:** Public Sans Variable (OFL), ui-sans-serif fallback. No display face.

Tabular figures are on for the whole body (`tabular-nums`, `"tnum" 1`). Numeric columns are right-aligned; lengths carry one decimal (1920.0); areas and metres use the interface language's number style.

### Scale
The scale lives in the Tailwind `@theme` of `src/styles.css`; the class names are roles. Never write a pixel size (`text-[13px]`): pick the role.

| Class | Size / line | Role |
|---|---|---|
| `text-2xs` | 12 / 16 px | **Caption**: count badges, flags, kbd, canvas captions, footer meta. The floor: nothing is smaller. |
| `text-xs` | 13 / 18 px | **Label / meta**: field labels, tab labels, column heads, segmented options, secondary lines, tooltips. |
| `text-sm` | 15 / 22 px | **Body** (the default): table cells, fields, buttons, menu items, navigation, prose. |
| `text-base` | 16 / 24 px | **Panel title**: card and panel titles, profile section titles. |
| `text-lg` | 18 / 26 px | **Heading**: the screen's `h1` (the project's name, an overlay page's title), dialog titles, the total while editing. |
| `text-xl` | 22 / 28 px | **Title**: the project name in the inspector (18 px on short windows). |
| `text-2xl` | 24 / 30 px | **Total** (Primary Ink): the total including VAT. |

Hierarchy is by size and weight: screen heading > panel title > body. Group headings inside a panel are body size, semibold.

**The One Voice Rule.** One family; hierarchy by size and weight only; no uppercase tracking.

## Layout

A desktop window from 960 to 1920 px. The main window holds the open project: a top bar, then the step edge to edge, with no outer gutters. Everything else opens in the overlay over it.

### Spacing rules
- **No outer gutters** on the project steps: panels meet with 1 px borders. The overlay's pages (Projects, Textures, Settings, Company profile) keep their cards on the ground with 12 px around them.
- **Panel gutters** 24 px inside panels; 32 px (`xl:px-8`) on list pages from a 1280 px window. The inspector keeps 24 px.
- **Cards** 24 px padding, 20 px between header and content; **dialogs** 24 px padding, 20 px between groups.
- **Groups** in a panel are separated by 32 px of space (profile sections) or a Border Soft rule with 20 px above and below (inspector); fields in a grid have 16 px gaps.
- **Rows**: lists and record tables about 48 px (`py-3`); data-dense tables (parts list, profile tables) about 38 px, 32 px on short windows.
- **Controls**: 40 px (buttons, inputs, selects, icon buttons); compact 32 px (`size="sm"`, toolbar and table actions); line tabs 44 px.
- **No boxes inside boxes**: a table inside a panel sits on the panel with soft row rules, not in a bordered box; a selected record's form sits on a Muted surface (`bg-muted/60`, 14 px corners), not in a bordered card.

- **Overlay** (`components/shell/Overlay.tsx`, a Radix Dialog): one almost full-screen panel over the project with five tabs, Projects, Textures, mtextur, Profile and Settings (the Library tab, with ⇧⌘L, its macOS menu item, Add to library, Build's Similar tab and the intake's "past jobs as examples" setting, is out of the interface while `LIBRARY_UI` is off; its data stays and the intake still learns habits from the reviewed jobs already there). The panel sits 56 px from the top (48 px on short windows), so the window's title bar stays a drag region, and 24 px from the other edges (16 px under 1100 px), on a 40 % black scrim (55 % in dark); Card, 14 px corners, `shadow-2xl` (none in dark). Its 56 px header holds the tabs on the step tabs' muted track (each tab's tooltip: what it holds and its key), the tab's actions on the right (Open…, New project, Import…) and a ghost close button (tooltip "Close" with Esc, plus ⌘W on the mtextur tab). Each tab key opens its tab and closes the overlay when that tab is already showing; ⌃⇥ / ⌃⇧⇥ cycle the tabs; Esc, the close button or a click on the scrim closes it, an inner layer (a sheet, a menu, a dialog) first. Tabs stay mounted once visited, so a tab keeps its scroll and selection. The tab is saved in the session; whether the overlay is open is not (a restart reopens the project, overlay closed).
- **Welcome canvas** (`components/shell/Welcome.tsx`): the main window with no project open, the canvas grid and the logo in the title bar. Projects always sits over it and cannot be closed (no close button, Esc does nothing) until a project opens.
- **Top bar** (73 px with its line, 57 px on windows up to 760 px high or under 1024 px wide; `--top-bar` in `styles.css`; Card, one thin bottom border, no shadow): the logo has the same space at its left, above and below, 20 px (12 px on those small windows; `--top-bar-space`), which is also the side padding; 16 px between its three columns; on macOS it is the title bar, without the three window buttons (⌘W, ⌘M, full screen, the Window menu and a double click on the bar stay); elegance comes from spacing and alignment, not decoration. Left: the logo (the F alone, 32 px high), the project's name as the `h1` in the Heading role, a button with a chevron that opens Projects (⇧⌘H), and the meuble switcher. Inside an overlay tab the same bar holds the page's title (a parent page as a quiet back link) and its actions, in the overlay's header. Centre on a project, on the window's centre line: the step tabs (Drawing, Design, Scene, Render, Build) on a 40 px muted track with 36 px items (36 and 32 px on short windows); the current step is a Card pill (Input in dark). Right: the screen's actions at 36 px (32 px on short windows), then Shortcuts (⌘?) and Search (⌘K) as a pair. In the macOS app the bar is the window's title bar: empty parts drag the window and an 84 px inset leaves room for the window buttons (none in full screen).
- **Work area**: the screen edge to edge under the top bar (at least 88 % of a 1280 × 800 window). Only one region scrolls at a time.

### Project screen
A project has five steps, the tabs in the centre of the top bar (⌘1–⌘5): **Drawing** (the selected meuble's drawing and the record of its conversion), **Design** (the editor workspace), **Scene** (the room and what stands in it), **Render** (light, camera and images) and **Build** (the canvas and the inspector below). A project opens on the step it was left on (Design for a new one, and for one left on the former Hardware step); leaving a step saves the last change first.

- **Hardware** (no step of its own): each cabinet's fittings are set in Design (the cabinet menu's Hardware panel, and per piece in the side panel) and listed in Build's inspector (the Hardware tab); `components/hardware/groups.ts` groups them by role for both. The model field opens the picker (`HardwarePicker.tsx`): a dialog with brand chips (All, Workshop, Blum, Hettich, Grass) on a muted track, then a search list: Workshop default first, then the workshop's items, then each brand's, one line each with its specs on the right (angle, soft close, load, runner lengths; runners listed once per series). No prices. The choice goes to the design (`cabinet.hardware`, `front.hinges.count`, `cabinet.feet` / `hangers`), with undo. Design's side panel writes the same fields for the selection: a door's Hinge model and Hinges per leaf (a stepper with "rule 3" and Back to the rule when changed), a lift-up or drop-down front's Lift system, drawers' Runner series, and in the cabinet's Base panel its Feet and, when hung on the wall, its Wall hangers. Workshop settings › Hardware adds "Add from the standard catalog…" (the same search, copying the item so its price and reference can be set).
- **Build canvas** (flexible): the elevation (2D), the 3D model or the cutting plan (Sheets) on the grid. The 2D view shows the whole unit by default (`FurnitureElevation`, every cabinet where the layout puts it, lit from the parts list); with several cabinets, the select (Whole unit first, then each cabinet; [ and ] step through them) shows one cabinet at a time, and the inspector's size line follows (the unit's overall size and cabinet count, or the cabinet's). Floating top left: the 2D | 3D | Sheets segmented control, in 2D the Front, Side or Top select (U; the view of Design, `FlatSection`: pointing at a piece lights its line and the other way round; the whole unit is cut through its first floor cabinet, a cabinet shown alone through itself) and, in 2D with several cabinets, that select. 3D adds the camera group top right (view preset menu, zoom −, Fit, zoom +) and a toolbar at the bottom left (Open fronts, Hide fronts, Exploded, Dimensions; labels from a 520 px view, icons only below). The view caption sits at the bottom left in 12 px muted text.
- **Inspector** (a resizable panel: 460 px by default, 380–760 px, folds with ⌘\\): project name, customer and dimensions with the front board's header chip; line tabs with count badges (Parts, Hardware, then Source: ⌥1–⌥3; Checks and Similar are behind `CHECKS_UI` and `LIBRARY_UI`); Hardware lists the fittings by type (model and total, the type's rule in its tooltip) and under each its pieces with their counts, "rule N" where a count was changed, for the whole unit or the cabinet the 2D view shows; read only (models and counts are set in Design); the tab's content scrolls; the build line stays at the bottom: pieces, sheets (≈ while the cutting plan is computed) and metres of edging on the left, the engine version on the right from 400 px. No price, market, channel or quote shows: pricing is out of the interface (the engine still computes it).
- **Short windows** (`short` variant, window height up to 760 px: 1280 × 720 and the 960 × 600 minimum): a tighter inspector header (18 px title), 40 px tabs and 32 px table rows.
- The board legend and the flagged parts scroll with the parts table; the guide words and the table head stick to the top of the tab.
- The inspector is a size container: the board legend shows the board name from 520 px and the fill bar from 500 px; the parts table shows Edges from 470 px and the board code and the to-scale length from 560 px; the engine version in the build line shows from 400 px. Tabs tighten below 440 px.
- **Meubles** (units; `components/project/MeubleSwitcher.tsx`): a project holds one or more meubles, each its own design, drawing, place in the room and price line. In the top bar's status area: a quiet ghost "+" (Add unit, ⌥⌘N) while there is one; from two, an outline button (32 px) with the selected meuble's front view (a 36 × 24 px white sheet), its name and "2/3" in 12 px muted, opening the menu. The menu (320 px) lists the meubles, each with its front view on a 64 × 44 px white sheet, its name and its overall size in 12 px muted, and ⌥⌘1–⌥⌘9 on the right; the selected one has a Primary ring on its view, a Primary Soft row and a medium name. Then Add unit (⌥⌘N), Duplicate unit (⇧⌥⌘N), Rename unit… (⌥⌘R, a small dialog with one field) and Delete unit… (⌥⌘⌫, an alert dialog with a destructive button; the last meuble cannot go). Design, Drawing and Build work on the selected meuble; undo shows the meuble it changes. Build adds "All units" (A) to the floating controls, a ghost toggle in Primary Soft with Primary text when on: the parts, plan, checks and exports then cover every meuble, their cabinets named "Meuble – cabinet"; the inspector names the meuble (or "3 units") under the project. New meubles are a bookcase named "Unit n".
- **Panels**: every step's side panels resize and fold (⌘\\ the side panel, ⌥⌘\\ the second); their sizes are kept per layout in the session. **Focus mode** (⇧⌘F) hides the top bar and folds the side panels; a quiet pill at the top centre ("Leave focus mode", Esc) brings them back.

### Undo and history
`components/shell/HistoryControls.tsx`: Undo, Redo and History, ghost icon buttons first among the top bar's actions, on every step and in the Profile's header. Below 1024 px History shows only by its key, to leave room for the project's name.

- **One history per step** (`lib/step-history.ts`, pure; `lib/history-store.ts`, in memory until the app quits; 100 changes a step). Design has every change of the furniture, those made in Build and the units added or deleted from another step included; Build has its own; Scene and Render theirs; Drawing none; the Profile one for all its sections. A step never undoes another one's work: a change whose value was changed since from another step leaves the list.
- **Recorded in one place per kind**: `changeProject` (the design as a whole), `update` in `PresentWorkspace` (the scene, value by value), `edit` in `ProfileScreen`. Nothing to add where an edit is made. A slider, typing in one field, moving the camera or dragging a front is one change (same key within a second).
- **The list** (320 px popover, 36 px lines): the newest first, undone ones in Faint above the current point (Primary Soft), Start at the bottom, the time at the right. Click, or ↑ ↓ Home End ↵. The list stays open. Names come from comparing before and after (`lib/history-labels.ts`): "Shelf moved", "Cabinet 2 · Width: 900 mm"; the Undo and Redo tooltips name the change.
- **Pointing at a line lights its element**: the piece or cabinet in 2D and 3D, the unit or object of the Scene by a frame on the floor and its row.
- **Kept** when the project is saved, or closed and opened again, as long as it is still as the history left it. A drawing read into the project, or a rule kept from a conversion, is one more change. Forgotten by Discard changes, a newer version from a colleague, deleting the project, another profile or workspace.
- **A message's Undo** (`lib/undo-toast.ts`) takes back its own change only, and the message goes once that is no longer possible.
- Not undoable: making or deleting a render, files, Settings, AI readings, and what is only shown (views, tabs, selection). Nothing is undone while a render runs, during a drag, or while a colleague has the project.
- **macOS**: Edit › Undo and Redo are the app's own items (`menu.rs`, `lib/menu-undo.ts`): they press the same keys, and else undo the text of the field.

### Scene and Render
One workspace (`components/present/PresentWorkspace.tsx`) stays mounted for both steps: a side panel (320 px, 280–420) titled with the step's name, and the 3D room framed at the image's format. Scene makes the room: tabs Room (R), Units (M) and Objects (B), the units and the objects can be dragged, and a floating segmented control at the bottom left chooses where to look from (V). Beside it, in both steps, the Objects toggle (D). Looking around in Scene never moves the camera of the renders. Render makes the image: tabs Light (L) and Camera (C), the render block at the bottom of the panel, the gallery under the view; units stay put, fronts still open with a click. A render goes on when the step changes: Scene then shows its progress with Stop and Cancel, and the view stays still until it ends.

### Render: Saved views
At the end of the Camera tab (`components/present/SavedViews.tsx`, `lib/scene/views.ts`): a row per view (a click goes there; the one the camera stands at in Primary Soft), a menu with Rename, Update to this view and Remove, and Save this view, which asks for its name in the row at once (Esc keeps "View n"). With at least one view, "Render all views (n)" sits under Render as an outline button: one after the other with the current light and settings, the progress headed "Window side · 1 of 2"; Stop keeps what is made, the camera goes back to where it was. A render made this way carries the view's name in the gallery and in its file name.

### Scene: Room plan
The Room tab starts with the real room's plan: Read a sketch… (or the sketch dropped on the Scene step), Draw a plan (P; from the room on screen), then Edit plan, Standard room / Use the plan (the plan is kept) and Hide the walls in front. With a plan in use, the room's sizes show under the title, and Room size, Window and Door opening are hidden: they are on the plan. In a narrow room the ¾ views turn less, so the outside never shows past a side wall.
The plan window (`components/room-plan/RoomPlanDialog.tsx`, 92 % of the window): the plan in the middle (SVG, every piece a button named "Wall 1, 4200 mm"), the chosen piece's sizes on the right (300 px), Add, Undo and Redo in the header. Walls carry their length; units are boxes with a cross and their name; what Fabriq added is dashed, with a legend in the header only when there is some. Drag, or the arrows (10 mm, ⇧ 100 mm), T turn, ⌫ delete; Esc leaves the piece, then the window (asking when something changed). Problems (a wall crossing another, an opening past its wall) are quiet lines under the sizes, each selecting its piece, and hold back Use this room (⌘↵). Nothing changes in the scene before that.
Fit (`lib/scene/fit.ts`): the same quiet lines say when a unit differs from its cross by more than 10 mm, is too tall, goes through a wall or something built in, has a front the room keeps from opening fully, or is hit by a room door. They never hold back the room, and show again in the Room tab (a click goes to the unit). Nothing shows when everything fits, and never in the top bar.

Reading a sketch (`components/room-plan/SketchReader.tsx`): the same window size, the sketch on the left, a 320 px rail with Instruction, Read the sketch (⌘↵) and the model's name, Draw it by hand at the bottom. Nothing is sent before Read. Then the plan window opens with the sketch beside the plan and Correction over the sizes (↵ reads again, ⇧↵ a new line); leaving asks first. The AI (`packages/ai/src/room-intake.ts`, the model of Drawing intake) only says where things are on the image and which dimensions are written; `lib/scene/solve-plan.ts` computes the plan: written dimensions hold, near-right angles become right, the rest follows the sketch's scale. Contradicting dimensions and guesses are lines under **To check**, with a tick to dismiss them. The sketch is kept in the project and shows again beside the plan. While a drawing is dragged over the Scene step the veil reads "Drop the room's sketch"; on the other steps a drawing is a piece of furniture.

### Scene: Room tab
Room type (a 2 × 3 grid of chips), then **Walls** and **Floor** as texture fields (a 30 × 20 px thumbnail and the name, like a board's finish; ⇧G and G open them, the key in the tooltip). Walls reads "Painted" with the colour swatches under it, or the texture's name (swatches hidden); Floor names its built-in floor or its texture. A turned or scaled texture adds "90° · 150 %" in 12 px muted at the right; a texture missing from the library shows "Not in the library · Oak parquet" in muted (the fallback). The picker is the texture dialog: for the floor, a "Built-in floors" section first (oak parquet, tiles, concrete, carpet, with their scans) and no "none" tile; for the walls, a "Painted" tile in the wall colour; then the built-in veneers and the library, Import… and mtextur; beside the preview, **Placement** (info tip) with 0° | 90° and Scale in %. Textures show at their real size; a preset brings its own floor and paint back. Then Room size, Window and Door opening.

### Scene: Objects tab
`components/present/ObjectsPanel.tsx`, `lib/scene/objects.ts`. One switch, Objects (D), shows or hides everything that only dresses the scene: the room's objects and those on the shelves (Shelf styling in Units stays per unit, and is disabled while the objects are hidden). Then "In the room", "Placed automatically" in muted until one is changed: rows as in Units with an eye (H) and Remove (⌫), "A unit stands there" in muted on one that a unit hides; Add an object (a menu) and, once changed, Place automatically. The chosen object (a click in the list or in the scene, a green outline on the floor; Esc leaves it) has its place and turn (T, ⇧T) below. Objects stop at walls, units and what is built in; small things stand on the table under them and go along with it; a mirror stays flat on its wall. In a room from a plan they go along the free walls, clear of doors, windows, radiators, the fronts and the camera's view.

### Scene: Units tab
With several meubles, a list (36 px rows, the selected one in Primary Soft with Primary Ink text; Frame (Z) and an eye (H) as 32 px ghost icons on the right, their tooltips with the key; a hidden meuble's name in muted). Then **Position** with its info tip: Across and From back wall number fields in mm (placeholders "Auto · 0" and "At wall"), Turn in degrees with turn back (⇧T) and turn (T) outline icon buttons, Back to the wall (W, outline sm, only when moved), and one line in ink naming what blocked the last move ("A wall is in the way", "Unit 2 is in the way"). Then the meuble's Fronts and Shelf styling. In the scene, the carcass of a meuble drags it on the floor (cursor move, grabbing, not-allowed when blocked); fronts keep click and drag. A meuble never goes through a wall or another meuble: it snaps to edges and walls within 60 mm, slides along the free axis or stops.

### Editor workspace
The Design step: one Card surface edge to edge under the top bar, split into resizable panes (shadcn Resizable) with 1 px rules:
- **Side** (300 px, 260–420, folds with ⌘\\): the cabinet menu or the selection inspector.
- **Elevation** (flexible, at least 380 px) on the canvas grid: floating Interior | Fronts | Back tabs (Muted track, Card pill) top left and a Ruler toggle top right, the drawing, a 12 px muted hint at the bottom. With several cabinets it shows the whole unit by default (`FurnitureElevation`, without fronts on the Interior tab; the selected cabinet dashed, its selected piece lit; the cabinet under the pointer is tinted and lit as a whole in the 3D preview; the same for the line pointed at, or reached with the arrows, in the open cabinet select (`CabinetSelect`), which also lights it in 3D while one cabinet is shown alone; a click opens it alone for editing, with the piece clicked selected; Esc with the cabinet itself selected goes back to the whole unit), and a select next to the tabs (Whole unit first, then each cabinet; [ and ] step through them) shows one cabinet at a time in the editable elevation, with its Ruler toggle.
- **Front, side, top**: a From switch before the tabs (Front | Side | Top; a small select where the pane is under 660 px), U to go round, three palette commands; kept between sessions and shared with Build (`session.flatView`). Side and Top (`SectionView`) take the whole of the drawing: the Interior | Fronts | Back tabs, the Ruler and the "+" are the front view's, and I, F or B goes back to it. A click selects the cabinet or the piece and stays in the view. The side view cuts through the selected niche or column, else the cabinet's first column; the hint names the cabinet cut.
- **Pieces of the unit**: the plinth front, the fillers and the fascias belong to the whole unit, not to a cabinet (design `trims`; the plinth front is one board under the floor cabinets side by side on the same plinth, `@unit/plinth-<first cabinet>`). The whole-unit view draws each once, whole, in a layer above the cabinets: pointing at one tints it and lights it alone in 3D (never its cabinet), a click selects it without opening a cabinet. A cabinet shown alone draws its share of them, and a click there selects the piece too. The side panel then shows the piece (back arrow, info tip, delete): a fascia's height and its From / To cabinets along its top line; a filler's width, the cabinet it stands beside and its side; a plinth front's height and setback, written to every cabinet under it (it cannot be deleted: its tooltip says to give the cabinets feet or no base). A line under the header gives its length, or "Cut in 2 lengths of …, joined on site" when it is longer than a board. Esc goes back to the cabinet selection; ⇧A adds a fascia on the cabinet's top line over the whole band (or selects the one there). ⇧I or + Filler under Pieces of the unit puts a 50 mm filler (less in a narrower gap) on the cabinet's free side, the right one first, and opens its panel; with both free sides filled it opens the one there, and between two cabinets the button is dimmed and says why. The Options panel's Fillers fields add, size or remove the fillers beside that cabinet, between two cabinets too. The cut list names these pieces' cabinet as the whole unit.
- **Preview** (38 %, at least 300 px, folds with ⌥⌘\\): a 3D | Parts segmented control and the cabinet's W × H × D in 13 px muted, over the 3D view or the parts list.
- Under 980 px of workspace the preview pane folds away and a 2D | 3D segmented control in the main pane switches between the two.
- One selection is shared by the inspector, the elevation and the 3D view. Esc goes up a level, ↵ down, ← / → move along the level, Delete removes the selection; with a niche selected, letters add to it (Keyboard).
- A column may be lower or shallower than the cabinet (its own height and depth); the cabinet's height and depth are the tallest and deepest column's. The elevation, the 3D view and the Back tab draw each run of same-size columns with its own top, bottom and back, and a step upright from the base between runs.
- A unit's top may slope from side to side. The cabinet's Top panel has **Slope** as three picture cards (Level, Low left, Low right; the sloped ones disabled with a tooltip while columns have their own size or the top overhangs) with its info tip listing ⇧L ⇧R ⇧S, then **Low side** (mm, its range under it when out of bounds) beside a read-only **Angle** (one decimal, °). The cabinet menu's Top row says "Top board · Sloped". The elevation draws every piece the slope reaches as its outline (polygons, the same stroke and fill as rectangles; the selection's highlight follows the outline), the Back tab draws the back as a trapezoid, and column size grips and labels are hidden under a slope. The 3D view and renders draw those pieces as their true solids. The parts list puts a small "∠ 14°" chip after the role of an angled part; the cut list has an Angled cuts column.
- Rounded corners (Figma's corner radius). With the cabinet selected, the elevation (cabinet alone and whole unit) shows a dot inside each corner where the top or the bottom meets a side and can be round: drag it in along the diagonal to round the corner (the live label gives the radius; it snaps to the board's thickness and to the other corners' radii), out to the corner to square it again; ⌥ (Alt on Windows) rounds the corner across the cabinet too; the arrows step 5 mm (⇧ 50); Escape cancels; one drag is one undo step. The cabinet menu has a **Corners** row (⇧K) with the four radii (0 = square; a corner that cannot be round is read-only with its reason), "Same radius for all corners", and per rounded corner how it is made (Solid block, Kerf-bent, Bent plywood) with a line on what that adds ("2 solid blocks"). The Top panel, with an overhang, and the Worktop panel have **Rounded corners seen from above** (four radii and "same for all"). The workshop's way and the kerf settings are in Profile › Construction › Rounded corners. The cut list has a Shape column (kerf bends, rounded corners, curves). Doors and flaps that reach a rounded corner follow the curve (their corner is cut round: overlay to the outside less the gap, inset to the inside where the corner is round inside); the door panel's "Follow the curve" box and the door's right-click menu ("Unfollow curves" / "Follow curves") keep one square: an overlay door then stands in front of the curve, an inset one at a corner round inside runs into it, said under the box (a warning, not refused). A corner that cannot be round (a sloped top, a board taken out…) shows a faded dashed dot whose tooltip says why. Bottom corners round on a plinth too: the plinth front and the rear board stop where the bottom is flat, and feet (behind the plinth or under a cabinet on feet) stand at least 50 mm past the curve. The hinges of a door or flap keep to the straight part of its hinge edge, as on a door of that length. In the Scene and Render steps a cabinet on feet stands on them. The hover and selection outlines of the cabinet, and of its niches (their dotted line along the curve), follow the curves. The Corners panel has three views, **Front**, **Top** and **Side**, so that all twelve outer edges can be round: seen from above, where a side meets the front or the back; seen from the side, where the top or the bottom does. Each view has a small drawing to scale (from above the front is at the bottom, from the side on the left) with the same dots, dragged and stepped by the same keys; with "Same radius for all corners" a drag sets the four of the view. Doors and drawers start where a front curve ends; a door hinged there gets a post for its hinges. Two curves of different views cannot meet at the same corner: the second shows a dashed ring and its reason.

### Drop anywhere
A drawing (PNG, JPEG, WebP or PDF) dropped anywhere in the main window, over any step, the welcome canvas or the overlay, starts a conversion; File › Convert a drawing… (⇧⌘O, also in the project's File menu) chooses one. While a file is dragged over the window a veil covers it: 60 % Background scrim, a 12 px-radius dashed Highlight border in Primary Soft, a file icon and "Drop to convert to 3D" in Primary with the accepted types under it. A file that is not a drawing gets a toast naming it. Dropping while a conversion has versions asks "Start over with <file>?" first.
**The One Drop Area Rule.** No screen has a drop area of its own for drawings: the whole window is the drop area, and empty states say "Drop a drawing anywhere". (Texture and library imports keep their own drops: they are not drawings.)

### Conversion workspace
`components/conversion/ConversionWorkspace.tsx`: a full-window Dialog over the main window, with or without an open project.
- **Top bar** (56 px): the file name (Heading) and, when it was opened from a meuble, an outline "Update <unit>" badge; centred, the versions as v1 v2 … chips on the step tabs' muted track (the shown one a Card pill) between ‹ › ghost icons (⌥← / ⌥→); on the right Compare (outline toggle, C), Discard (ghost, Esc) and Validate… (primary, ⌘↵; `aria-disabled` with its reason while the shown version is invalid or a round runs).
- **Drawing pane** (flexible): the scan viewer with its zoom pill, the PDF page select, the pixel size at the bottom left.
- **Model pane** (flexible): the shown version in 3D, or in 2D from the front, the side or above (V goes round; 3D first), a floating 3D | Front | Side | Top segmented control with Point (P) after it, the cabinet select with several cabinets ("Whole unit" first and by default: the front view of every cabinet side by side, as in the project screen; picking a cabinet shows it alone), the camera group in 3D. Point mode turns the cursor into a crosshair, shows "Click the parts to point at" at the bottom centre, and ⌥-click points without it: each pointed section becomes a chip in the composer. Compare highlights the changed parts and floats the list of changes (element, before → after) at the bottom left.
- **Rail** (`clamp(320px, 30vw, 460px)`): line tabs Rework | Values (⌥1 / ⌥2; Values shows the count still to check). Rework: the thread of versions, each a card (number, origin, "· v2" when made from another, time; the feedback, pointed chips, the model's notes, kept-value conflicts in ink, "1 change", a dashed "1 to check", model · seconds); the shown one in Primary Soft with a Highlight ring; while a round runs, the sent feedback shows as the next version with a dashed border. Before the first version nothing is sent: the rail shows "Instructions for the reading (optional)" (a six-line textarea with the focus; ↵ is a new line) and Read the drawing (primary, ⌘↵; "Read this page" for a PDF of several pages, "Read again" after a failure, the text kept); the instructions then show on v1. Under the thread the composer: chips, a textarea ("What should change?"; ↵ sends, ⇧↵ a new line), Point and Send. While the model works the composer gives way to the progress (attempt, the problems being corrected, elapsed time, a bar) and Cancel. Values: the design editor on the shown version, the unsure values marked; editing makes one "Your edits" version. The footer holds the parts count and the checks badge.
- **Kept values**: values set by hand stay locked in later rounds; when the model changes one anyway the round's card says "Kept Depth at 600 (model: 450)".
- **Validate dialog**: the unit name, then the choices as bordered radio cards (the chosen one in Primary Soft): Update <unit> in <project> (from a meuble), Add to <open project>, Add to another project (a searchable list), New project (name and customer); ↵ confirms. The project then opens on Design with the unit selected, and a toast names it.

### Drawing rules
Rules the AI follows when it reads a drawing, kept in the workshop profile (`intakeRules`: id `r1`…, text, on/off, date, the conversion it came from), so they come with the profile's import and export. They go into the intake prompt after the learned habits, as `[r3] text`: they override the industry defaults and the habits, and what the drawing writes overrides them. At most 60 are on (`MAX_INTAKE_RULES`); with more, the rules of packs are left out first, then the workshop's oldest. A rule costs no extra request: the prompt is cached, and every answer lists the rules it followed (`rulesApplied`).
- **Suggestions**: every rework round asks the model for a `rule` (one sentence, in the interface language, that would apply to the workshop's other drawings, or null for a value of this drawing alone; `replaces` an existing rule's id when it refines it) and a `ruleConflict` (the rule that led to the corrected mistake). Under that round's card in the thread a Primary Soft card with a Highlight border says "Rule for next drawings" with the sentence and, when given, "Replaces r2: …" or "Went against r2: …"; Keep (primary, K), Edit (outline, E: the sentence becomes a textarea, ↵ keeps, Esc cancels) and Dismiss (ghost, X). The keys act on the newest pending card. A card with only a conflict offers Turn rule off. Keep puts the rule in the profile at once (edits waiting in the Profile screen get it too); the card then shrinks to one muted line "Rule kept: …". A version's card shows "2 rules followed", the rules in its tooltip. Suggestions are kept in the conversion record.
- **Validate**: pending suggestions are listed in the validate dialog under "Rules for next drawings", ticked; the ticked ones are kept on confirm. Validating also counts, on this computer, which rules the kept version followed (`timbr.ruleUsage.<profile>`: uses, last date, conversions seen), outside the profile so a use does not change it.
- **Settings › Drawing rules** (section after Construction): Add rule, Add a group, Rule packs… (a dropdown of packs), Use values, Import rules… (arrow down), Export rules (arrow up; the Profile header's import and export use the same icons) (ghost list actions; `<profile>.rules.json`, see Rules file below; import skips texts already there and renumbers the others, then says how many were added), then on a second line the Group select (All groups, or one; kept on this computer), "3 of 60 rules on", and a segmented All | Unused | Off filter. Each rule is a bordered row: a switch, the text in the rule text field (see Values; 300 characters at most; an empty one is a problem), under it the id in mono, "From <file> v3", "Added by hand", the date, "Followed 4× · last 3 Dec" or "Not followed yet", and an outline "Unused in 10 conversions" badge when it was offered 10 times and never followed; Remove at the end. Edits are saved and put in use like every other section.
- **Groups** (`intakeRuleGroups`, a rule's `group`; display only, the AI never sees them): every rule is in one. A rule without a group (written before groups, kept from a conversion, its group gone) is listed in "Your rules" (`withEveryRuleGrouped`, id `general`), first. Each group: a fold button (with All groups; kept on this computer), its name in a ghost field, "18 of 21 on", + (add a rule here), Remove the group (its rules go to Your rules, else to the first group left; an Undo toast says where; the only group stays while it has rules) and, at the right, a small switch for the whole group. With two groups or more every row has a "Move to" menu. Add a group focuses its name field. A new rule goes to the group shown, or to Your rules. The filters work across groups and unfold them.
- **Rule packs** are applied, not copied. What a pack holds ships with the app (`packages/ai/src/packs.ts`: rules, sheets, values per size system; texts in `i18n/rule-packs.*.ts`); the profile keeps only the workshop's choices, `intakePacks: [{ id, enabled, off, values, seen }]`, so an app update brings the new version of a pack to every workspace that applies it. A new workspace starts with both, every rule on, for SMS (`withDefaultPacks`).
  - **General** ("Général"; id `general`): the intake prompt's industry defaults and reading habits as 13 rules. They name built-in values only (`{desk_depth}`…), changed in Values, so the pack has no values of its own. It needs no size system (`packNeedsSystem`): its dialog has only the rules, its block no Size system…; the rule about round steps is there only without a size system, which has its own widths.
  - **Swiss kitchens** ("Cuisines Suisses"; id `swiss`): the industry rules of the Cuisine Suisse manual that help read a drawing, in our own words, for the profile's size system (21 SMS, 22 SMS+, 19 EURO).
  - **Dialog** (from the dropdown, or Size system… on an applied pack): the size system, the rules with their figures marked, their sheet and a checkbox each, the standard values that follow the system (before → after), and an option to turn off a rule that sizes in round steps.
  - **Block**, after the groups: a fold button, the name with a lock, "20 of 21 on", Size system…, Remove the pack (its figures are written into the workshop's own rules that use them; Undo toast) and a switch for the whole pack. A row has a switch, the text as plain text, "Cuisine Suisse manual, 2-03", how often it was followed, and Copy to my rules (an editable copy; the pack's rule goes off). No text field, no move, no remove. Rules an update added are on, with a "New" badge, "2 new" in the header and Mark as seen.
  - **Keys** take the pack's id and a dot, for rules (`[swiss.wall_gap]`) and values (`{swiss.wall_gap}`). A workshop's own key cannot hold a dot, so the two never clash.
  - **Order** in the prompt: drawing > the workshop's rules > habits > packs > defaults. A correction that refines a pack's rule adds a rule of the workshop's and turns the pack's off.
  - **Copies** made by earlier versions are converted when the profile is loaded or imported (`adoptPacks`): unchanged ones become the pack's, reworded ones stay the workshop's with the pack's off, changed values are kept on the pack's. The starter rules of earlier versions (`starter`) become General the same way, recognised by their texts then (`lib/starter-texts.ts`); one that was deleted is off.
  - **To update a pack**: edit the registry and the texts in four languages, raise `revision`, set `since` on new rules. A released key is never renamed or reused (a test holds the list).
- **Use values** (list action with an info tooltip; disabled when no number matches): writes the numbers in the rules as the values they stand for (`lib/intake-rules.ts` `valuesToTokens`). A number becomes `{key}` when a value has it (same unit; mm when none is written) and the rule's words name that value (its name or key), so "Les bureaux font 600" is `{desk_depth}` and "le module courant est 600" `{module}`; a number no value fits, or that several fit equally, stays (1200, "40 du bord"). An alert dialog lists each rule changed, with the new text marked, what was replaced ("600 → {desk_depth}") and a checkbox (all on); "Replace in N rules" applies the checked ones. For rules written before values existed.
- **Rules file** `{ schema: 4, rules, groups, tokens, packs }`: groups are matched by name on import; tokens are the workshop's own values the exported rules use; packs are those applied, with what is off and changed. Import merges tokens by key (an existing key keeps its value, and the toast says so). Schemas 1 to 3 are still read, and copied pack rules in them are converted.

### Values

- **Syntax:** `{key}` in a rule, key `^[a-z][a-z0-9_]*$`. Built-in keys are English so rules survive a language change; their names are translated. The AI only sees the resolved sentence ("560 mm"); an unknown key is left as written and is a problem, so the edits wait until it is fixed (`unknown_token`).
- **Built-in values are the AI's industry defaults** (one source, `packages/ai/src/tokens.ts`): depths by kind of furniture, heights, thicknesses, module, module step, desk top overhang. Their standard follows the industry or the profile's size grid. Changing one changes the prompt's defaults and every rule using it; with standard values the prompt is byte-identical (snapshot test).
- **Rule text field** (`TokenTextarea`): references are marked in Primary Soft (unknown ones dashed). Typing `{` opens the list under the field, filtered by what is typed after the brace, which stays in the field: ↑ ↓ choose, ↵ or Tab inserts `{key}` (replacing the brace and the typed name), Esc closes the list and keeps the text, a space or brace closes it. The braces button (tooltip "Insert a value ({)") opens the same list with its own search and inserts at the cursor. Under the field: "→ the sentence as the AI reads it", and "Unknown value: {x}". Also used when editing a rule suggestion in the conversion thread, whose sentence shows the marks.
- **Settings › Values** (section after Drawing rules): a search field and Add a value; groups Depths, Heights, Thicknesses, Modules, Your values. A built-in row: name, `{key}` in mono, "Used in N rules" (the rules in its tooltip), "Standard" or "Changed · standard 560 mm", a mm field, and Reset (ghost icon, only when changed). Built-ins can't be deleted. A row of your own: name (the key follows it while it is new), key (checked, committed on blur or ↵; renaming rewrites the rules), unit (mm, °, %, text), value (a long text, such as a list of widths, on a line of its own), used-in and Remove. A new rule or value focuses its text field.
- **Groups** (display only: they change nothing the AI reads): every group is the workshop's to rename, fill and remove, the starting ones (Depths, Heights, Thicknesses, Modules, Your values) included; Add a group appends one ("New group", its name field focused and selected). A group's header is its name in a ghost field (hover shows the border): a starting group not renamed shows its usual translated name as the placeholder and takes it again when cleared; a new group left blank is a problem. Then + (add a value in this group) and Remove the group (its values go back to their usual group, or to **Ungrouped** when that group is gone too, with an Undo toast; nothing is deleted). Ungrouped is a read-only section after the others, shown only when it has values. An empty group says how to fill it. Every row, built-in or own, has a "Move to" menu (folder icon, the groups as radio items). Stored as `intakeTokenGroups` (`{ id, label? }`: the starting groups keep their built-in ids, new ones are `g1`…; a profile without the field has the starting five) and a `group` on the value's entry (a built-in value moved without a new value keeps its standard: the entry holds only its group); a value whose group is gone is listed in its usual group, or Ungrouped. The `{` list uses the same groups. Rules files carry no groups. An applied pack has a read-only section of its own: name and key fixed, the value editable, "Standard" or the standard it was changed from, and Reset.
- **Deleting a value rules use** opens an alert dialog: a brick warning block ("Used in 3 rules. They can no longer refer to it." and that `{key}` will be replaced by its current value so they keep their meaning), the list of those rules with the reference marked, Cancel focused, and the destructive "Delete and replace in 3 rules". An unused value is deleted at once with an Undo toast.
- **Planned: project overrides.** A project will override values the same way the profile overrides built-ins (built-in → profile → project, nearest wins). Everything resolves through `tokenValues(profile, ...layers)` and intake takes its layers from the caller (`tokenLayers`), so a project page can pass its own layer and reuse the Values rows.

### Drawing step
`components/conversion/DrawingStep.tsx`. With a drawing, three columns: the scan viewer and the front view of the whole furniture (`FurnitureElevation`: every unit where the layout puts it, touching, wall units at their height, with fillers, fascias and worktops; the floor units' widths, the overall width and height) share the width equally, on the canvas grid, so the reading compares with the drawing at a glance; a Front | Side | Top switch over it shows a section or the furniture from above instead. The two are linked by cabinet: the reading gives each cabinet's box in the drawing (`boxes` of the conversion version, thousandths of the image; edits keep their base's), so pointing at a cabinet in the drawing outlines it there (2 px highlight stroke on a Primary Soft wash, the same width at every zoom) and in the front view (dashed highlight outline), and pointing at one in the front view does the same in the drawing; a reading made before boxes existed links nothing until it is reworked; the drawing shows the page that was read; a right column (`clamp(260px, 22vw, 340px)`, scrolling) holds **Conversion** with "v3 kept", the model and date, the versions as a timeline (a 11 px dot on a 1 px rule, the kept one filled Primary; number, origin, "1 change", the feedback and pointed chips), **To check** (dashed chips with the value names) and **Edited since · 2 changes** with each change (name, before → after), or "Not edited since". The step's actions head the record column, not the top bar (which is the same for every step): Rework with AI as a full-width primary button (R), then Replace drawing… (⇧R) and Open in Design (⌘2) as two small outline buttons side by side. Rework with AI reopens the workspace with the record's versions (the meuble's current design as a "Your edits" version when it changed) and the meuble as the target. A meuble converted before records were kept shows "Converted before records were kept". Without a drawing: centred on the grid, a file icon, "No drawing for <unit>", "Drop a drawing anywhere, or choose a file" and Choose a file… (outline, ⇧⌘O).

### Notices
The engine's checks are out of the interface for now (`CHECKS_UI` in `lib/features.ts`): no warnings notice, no checks button over the 3D, no Checks tab, no flags in the parts list or beside the design fields. "Incomplete" still shows. With the switch on:

Warnings float at the bottom right of the window (`components/project/Notices.tsx`), 16 px from the edges, stacked upwards with 8 px between them, over the work and never in the top bar: Floating controls (Card, `shadow-float`), 28 px bodies, each with an × (Hide, tooltip "Hide until it changes"). Warnings use the warn or block colours (soft fill, border, ink) with a triangle and "7 warnings" or "2 blocking"; clicking shows the flagged parts in Build, as the pill did. An invalid design shows "Incomplete" in the neutral dashed style. Values to check and recovered changes have no notice: the fields and the projects list mark them. A hidden notice comes back when what it says changes (its count, the meuble, the validity), or from the palette ("Show hidden notices"). None in focus mode; nothing is shown when there is nothing to say.

### Values to check in Design
The values the model was unsure of in the kept version stay marked in the design editor: a dashed field border in Faint and a small dashed "guess" tag with a ✓ that confirms it; a cabinet menu row (Dimensions) carries the tag when a value inside it is marked. Editing or confirming a value removes its mark and rewrites the meuble's conversion record, so the Drawing step and a later rework show the same.

### Company profile
- **Edited in place**: the profile in use has no draft to manage. Edits are saved 400 ms after the last change and put in use 1.5 s after it, or when the Profile screen closes, when they have no problem. Edits with problems are kept but not used (the app goes on with the profile as it was) until they are fixed; ones left when the app closed are put in use at the next start if they have no problem. Underneath, each profile put in use is still stored as a snapshot that never changes (`profile_versions`), because jobs, quotes and calibration runs point to the profile they were made with; none of this is shown. The versions in a workspace's folder are another thing (see Workspace).
- **Top bar**: Import (asks before replacing the whole profile; refused with the list of problems when the file is not a valid profile) and Export (`profile-<id>.json`) icon buttons. A pill shows only when edits have problems: "1 problem · edits waiting" with an ink border, its tooltip explaining that the edits are used once fixed.
- **Section list** (panel, 240 px, 40 px items): Workshop, Machines, Boards, Edge bands, Hardware, Construction, Drawing rules, Values, Machining (Pricing and Markets are hidden while pricing is out of the interface; Workshop while `PROFILE_ADMIN_UI` is off and Machining while `MACHINING_UI` is off) with icons; a count badge, or an ink-bordered problem count when the section has problems.
- **Section panel** (flexible, a size container): title with its intro in an info tooltip, then the editor. Large records (machines, boards, hardware) are a table of main columns (the selected row in Primary Soft, a problem count after the code) with the selected item's full form under it; small records (edge bands, hinge rows) are edited in their rows with the column head naming the field. Add, Duplicate and Remove are quiet ghost buttons; a blocked Remove stays focusable and gives its reason in a tooltip and beside the toolbar. Units sit inside the number fields (mm, min, %, kg/m³); ratios are edited in percent. A board's colour is a legend chip over the native colour picker, the hex text and a clear button.
- **Impact panel**: hidden while pricing is out of the interface (it compares prices between the profile in use and edits not yet in use).
- Problems stay neutral (ink), never amber or brick: they are input errors, not engine messages.

### Workspace
`components/workspace/`, `lib/workspace/`. A workspace holds everything: projects, company profile, textures, settings. It is a folder on this computer or on a share; the app works on a copy here and keeps both in step by itself, so there is no Save or Publish.

- **Start screen** (no workspace open): the canvas grid, the logo, and one panel in the middle (36 rem) with two large outline choices, Open a workspace… (focused) and New workspace…, then those opened on this computer before. Opening one for the first time shows a progress bar, then asks for the password of its keys (Skip is always there).
- **Folder needed** (a workspace without a folder: data from before workspaces, or its share was removed, from the next launch): the same screen, "Where to keep <name>?", with Choose a share and folder… (focused) and Another workspace…. Nothing else of the app shows until it has one.
- **Menu**, at the right of the panels' header on every tab: a ghost button with the workspace's name. Only what needs attention is said beside it ("Offline, 3 changes waiting", "Update Fabriq"); "Saved" and "Saving…" are in the menu. Then where it is ("\\nas\atelier\Fabriq"), Change its folder…, Rename…, Password for the keys…, History…, the other workspaces, Open…, New… and Close workspace. Going to another one loads the window again.
- **A project someone else has open**: a dashed badge in the project's top bar, "Open by Marc, read only" with Edit anyway (asks first). Everything can be looked at and exported; a change is refused by a toast that says why, rather than by greying out the editor. Their saves show in place: step, selection and view stay.
- **Two versions of one project**: both are kept, mine as "Kitchen (Marc's copy)", told by a toast.
- **History**: tabs Company profile and Settings; who and when, what changed on request, Restore… (asks first), which puts it in use for everyone.
- A dialog whose title has an info tooltip passes `focusDialog` to `onOpenAutoFocus`, or the tooltip opens with it.

### Other screens
Projects and Settings are overlay tabs with panels (Cards). The Projects list has Open… (outline, with a chevron for the recent files) beside New project, and each row starts with the project's thumbnail: a 48 px white sheet with the front elevation in ink and board colours (white in both themes, like paper), for one outside the workspace an "Outside" badge in the warning tones, its file name under the project name, and a neutral outline "File missing" badge when the file is gone; "Same name" when two projects share one; the project open behind the overlay carries a quiet secondary "Open" badge and `aria-current`, and ↵ with no row in focus opens the first other project. A project whose file is missing opens on a panel with its path, Locate… (primary), Add to the workspace and Remove from list (outline).

**Saving.** What is edited is kept on this computer at once as a draft (`project_saved.rs`, `lib/unsaved.ts`) and counts only once it is saved: Save (`components/project/SaveButton.tsx`, ⌘S) sits at the right end of the top bar, in the accent while there is something to save, a quiet "Saved" with a check otherwise, dimmed with the reason in its tooltip while the design is not valid. It covers the design, the scene, the renders, the drawings and the conversions; name, customer and notes are saved by their own dialog. Undoing everything leaves nothing to save. Changes left by a crash open as they were, without a notice: the projects list marks them "Unsaved", and File › Discard changes puts the saved version back. Discard asks first: it cannot be undone. Leaving with something to save asks "Save the changes to …?" (`LeaveDialog.tsx`, `lib/leave.ts`): Don't save at the left, Cancel, then Save, which has the focus. It is asked before closing the project or the window, quitting, opening or making another project, going to another workspace and installing an update; while the design is not valid, Save is off and the dialog says so.

**Outside the workspace** (`components/project/OutsideBar.tsx`, `OutsideDialogs.tsx`, `useOutside.tsx`): projects live in the workspace; one in a file elsewhere is the exception and always says so. A bar in the warning tones sits under the top bar, on every step: one sentence, the path, Add to the workspace (outline) and a chevron that folds it to an "Outside" badge in the top bar, until the window closes; only focus mode hides both. Save outside the workspace… explains in two sentences before the system's dialog; a place in the workspace's own folder is refused, with the reason and Choose a place… again. A file whose project the workspace has too asks first, with both dates and a "Newer" badge: Update the workspace project (primary; off, with the colleague's name, while someone has it open), Open the file separately or Add as a new project, Cancel, one under the other. An update opens as changes to save or to discard. Saving over a file changed elsewhere asks before replacing it.

**File menu** (project top bar, before the action icons): a ghost button with the file icon and "File", or the name of its file for a project outside the workspace. The menu holds Save (⌘S), Save outside the workspace… (⇧⌘S; for a project outside it, Save as… and Add to the workspace), Discard changes…, Open… (⌘O), Recent files and Show in Finder. The inspector's Source tab shows the meuble's drawing, in the scan viewer. Settings has a page list (224 px panel, like the Company profile's sections): General, Workspace, SMB shares, AI models, About. Explanations sit in an info-icon tooltip beside a card title, not in sentences under it.

**Workspace** (Settings › Workspace, `screens/settings/WorkspacePage.tsx`): one card with a row each for Name (Rename…), Folder (share › folder, "server · user", its state as icon and words, outline Change its folder…) and Keys (where they are, Password for the keys…). Changing the folder is the folder dialog, which counts what it copies; when the current one does not answer, an AlertDialog asks first. In the folder dialog, New folder… under a share's list opens a name field; Esc closes the field, then the dialog.

**SMB shares** (Settings › SMB shares, `screens/settings/SharesPage.tsx`): one card, Add a share… at its top right, then a row per share: its name, "server · user" (or Guest), what uses it ("Used by Décors atelier, the workspace"), its state as icon and words (checked when the page opens: Checking…, Connected, or the error with Try again), Edit login… and Remove…. Adding is the login, then the server's shares with checkboxes and a field for one it does not list. Editing asks for the password again, since it is never shown. Removing says what uses the share; those folders then read "Locate…". Every place that connects a folder offers these shares.

**AI models** (Settings › AI models): default tabs On this computer | Cloud services | Use in Fabriq. On this computer: free disk and memory on one line, then the catalogue by task (Read drawings, Extract text, Library search), a card per model with its name, an info tooltip (description, memory, licence), Used in this workspace (not downloaded here) / Recommended / Too large / Installed / Running badges, a kind badge, the download size, a licence link icon and an outline Download (Resume with the bytes already there). While downloading: a `Progress` bar, bytes, speed and time left, Cancel download. Installed: the tasks it serves as Primary Soft badges, Check again, Delete (AlertDialog); its checks in the Installed badge's tooltip. Cloud services: Add service (primary; Anthropic, OpenAI, Mistral, Google Gemini, Mammouth AI) and the provider cards; Advanced: own model servers (Ollama, LM Studio, llama.cpp, compatible). Use in Fabriq: one card per task with a short status badge (Ready, Not set, Not checked…; the reason in its tooltip).

### Updates
A quiet check a few seconds after launch; only a newer version shows anything. The notice is a toast that stays until answered, in the toasts' usual place: "Fabriq 0.2.0 is available", its buttons under the text (Later, then Install and restart in ink). The same toast then shows the download's percentage, or why the update was not installed, with Try again or Download page. While it installs, a small dialog without buttons says that the work is saved and that Fabriq restarts by itself: it keeps edits out between the last save and the restart. Settings › About has an Updates card: the state in one sentence, Check for updates (outline) or Install and restart (primary); the command palette has the same command. Nothing shows in the browser preview or in development.

### Textures: places and folders
`components/textures/TextureBrowsePanel.tsx`, used by the Textures tab and every texture picker, so a decor is found the same way everywhere.

- **Places** (left, 224 px): All, My textures, Built-in (pickers only), then **Folders**: each connected folder with its count, a chevron to its subfolders and a "…" menu (Read again, Name and default size…, Locate… when it can't be reached, Remove…). The current place is in Primary Soft. A folder's state takes the place of its count as one quiet icon (spinner, cloud off, pin), the words in the tooltip with where it is and when it was read. "Add a folder…" closes the list. A directory that only holds one texture's maps is that texture, not a place.
- **Search** covers the place shown, ignores accents and word order, and offers "Search everywhere" when nothing is found there. In All, the tiles are grouped by place under 12 px muted headings.
- **Tiles** draw 120 at a time as the end comes near; thumbnails of folders are made only on screen, three at a time. An archive shows an icon until its image is read.
- **Picking** from a folder copies the texture: the picker's aside (a sheet in the Textures tab) shows its image, where it is and its **Real size** before it is applied; Apply reads "Copying…". A picker reopens on the place last used.
- **Connect a folder** (`components/folders/FolderDialog.tsx`, shared with other folders): bordered rows: Folder on this computer… (the system's dialog), each SMB share of the settings (opens at once, without a login), and New SMB share… (login, then the server's shares; the one chosen is kept in the settings). Folders are in one list with Back and "Use <name>". Errors are one sentence under the fields, which keep what was typed; when a share refuses its login, "Edit login…" stands beside the sentence.

### mtextur tab
The overlay's mtextur tab shows mtextur.com in a native view of the main window, placed over a box in the tab: the site keeps its own look, its login and its downloads (each one opens the texture import). The app never reads or scripts the page. Under the box a 56 px footer names the site on the left and the close keys (Esc, ⌘W) on the right; toasts sit in that row, since nothing can be drawn over a native view. Before the terms are accepted the tab shows the terms panel (a link to mtextur.com, "I have read the terms", Turn on); with the browser turned off in Settings, a panel with Open Settings (⌘,); in the browser preview, a panel that opens the site in a browser tab. While a dialog (import, palette, shortcuts) is open the native view hides so the dialog shows. From the site, ⌘W (File › Close) closes the overlay, and Esc and the tab keys work through the View menu.

## Keyboard

Everything a pointer does often has a key, and every key is discoverable. The app runs on Windows as well as macOS: every key and every command works on both, so a key that exists only as a macOS menu accelerator (⌘W) also needs a Windows path (an in-page key, a menu item, the palette). One registry (`src/lib/shortcuts`) holds what is active now; the key map (`keymap.ts`) holds every key by scope, and a test keeps it free of clashes, macOS system keys (⌘H, ⌘Q, ⌘W, ⌘M…) and text-editing keys.
- **Scopes**: global, then the screen, then the step, then a tool under way (a drag, the render viewer); the most specific wins. While the overlay is open the project's screen and step keys rest: the overlay's keys and the current tab's page keys work, with the global ones. While a dialog is open only its own keys and a few global ones (⌘K, ⌘?, ⌘N, ⌘O, ⇧⌘I, the overlay's tab keys) work.
- **Fields**: letters and bare keys never fire while a text field has the focus; ⌘ shortcuts do, except undo and redo while what is typed is not applied yet (a field with nothing of its own says so with `data-applied`); in a search, a name or a rule they stay with the text. Buttons keep Enter and Space, tabs and sliders their arrows.
- **Discoverable three ways**: the tooltip of every button, tab or segment with a key shows the name then the key caps (`Kbd`, 12 px); ⌘? opens **Keyboard shortcuts**, a dialog listing only the keys active now, by scope then group, with a filter; ⌘K lists every active shortcut as a command with its keys on the right.
- **Map** (macOS; Ctrl elsewhere): ⌘K palette, ⌘? shortcuts, ⇧F10 right-click menu, ⌘N, ⌘O. Overlay tabs (each key toggles): ⇧⌘H Projects, ⇧⌘T Textures, ⌥⌘T mtextur, ⇧⌘U Profile, ⌘, Settings; in the overlay ⌃⇥ / ⌃⇧⇥ (or ⇧⌘] / ⇧⌘[) next and previous tab, Esc close; ⌘W (File › Close) closes the overlay, else the project (Close project in the file menu and the palette; the Projects tab then opens), else the window. On a project: ⌘1–⌘5 steps, ⇧⌘P a palette of the project's units (front view, name, size) to pick the one to edit, ⌘Z / ⇧⌘Z (also Ctrl+Y) undo and redo, ⌥⌘Z the history (these three in the Profile too), ⌘S / ⇧⌘S, ⌘E export, ⌘\\ / ⌥⌘\\ panels, ⇧⌘F focus mode. Projects list: ↑ ↓ ↵, N, /. Convert a drawing ⇧⌘O (anywhere, also in dialogs). Drawing: R rework with AI, ⇧R replace drawing. Conversion workspace: ⌘↵ read the drawing before the first version, validate after, C compare, P point (⌥-click points at once), V 3D, front, side or top view, ⌥← / ⌥→ versions (not while typing, where they move by word), ⌥1 / ⌥2 Rework and Values, ↵ send, Esc discard, K / E / X keep, edit or dismiss the newest suggested rule. Design: I F B tabs, U front, side or top, 2 3 0 P panes, Esc ↵ ← → selection (Esc closes an open panel of the cabinet menu first, and on a cabinet shown alone goes to the whole unit), ⇧M ⇧T ⇧B ⇧O ⇧F ⇧C ⇧P the cabinet menu's Dimensions, Top, Base, Options, Hardware, Colours and Handles, ⌫ delete, S G D W R V H K add to the selected niche, E equal widths, ⇧H / ⇧D the column's Height or Depth field, ⇧E column back to full size, ⇧↑ / ⇧↓ column top up or down 10 mm, ⌥ arrows the selected hole by 1 mm (⇧⌥ 10 mm), ⇧L / ⇧R top sloping down to the left or right (again: level), ⇧S its Low side field, ⇧A add a fascia, ⇧G turn the grain of the targeted piece, ⌥⇧G of every front shown, ⇧X the texture of the targeted piece, ⌘D duplicate, ⌘C ⌘V copy and paste a cabinet or the content of a niche, [ ] whole unit or one cabinet in 2D, T textures on the drawing, ⌘P a palette of the cabinets (Whole unit first) to pick the one to edit; in 3D O X Y . and ⌥1–⌥4. Meubles (any step): ⌥⌘1–⌥⌘9 select, ⌥⌘N add, ⇧⌥⌘N duplicate, ⌥⌘R rename, ⌥⌘⌫ delete (⌥⌘D is the Dock's, reserved). Scene: R M B tabs, D objects, P room plan, [ ] room, G floor, ⇧G walls, V view, O fronts; T / ⇧T turn, H show or hide, Z frame, W back to the wall (the selected meuble; in the Objects tab T, ⇧T, H and ⌫ act on the chosen object, Esc leaves it). Room plan window: ⌘↵ use this room, arrows move (⇧ farther), T turn, ⌫ delete, ⌘Z ⇧⌘Z. Render: ⌘↵ render, Esc stop, 1–4 quality, L C tabs, , . light, V view, F engine, D objects, O fronts; ← → in the render viewer. Build: 2 3 S views, U front, side or top, T textures on the drawing and the sheets, [ ] whole unit or one cabinet in 2D, A all units, ⌥1–⌥4 inspector tabs (Parts, Hardware, Checks, Source), O X Y . in 3D.
- **Copy**: action names are short verbs or nouns ("Shelf", "Next room", "Focus mode"); key caps use symbols (⌘ ⇧ ⌥ ↵ ⌫ Esc).

## Copy

**The Labels Not Sentences Rule.** The interface speaks in labels, not sentences. Titles stay titles; field labels, buttons, tabs and column heads are one to three words. Intro paragraphs, helper sentences under fields and descriptive subtitles are not shown on the screen: an explanation that helps goes into an info tip next to its title or label (or into the tooltip of the control itself); one that does not help is deleted.

- **Empty states**: one short line ("No project yet.") and the screen's primary action; details in an info tip.
- **Errors and engine messages** that need action stay visible, short and next to their cause.
- **Status and meta lines** (counts, versions, "Saved") stay visible in caption or label size.
- **Dialogs**: the description is for screen readers (`DialogDescription` with `sr-only`) and in an info tip beside the title; alert dialogs keep their one-sentence consequence visible.

## Elevation & Depth

- **Panel** (`.panel`): 1 px Border, 14 px corners, and in light a two-layer shadow at 4–5 % (`0 1px 2px`, `0 2px 8px -2px`). In dark, border only: shadows do not read on a dark ground.
- **Floating control** (`.floating`): 10 px corners and a slightly stronger shadow (`0 6px 16px -6px` at 12 %; dark 60 % black) so it lifts off the drawing.
- Menus, selects, popovers and dialogs are shadcn overlays on Popover with their own shadow; dialogs dim the window with a 50 % scrim.
- Selected states are a 1 px Highlight border plus a 1 px ring (2 px of blue), never a lift.

## Shapes

Radius base 10 px: `sm` 6 px, `md` 8 px (buttons, inputs, selects, toggles, menu items), `lg` 10 px (floating controls, segmented tracks), `xl` 14 px (panels, dialogs, the overlay). Decor chips keep 3 px. Badges are fully round.

The **decor chip** is the system's signature form: a 3:2 rectangle with a 1 px Chip Border, at row (15×10), legend (22×14) and header (45×30) sizes. The **logo** (`BrandMark.tsx`, 31 × 32 px) is the F drawn as a cupboard, without the name, in one flat colour: ink blue on light, plain white on dark. Its source is `assets/fabriq-app-icon.png`, redrawn for this size in `public/logo-*.png`: transparent paper, no hatching on the door and the drawer, thicker strokes. The **app icon** is the cupboard in white on an ink blue tile (`--ink`), the same in both themes. Its source is `assets/fabriq-app-icon.png`; `src-tauri/icons/source-1024.png` is that drawing with its colours swapped, on its tile, on the macOS icon grid (824 px in 1024), and the Windows icons fill their square.

## Components

All interactive components are shadcn/ui on Radix, so they are keyboard-operable and labelled. Focus shows a 3 px Ring at 50 % (2 px on tabs); elements outside shadcn (table rows, SVG pieces) keep a 2 px Ring outline.

### Buttons
- **Primary** (ink, white text, 40 px): one per screen. New project (projects list), Read drawing (intake), Apply to project (review), Add service (Settings › AI models › Cloud services). Disabled primary keeps its look with `aria-disabled` and gives the reason in a tooltip.
- **Outline** (card fill, border): secondary actions next to a primary (New project on the review, Choose another file).
- **Ghost**: tertiary actions (Discard, Cancel in menus); the "quiet" 28 px ghost buttons in the design editor (Add cabinet, Duplicate, Remove).
- **Icon button** (40 px ghost, muted icon; 32 px `icon-sm` in pane strips and headers): top bar actions (Read drawing, Edit, Search), with the name in a tooltip and as `aria-label`. Toggles set `aria-pressed`.
- **Destructive**: only the confirm button of an alert dialog.

### Inputs
- **Input / Textarea** (40 px, 8 px corners, Input border, 12 px inner padding): number fields right-align tabular figures with the unit inside the right edge; automatic values are placeholders ("auto · 581.0").
- **Label**: 13 px medium muted, above the control with 6 px between, truncated with a title so marked and unmarked fields align.
- **Error**: neutral. The border turns Foreground and the message sits under the field in 13 px medium ink; `aria-invalid` is set. Never amber or brick.
- **Select** (shadcn Select): cabinet, boards (with the decor chip before each option), door type, language, provider type (grouped), task provider and model, PDF page. Radix reserves the empty value, so "workshop default" and "none" use a sentinel. No native selects.
- **Checkbox** (shadcn, 18 px, ink when checked): yes/no settings of the company profile (grain, whole sheets), with the label beside it and its explanation in an info tooltip.
- **Segmented** (ToggleGroup, single, cannot be emptied): a Muted track, the chosen option on a Card pill with a light shadow. 2D | 3D | Sheets, 3D | Parts, a section's kind, Light | Dark | System. Neutral by design: ink is for data.
- **Option cards** (`editor/OptionCards.tsx`): a choice among a few kinds as picture cards instead of a select (door kind, runners, base, rail, width policy). A single ToggleGroup that cannot be emptied, in 2–4 columns with 6 px gaps; each card has 10 px corners, a 48 × 32 line drawing over a 13 px label of at most two lines. Hover: Input border and Accent fill. Selected: Highlight border, 1 px ring and Primary Soft. Unavailable: 50 % opacity, still focusable, the reason in a tooltip.
- **Line drawings** (`editor/pictures.tsx`): 64 × 44 unit SVGs in the elevation's own technique: Drawing strokes 1.2–1.4 on Card or Muted fills, door swings dashed in Dimension, handles round-capped. No lucide icon stands in for a cabinet part.
- **Mm field** (`editor/fields.tsx`): right-aligned figures with "mm" in Faint inside the right edge; applied on Enter or blur, arrows step 1 mm (Shift 10); with a workshop size grid (Profile › Construction › Dimension standard) the cabinet width, height and depth fields list the grid sizes and ⌥↑ / ⌥↓ (Alt on Windows) jump to the next or previous one; out of range shows the range under it in ink. Read-only values sit on `bg-muted/60` without a border.

### Tabs
- **Line tabs** (inspector, review panel): 44 px, 13 px labels, a 2 px Foreground underline on the active tab, count badges after the label (warn badge when the checks hold warnings).
- **Default tabs** (Settings › AI models): a Muted track with the active tab on a Card pill.

### Badges and pills
- **Count** (Muted, 12 px, round, 20 px high): tab counts, profile section counts.
- **Status pill** in the top bar: amber or brick by worst level with the count (a warning icon and the count alone below a 90 rem top bar, so the project name keeps its room); it is a toggle that filters the parts list to flagged parts and opens the Parts tab. "Design incomplete" is neutral. The review's to-check pill is dashed while guesses remain.
- **Message flag**: a short tag after a part name ("may sag"), warn or block.

### Panels and cards
- **Panel**: the floating container (`.panel`). Inspector sections are divided by Border Soft lines with 24 px horizontal padding.
- **Card** (shadcn): settings, AI model providers and task routes: header (16 px title, short description) over a content area, 24 px padding.

### Overlays
- **Dialog**: New project and Edit project (name, customer, notes).
- **AlertDialog**: delete project, remove provider.
- **DropdownMenu**: the row actions of the projects list (Edit, Duplicate, Delete).
- **Tooltip**: icon buttons, overlay tabs, disabled reasons, truncated labels, explanations. 400 ms delay; Foreground fill with Background text (so it inverts in dark), 13 px, at most 288 px wide. Never the browser's `title` (a unit test refuses it): `Tooltip` for controls with a key or rich content, else `data-tip="…"` on the element, or `data-tip-cut="…"` for a text that only needs it while it is cut off (`components/TipLayer.tsx`, one layer for the window, in the same look). Drawings and the 3D view have none over their background: nothing pops up over the work.
- **Info tip** (`components/InfoTip.tsx`): a 16 px lucide `Info` icon in a focusable round button after a title or label, its explanation in a tooltip. It opens on hover and on keyboard focus; its accessible name is the title it explains.
- **Toast** (Sonner): on the project bottom left over the canvas, above the 3D toolbar, so it never covers the inspector at 960 px; over the overlay and the welcome canvas bottom centre; on the mtextur tab 16 px from the bottom, in the footer row. "… downloaded" after an export. Errors stay inline where they happened.
- **Overlay**: the tabbed panel over the project (see Layout).
- **Command palette** (cmdk, Ctrl/⌘ K): projects (first on the Projects tab and the welcome canvas), Go to (the overlay's tabs), Company profile and Settings (each section or page, "Company profile › Values", with its icon; found without accents too; `lib/sections.ts`), Actions (new project), Theme.

### Right-click menus
One menu for the whole app (`components/context-menu`), drawn like the dropdown menus, at the pointer. The system's own menu never shows; where there is nothing to offer, a right click does nothing.
- **Opens on release**, when the pointer moved less than 4 px: dragging with the right button still pans a 3D view. ⌃ click works on macOS. ⇧F10 (and the Menu key on Windows) opens it for the focused element, else for the step's selection.
- **First line**: what it is about, in muted 12 px. It is selected first, so it is lit in every view.
- **Lines**: icon, verb, key when there is one. What makes no sense for the element is left out; what is impossible now is greyed with the reason under it. Every change is one undo step, and nothing asks more than its button does.
- **Text fields**: Cut, Copy, Paste, Select all; Paste alone in a password field. Text selected elsewhere: Copy.
- **Design** (`lib/context-menu/design.ts`): a piece, a niche, a cabinet or the empty space, the same in 2D and 3D. The menu of a piece or a niche ends with "Cabinet …", the whole menu of its cabinet. In 3D the back of a cabinet stands for the niche in front of it, its board being one line of the menu; from the other boards the niche is one line too. Things are added at the height pointed at. A cabinet is added on the left, on the right (the next ones move along) or above.
- **Copy and paste** (⌘C ⌘V, Ctrl on Windows): the selected cabinet, without the unit's own pieces, or the content of the selected niche; between units and projects until Fabriq is closed. Copying text comes first.
- **Scene and Render** (`lib/context-menu/scene.ts`): a unit, an object, or the empty room (add an object, show again what is hidden, the plan, save the view on screen). While a render runs, only Stop. The rows of the panel, the saved views and the renders have the menus of their buttons.
- **Room plan** (`lib/context-menu/plan.ts`): what is added goes where one clicked: along that wall, around that point of it, or on the floor.
- **Lists**: a project, a unit in the header's menu (which closes first), a line of the parts list (show in 3D, turn, texture, copy as tab-separated text), a texture, a texture folder. Same actions as their ⋯ menus and buttons, from the same list in the code.
- An element gets its menu with `useMenuArea`; the nearest one around the pointer answers. Menus and buttons call the same functions.

### Board legend
One compact row per board in use, and per texture when the design cuts one board in several (the chip shows the texture, its name follows the thickness): the legend chip, the board code and thickness, the name (wide inspector), the net area, a 4 px ink fill bar and the sheet count. Rows are toggle buttons: pressed, they filter the parts table and take the Highlight border, ring and Primary Soft wash.

### Sheets
The board heading ends with its figures: sheets, cuts, recuts when there are some, usage and offcuts. Sheets that only the recut limit costs are named in Foreground after the count ("+1 sheet because of the recut limit"). Floating top right: the board select, Cut order, then **Sawing** (`CuttingMenu`), a menu with two radio groups, Maximum recuts (none, 1, 2, 3, no limit) and Priority (Less waste, Simpler sawing). "Workshop default · value" comes first in each; the menu stays open while one tries them. The button names what the project changed ("No recut · Simpler sawing"), else "Sawing"; icon only below a 560 px canvas, where its accessible name still says it. The choices are the project's (`cutting` in the design), so they undo like any edit. The workshop's defaults are on the panel saw (Profile › Machines, group Cutting plan): one recut and Less waste when it says nothing.

### Parts table
Guide words above ("P01 Side — P13 Drawer front", line and part counts), a sticky head in 13 px muted medium, 15 px rows (about 38 px, 32 px on short windows) on Border Soft rules. Each row: number and role (the role may wrap), row chip with thickness (and board code when wide), length, width, quantity, a to-scale bar and the edges (when wide). Flagged rows take the warn or block row wash with a flag; the hovered or focused row takes Primary Soft and lights its pieces in the drawing and the 3D view, and the reverse. Rows are focusable. Before the width, a 24 px ⇄ button turns the grain of the line (length and width swap); pressed (Primary Soft, Primary Ink) it marks a turned line. Glass and a sloped top have none. In Design and for one unit in Build, the row chip is a button ("Texture of these pieces") that opens the texture picker for all the pieces of the line.

### Design editor (conversion Values, past jobs)
The form editor that stays outside the editor workspace: a toolbar (Undo and Redo icon buttons, save status), then Cabinet (fields, board selects with chips), Columns (one toggle per column, flex-grown by its width; selected = Highlight border, ring and Primary Soft) and the selected column's Sections (cards with the kind segmented control, fields and move/remove icon buttons). Engine messages about an element are listed under it. In the drawing, the selected opening has a 2 px dashed Highlight outline.

### Side panel
- **Cabinet menu** (the cabinet selected): the cabinet select or name as a 16 px semibold title, then menu rows in two labelled groups (Edit: Dimensions, Top, Base, Options, Hardware; Finish), each with its key in a tooltip on the right (⇧M ⇧T ⇧B ⇧O ⇧F ⇧C ⇧P; Esc closes the panel): 44 px rows with a muted 16 px icon, the label, a right-aligned 13 px muted meta (sizes, counts) and a Faint chevron; Add cabinet (outline, full width) under them, opening a dialog of template cards (line drawings, three columns). The Hardware panel holds this cabinet's fittings by type: the model for this cabinet only (the furniture's, with the Default badge, until one is picked), the total with the rule in an info tip, and for hinges, feet and wall hangers a count per piece with its rule and reset.
- **Selection inspector**: a sticky 56 px header on Card with a Border Soft rule: back arrow (Esc), the title (16 px semibold, truncated), an info tip, a delete icon button (`aria-disabled` with the reason in its tooltip when the piece cannot go). Fields below in 20 px gaps and 20 px side padding, two-column grids for paired sizes.
- **Column inspector**: Clear width, then Height and Depth side by side (the engine's range; an InfoTip with the keys), Add column, Equal widths and, when the column has its own size, Full size (ghost, ⇧E in its tooltip). The cabinet's Dimensions lower its columns' sizes when it shrinks below them.
- **Generic panels** (`components/GenericPanelsDialog.tsx`, from the profile's Boards and the panel picker): a checklist grouped by kind, all ticked; panels already in the profile are disabled and marked as present. In the panel picker they are the first group, "Generic". A slot shows **Panel** and **Texture** as two choices, one under the other.
- **Colour and handle slots**: a 48 px card row (chip or line drawing, name, 12 px muted meta, a pencil) with a "Default" badge when the value is inherited; recent choices as 28 px circles (board colour with Chip Border, or a small drawing) and a round + that opens the picker. Pickers are wide dialogs: swatches grouped by board kind (or handle modes as side tabs, finishes as 32 px circles), a preview aside on `bg-muted/60` with the apply-scope radio, the chosen item in the selected treatment.

### Elevation editor
The elevation as the editing surface, in the 2D technique below. Hover over a niche washes it in Primary Soft; a click opens the add popover, a click on a piece selects it.
- **Selection**: a niche takes a 2 px dashed (6 4) Highlight outline over a 10 % Highlight wash; an upright or board takes a Highlight stroke on Primary Soft with a 2 px Highlight outline; a shelf or rail turns solid Highlight at 3 px; a front takes a 3 px Highlight edge and a 14 % Highlight wash over its decor.
- **Grips**: small Card pills with a Highlight edge and two ridges on the draggable edges of the selection; snapping on the way. **Inline controls**: 24 px round outline icon buttons (`icon-xs`, Card, float shadow) beside the selection, each with a tooltip.
- **Corner handles** (Figma's corner radius): with the cabinet selected, a 9 px Card dot with a Highlight edge inside each outer corner that can be round, on the diagonal, as far in as the radius and never closer than 12 px to the corner; diagonal resize cursor, a 20 px target. Dragged, the radius follows the pointer along the diagonal (snapping to the board's thickness and the other corners' radii, near the corner it squares again) with a live "R 60" label beside the dot; ⌥ sets the corner across the cabinet too. Focused, the arrows step 5 mm (⇧ 50). A corner that cannot be round gets a 7 px dashed Dimension ring instead, only the ring itself takes the pointer (so the boards around stay clickable), its reason in a tooltip.
- **Column top**: the selected column has a grip on its top edge (snaps to the other columns' heights and the cabinet's; ⌥ free) and up and down chevrons stacked right of it (⇧ for 10 mm). A column of its own size, or the selected one, shows its height and a "Depth N" chip on one row at its left, above a lower top, under a full-height one; both are typed by double-click.
- **Holes** (Interior and Back): the hole itself is the grip (move cursor, at least a 22 px target), dragged in both directions and into any niche of the cabinet that has a back and room for it, always whole inside the niche. The niche's middle, the profile's distance to the edges and the other holes' centre lines attract it (⌥ free); the live label gives its centre to the four sides. Selected: a chevron on each side (⇧ for 10 mm) and delete at the corner.
- **Dimension chips**: 12 px muted figures on `bg-card/85` with 2 px corners; editable ones take Accent on hover and open a typed 32 px field on double-click or Enter (Enter applies, Escape cancels). While dragging, a live label in Foreground with Background text follows the pointer.
- **Tab layers**: Interior draws the doors only as dotted Dimension outlines (drawers stay); Fronts draws every front and dims the interior to 45 % and takes it out of reach; Back dims the interior and fills backs with a dotted Dimension pattern (8 px) and draws holes.
- **Add popover** (at the click, 320 px, right of the point): the title with "at N mm" (Interior), then groups with a 13 px muted heading over three-column option cards; unavailable kinds give their reason in a tooltip.

### Checks over the 3D
Out of the interface for now (`CHECKS_UI`). A floating outline button top left with a warning icon and a count badge, both amber or brick by the worst level (muted when nothing needs attention). It opens a floating list panel (up to 26 rem wide), worst first, a level badge over each message; a row selects what it is about.

### Elevation (2D)
The front elevation in the line technique of a joinery drawing on the canvas: carcass in Drawing at 1.2 px, shelves and door swings dashed in Dimension (a swing is a triangle with its point on the handle's side and its base on the hinges, also for flaps, in the quote and on the option cards), handles 2.4 px with round caps, fronts filled with the front board's colour. Dimension lines with ticks and 12 px figures outside the carcass. Highlighted pieces take a Highlight stroke and Primary Soft fill.

### Side and top (2D)
`SectionView`, drawn from the placed parts (`lib/section-geometry.ts`), in the same technique as the elevation.
- **Side**: a section seen from the right, front on the left, wall on the right. What the cut goes through is filled with its board's colour and edged in Drawing at 1.2 px; what is behind it is in Dimension at 0.8 px. The cut never runs along an upright or between two doors. Every cabinet it crosses shows, so a wall unit over its base unit. Dimensions: the overall height, the depth of the carcass, the overall depth, the worktop's overhang and the plinth's set-back.
- **Top**: the wall is the thick line at the top, the fronts are at the bottom, left to right as in the front view. Wall units, and cabinets under a worktop, are dashed (6 4). Each cabinet has its name on a Card label, which selects it, with its depth below when the depths differ.
- **Depth by dragging**: the selected cabinet has the elevation's grips on its front and back edges; the opposite edge stays where it is. A back-flush cabinet has no back grip unless it is the deepest, which sets the back line. A round 22 px handle, the 3D view's, slides the cabinet, a fascia, a filler or a plinth front; ⌘ (Ctrl) with a drag moves any cabinet. Snapping, ⌥, Esc and the arrows as in the elevation. A turned cabinet has no grips.

### Textures on drawings
One toggle, **Textures** (T; `TexturesToggle`), over the 2D drawing in Design, the 2D drawing in Build and the cutting plan: one setting, off at first, kept between sessions (`session.flatTextures`). Pressed, it takes Primary Soft with Primary text. It changes nothing in the design.
- **Fills** (`lib/textures/flat.ts`, `GrainFill.tsx`): every piece seen takes its texture at real size and in its real direction, with the mapping of the 3D views. A board with a grain but no image (or one this system cannot read) has its colour with thin lines along the grain; one without a grain has its colour. Glass stays see-through, loose shelves stay dashed. In the Back tab the cabinet's back goes behind its boards.
- **Arrow**: a 20 px two-way arrow along the grain, dark with a pale outline in both themes, in the lower left corner of each piece with room for it (36 × 14 px); none without a grain or where the grain runs away from the viewer. On a small piece of the sheets the name moves up or to the right to leave the arrow clear; without room for both there is no arrow.
- **Cutting plan**: the texture runs over the whole sheet and the pieces are cut out of it. Names and sizes sit on a white 88 % plate; with the cuts drawn, the arrow moves beside their numbers.
- **PDFs**: the cutting plan and the client sheet follow the toggle, each image once in the file (`lib/textures/pdf-fill.ts`).
- **Parts table**: after the chip, a muted 14 px arrow says how the grain runs in the furniture: upright, across, or front to back (diagonal), in words in its tooltip.

### 3D view
Each part is a box in its board's decor colour on a lit `MeshStandardMaterial` (roughness 0.72), under soft light that is the same in both themes: ambient, hemisphere, a room environment for gentle reflections, one key light casting a single PCF shadow onto a floor that only catches shadow (12 %), and a weak fill. Glass is clear (28 %) and shows the interior. Handles are modelled (bar on posts, knob, edge pull) in their finish colour (`FINISH_COLORS`: steel, black, brass, white; data, like boards). Edge lines are dark graphite at 40 % (dark theme 50 % of a deeper graphite) because they draw on the boards; a lit part's edges take the Highlight token. The canvas is transparent over the grid.

The tint of a selected (50 %) or pointed (60 %) part mixes the decor with a fixed #3d82f0, not the theme token: the faces are data, and a little dark blue over wood turns it grey. Fronts turn translucent when a lit part sits behind them. Floating controls: the camera group top right, the toolbar bottom left (see Project screen); Dimensions draws overall W, H, D with Card chips. Drag turns, the wheel and the zoom buttons dolly, right-drag pans; in the editor a click selects.

**Adding a cabinet** (`AddCabinetButtons.tsx`, `lib/editor/add-cabinet.ts`): with a cabinet selected, round 24 px "+" buttons (outline, card fill, float shadow) sit outside it in the middle of each side: left, right, above, below, past the dimensions where these are in the way. Each opens a menu of the kinds that go there, the same list as the right-click menu's "Add a cabinet": the templates beside a floor cabinet; with doors, lift-up door or open above and beside a wall unit; with doors, with drawers or open below. Below a floor cabinet the new one (400 mm box on the cabinet's base) takes its place in the row and the cabinet stands on it with what stands or hangs over it; below a raised one it fills the space down to what is under it. Alone, a side where nothing can go is greyed out with the reason in its tooltip; in the whole unit, where what is there shows, it is left out. The new cabinet is selected; one undo step. Palette: "Add a cabinet to the left…" opens the same menu.

**Piece bar** (`PieceBar.tsx`, `lib/editor/grain.ts`, `lib/editor/piece-texture.ts`): the piece clicked, or the front or board the selection names, carries a two-way arrow in the Highlight token along its length, drawn over what is in front. A floating bar above the toolbar gives its name (semibold), ⟷ length × width (muted), **Turn grain** (a toggle, ⇧G), on a front **All fronts** (⌥⇧G), then **Texture…** (⇧X; not on glass), which opens the texture picker for that piece alone. Under them, when it applies: "Texture of its own" (muted) with **Back to the group's texture**; "Too large for the sheet with this grain (2800 × 2070)" in block ink, or that the direction is fixed. With the fronts open, a click still opens or shuts the front and targets it.

**Clothes rails that open**: a wardrobe lift swings down and a pull-out rail slides out, with the fronts' own easing and as drawers do (after the doors, before them on the way back). The bar stays level and the pull rod hangs; the gas cases and the runner stay in the cabinet.

### Scan viewer
The image fitted with a 12 px margin; wheel zooms around the pointer, drag pans, double-click fits; the floating zoom pill top right.

## Motion

Short and functional. Colour changes on hover and selection (150 ms). Overlays use tw-animate-css fades and a 95 % zoom (about 150–200 ms). The overlay fades in over 150 ms with a 4 px rise and fades out (none with reduced motion). In 3D, every front moves by its opening (0–1), never by its matrix: a critically damped spring (ease-out, no bounce, never past the target) settles a door or flap in about 0.45 s and a drawer or pull-out in about 0.36 s. Opening, the doors turn first and the drawers behind them start when the doors are 60 % there; closing runs the other way round. Fronts start 50 ms apart in list order (0.3 s at most), a front that would cross another mid-motion waits, and a new target continues from the pose and speed of the moment. Fronts show their pose from the first frame (no motion on load). A click on a front opens or closes it; a drag past 4 px sets its opening directly (no spring, the front stays where it is dropped, the camera does not orbit, grab and grabbing cursors). Renders settle every front first and use the final poses; the exploded view eases out over 250 ms; camera moves (fit, presets, zoom, resize, wheel, orbit) glide with a 0.3 s smooth time, the first one after a pause as smoothly as the next (its first frame counts as one frame, then the camera follows real time up to 0.1 s a frame: `lib/camera-steps.ts`). Editor tabs drive the fronts: Interior opens them, Fronts and Back close them. Nothing moves by itself; `prefers-reduced-motion`, followed live, turns every 3D movement into a jump.

### Splash screen
Over the whole window at each launch while the app starts under it (`lib/splash.ts`, plain DOM, before React): an F of the logo drawn as a cupboard, 200 px wide, blue on the light theme and white on the dark one, on Background. Twelve different ones out of 80, drawn at random each time, 0.25 s each with no transition; after 3 s the screen fades out in 0.3 s. The images (`public/splash`, about 15 KB each, only the twelve shown are loaded) are made from `assets/logo-sprites` by `scripts/splash-images.mjs`, which lays every F on the same spot.

## Do's and Don'ts

### Do
- **Do** put the work on the canvas and the tools in panels beside it; let controls float over the canvas.
- **Do** take every material colour from the board data and show it through the decor chip.
- **Do** use tokens only (`bg-card`, `text-muted-foreground`, `stroke-drawing`), so both themes work without branches.
- **Do** keep saturated blue for selection, the part-to-drawing link, the single primary action and the total.
- **Do** offer a few kinds as option cards with line drawings, and keep editing direct on the elevation (click to add, drag grips, double-click a figure to type).
- **Do** reveal secondary columns by the width of their panel (container queries), not by the window.
- **Do** give every icon button a name (tooltip and `aria-label`) and every confirmation an AlertDialog.
- **Do** light what the user points at in every view on screen: a line of a menu or list, a message, a shape in 2D or 3D each light the same element in the 2D plan, the 3D model and the lists, with the pointer and with the keys.
- **Do** keep every new string in English, French, German and Italian.
- **Do** use the type scale roles (`text-2xs` … `text-2xl`) and the spacing rules; 12 px is the smallest text.
- **Do** write labels, not sentences, and put explanations in info tips.

### Don't
- **Don't** make board colours tokens or change them with the theme.
- **Don't** use amber or brick for anything but engine messages; input errors stay ink.
- **Don't** use shadcn's `accent` as the brand colour: it is a neutral hover fill. The ink is `primary`.
- **Don't** write an accent blue other than through `--ink`.
- **Don't** put two primary buttons on a screen, or a primary inside a menu.
- **Don't** add shadows in dark; separate by border and tone.
- **Don't** add a second typeface or uppercase tracked labels.
- **Don't** show a price, market, channel or quote on any screen while pricing is out of the interface (`PRICING_UI` in `lib/features.ts`).
- **Don't** show machining (the profile's Machining section, a machine's export format, the CNC programs in Export, the parts list's machining preview) while `MACHINING_UI` is off.
- **Don't** write "Ferrures" in French: the word is "Quincaillerie" everywhere, as the workshop says it.
- **Don't** write pixel font sizes, or text below 12 px.
- **Don't** nest bordered boxes: use space and a Muted surface.
- **Don't** put paragraphs of explanation on a screen.
