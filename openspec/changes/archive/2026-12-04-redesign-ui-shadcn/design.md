# Design

## References and how they map to timbr

Three Dribbble shots, in order of weight.

**1. FlexSpace (main reference).** Light and airy: white panels with ~14 px corners and a hairline border or a barely visible shadow, floating on a light grey ground with 12–16 px gutters. Three regions: a left sidebar panel (logo with a collapse chevron, icon + label navigation, nested sub-items on a vertical tree line, "+ Add", settings and help at the bottom), a centre column (a top bar panel with a breadcrumb, icon buttons and a secondary button; under it a canvas — a floor plan in line technique on a faint grid — with controls floating over it: a dropdown top left, zoom top right) and a right inspector panel (big title, meta line, description, sections with headings, chips, a list, and a full-width primary button at the bottom).

| FlexSpace | timbr |
|---|---|
| Sidebar panel: logo + « | Brand mark (three decor chips) + "timbr" + collapse chevron |
| Book Room › Meeting Rooms, Conference Rooms…, + Add room | Projects › the stored projects (tree line, quote count badges), + New project |
| Teams, Schedule | Company profile, AI models |
| Settings, Help at the bottom | Settings, then the profile in use and "sample data, uncalibrated" |
| Top bar: breadcrumb, bell, gear, Share | Breadcrumb (Projects › project), status pill (warnings), icon buttons (Read drawing, Edit design, search ⌘K) |
| Floor plan on a grid, Floor 1 dropdown top left, − 100 % + top right | Elevation (2D) or 3D view on a grid, 2D \| 3D and cabinet select top left, 3D zoom top right, 3D toolbar at the bottom |
| Inspector: title, meta, description, People / Topics / Resource | Project name, customer, dimensions; tabs Parts / Design / Checks / Quotes |
| Join This Room (full-width primary) | Cost summary, then Create quote (full width, the one primary button) |

**2. Sococo (two shots).** Canvas-centric: a floating pill over the canvas ("‹ Exit room | Project Room 3 ⚙") and a floating action toolbar at the bottom of the canvas; a right panel with a close ×, tabs with count badges ("All 92 · Connections 34"), a search field and rows with trailing actions. timbr takes the floating toolbar for the 3D tools (Hide fronts, Exploded, Reset view), the tabs with count badges for the inspector, and trailing row actions for the project list.

**3. CopyCase.** A desktop file manager: a tree with count badges, a breadcrumb starting with a home icon, a "Type or press ⌘+F" search, and settings as tabs over cards with headers ("Profile", "Account information", "Language"), dense quiet lists. timbr takes the count badges in the sidebar tree, the command palette with its shortcut, and tabs + header cards for Settings and Company profile.

What timbr does not take: the references' blue (forest stays the accent), avatars and photos (the build stays code-led, no raster imagery), the upsell card in the sidebar.

## Decisions

### shadcn/ui, copied in
- Components are copied with the shadcn CLI (`new-york` style, Tailwind v4, `radix-ui` package, lucide icons) into `src/components/ui/`, then adapted: the CLI resolved the utils alias to a package called `cn` and added `next-themes`; both were removed (`@/lib/utils` and timbr's own theme provider). `components.json` keeps the CLI usable for later components.
- Density: the stock sizes are web sizes (36 px controls, 14 px text). timbr is a dense desktop tool with a 13 px body, so the defaults were stepped down once in the copied files: buttons and inputs 32 px (`sm` 28, `xs` 24), toggles 28 px, tab lists 32 px.
- **Input errors stay neutral.** shadcn colours `aria-invalid` with `destructive`; timbr reserves brick for engine blocking messages, so invalid fields get an ink border and an ink message (unchanged rule).
- **Link buttons use `primary-ink`**, not `primary`: forest text on the dark card fails contrast; the derived ink passes in both themes.
- Command dialog: the stock component renders its title outside the dialog content, which Radix reports as an unnamed dialog; the title moved inside.
- Dialog close buttons take a translated label (`closeLabel`).

### Tokens
- shadcn's variable scheme (`background`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `border`, `input`, `ring`, `destructive`, `sidebar-*`) with timbr extensions: `faint`, `border-soft`, `primary-soft` (forest wash), `primary-ink` (forest as text), `highlight` (forest as a line on the canvas), `canvas`, `grid`, `drawing`, `dimension`, `scale`, `chip-border`, `warn-*`, `block-*`.
- **One accent token:** `--forest` is the only place the green is written. `primary`, `primary-soft`, `primary-ink`, `highlight`, `ring` and the selection colour are `color-mix()` of it, per theme. Changing the accent is one line.
- shadcn's `accent` keeps shadcn's meaning (a neutral hover fill in menus and lists). timbr's former `accent` (forest) is now `primary`. Old names were aliased during the migration and removed at the end.
- Text in three steps (foreground, muted, faint) all pass 4.5:1 on their panel in both themes; faint and the dimension grey were darkened (light `#6c716e`) after measuring, since dimension figures and captions are text.
- Ground `#f0f0ee` (a light grey with a hint of warmth, so the decor chips' warm whites do not look dirty), panels white, canvas `#f7f7f5` with a 24 px grid at 5.5 % ink.
- Dark: ground `#0f1211`, panels `#191c1b`, canvas `#141716`, drawing lines `#c8cecb`, dimensions `#8b928e`. Forest stays the fill of the primary button (white text 6.3:1); as text it becomes `primary-ink` (forest 48 % to white) and as a line `highlight` (55 %).
- Warning and blocking have their own dark values: amber text `#f1c76e` on `#3a2f17`, brick text `#f4a497` on `#3e1f1b` (both above 7:1); row washes `#261f12` and `#2a1916` keep body text above 10:1.
- Panels: 1 px border plus a two-layer shadow at 4–5 % in light; border only in dark (shadows do not read on dark grounds). Floating controls over the canvas take a slightly stronger shadow so they lift off the drawing.

### Theme
- Preference `light | dark | system` (default system) in `localStorage` under `timbr.theme`, next to `timbr.locale`, so it works the same in the Tauri webview and the browser preview.
- `index.html` runs a tiny inline script before the bundle: it reads the preference and the `prefers-color-scheme` query and sets `class="dark"` and `color-scheme` on `<html>`, so the first paint is already right. The rules are duplicated there on purpose (the bundle is not loaded yet); `theme.test.ts` executes that script against every saved value and system setting and compares it with `resolveTheme`.
- `ThemeProvider` follows the system query while the preference is System.
- The native window background before the webview paints is not themed (Tauri's window colour would need the preference in Rust before the window opens): out of scope, noted in Non-goals.

### Canvas colours
- The elevation is SVG with token classes (`stroke-drawing`, `stroke-dimension`, `stroke-highlight`, `fill-primary-soft`), so it follows the theme by itself.
- three.js cannot read CSS variables: `lib/css-color.ts` resolves a token to `#rrggbb` through the browser (computed style, then a 1×1 canvas so `color-mix()` and `oklch` become sRGB). `Preview3D` resolves its edge and highlight colours when the theme changes.
- **3D lighting is the same in both themes**: the decor colours are data and must look the same; only the background (transparent over the canvas), the edge colour and the highlight change. Edges stay dark graphite on the boards in both themes (they draw on the boards, whose colours do not change), at a lower opacity in dark.
- Decor chips get a `chip-border` token: 16 % black in light, 30 % white in dark, so white and walnut chips both keep an edge on a dark panel.

### Segmented controls and selection
- 2/3-option switches (2D | 3D, a section's kind, Values | Elevation) are a shadcn `ToggleGroup` (single) styled as a segmented control: a muted track with the chosen option on a white (dark: raised) pill. Neutral, not forest: forest stays for selected *data* (board filter, hovered part, selected column and section), the primary action and the total. Clicking the chosen option does not clear it.
- Tabs: the inspector uses the `line` variant with count badges (Sococo); Settings and Company profile use the default variant over cards (CopyCase).

### Selects
- shadcn `Select` everywhere (market, channel, cabinet, boards with their decor chip, door type, language, provider type with groups, task provider and model, PDF page). Radix reserves the empty value, so "workshop default" and "none" use a sentinel inside `SelectField`.
- No native select is kept: the one case where native would be clearly better is a very long list typed by the user, and the longest list here (models a provider lists) stays scrollable and type-ahead searchable in Radix Select.

### Layout
- Shell: shadcn `Sidebar` (floating, collapsible to icons) 240 px, then a column with 12 px gutters. The sidebar starts collapsed below 1200 px and follows the window across that width; the user can toggle it at any width (Ctrl/⌘ B or the chevron).
- Project screen: top bar; then canvas (flexible) and inspector (`clamp(350px, 34vw, 540px)`). The inspector is a container: the parts table shows Edges from 420 px and the board code and length bar from 520 px of inspector width, instead of window breakpoints; role names may wrap so the table never scrolls sideways. At 960 px the sidebar is icons, the canvas keeps ~520 px.
- **Edit mode is the Design tab.** Choosing the Design tab (or the Edit design icon button) makes the canvas selectable (click a piece to select its column and section, outline of the selection) and turns on undo shortcuts; leaving the tab ends editing. One concept instead of a toggle plus a tab.
- **Quote history moved into the Quotes tab.** The separate history page is gone; a stored quote's breadcrumb leads back to the project with its Quotes tab open.
- The flagged-parts filter stays on the status pill in the top bar; pressing it also shows the Parts tab.
- "Quote 2 saved" is a Sonner toast with an Open action (and a polite live region), at the bottom centre so it does not cover Create quote; errors stay inline in the inspector.
- While the Design tab is open the cost summary shrinks to the total line, so the editor keeps its height at 800 px windows.
- In a narrow top bar (container below 960 px) the breadcrumb keeps only the parent and the current crumb; the sidebar leads to the rest. This is what keeps the French and German review top bars on one line at 960.
- Confirmations (delete project, remove provider, replace a design that has quotes) are AlertDialogs.
- Drawing intake: same frame; the scan is a canvas with the zoom pill top right; the side panel and the review's values panel are inspector-like panels.

### Typography
Public Sans stays: it is legible at 11 px, has tabular figures and covers the four languages; the references' grotesks would bring nothing it lacks. Screen headings are the last breadcrumb crumb (15 px semibold); the inspector title is 20 px semibold, the total 22 px.

### Focus
- shadcn's tab trigger draws a border, a 3 px ring and an outline on focus; Chrome reports `:focus-visible` on a mouse click after the previously focused element was removed (opening a project from the list), which showed a heavy frame on the first tab click. Tabs now use a single 2 px ring.

## Implementation order (commits)
The screens depend on the shared components, so the work landed in five commits, each passing typecheck and tests on its own:
1. Foundation: shadcn components, tokens (light and dark), theme with the pre-paint script and its tests, the CSS colour resolver.
2. Shared components (fields, design editor, parts list, legend, elevation, 3D, scan viewer, top bar) and translations. A `Switch` alias and the old token names kept the unmigrated screens compiling.
3. Shell, project screen, projects list, profile and settings.
4. AI models and drawing intake; the aliases removed.
5. DESIGN.md and its sidecar.
