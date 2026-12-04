## Why

The interface reads small and tight: body text is 13 px, labels 11.5 px, captions and badges 10–11 px, controls 32 px, card padding 16–20 px, and several screens put boxes inside boxes. Users asked for an interface that is "more padded, clean and elegant", with larger text, and then for less text: "be more concise… if need to put some explanations, put them into tooltips". Staff look at the app for long sessions, often on a laptop at arm's length; the drafting-table direction (DESIGN.md) stays, but it needs more air and a readable scale.

## What Changes

- A new type scale in the Tailwind `@theme`: body 15 px (line height about 1.5), meta and labels 13 px, captions and badges 12 px (the floor), screen titles 18 px, panel and section titles 16–17 px, the project title 22 px, the total 24 px. Every ad-hoc size (`text-[10px]`, `text-[13px]`, `text-[15px]`, `text-[22px]`) moves onto the scale.
- Larger controls: buttons, inputs and selects 40 px (compact 32 px), icon buttons 36–40 px, line tabs 44 px, menu and select items with more padding, top bar 64 px (56 px on short windows).
- More generous spacing: cards 24 px, panel content gutters 24 px (32 px from a 1280 px window), dialogs 24–28 px, larger gaps between groups, table and list rows about 44–48 px; data-dense tables (parts list, quote lines, profile tables) roomier but still compact (about 36–40 px).
- Cleaner surfaces: fewer borders inside panels (boxed sub-tables become plain tables on the panel, divider rules soften), one primary action per area, consistent radii.
- A wider, calmer sidebar (256 px, 40 px items, 56 px icon rail).
- Concise copy: intro paragraphs, helper sentences and descriptive subtitles leave the screens; useful explanations move into info tooltips (a focusable info icon beside the title or label), the rest is deleted; empty states become one line; unused keys leave the four dictionaries.
- DESIGN.md records the new scale, the spacing rules, the copy rule (labels, not sentences; explanations in tooltips) and the info tip pattern.

## Non-goals

- No new colours, no new typeface, no change of the FlexSpace-inspired direction or of the layout regions.
- No behaviour changes; no new strings (only shorter or removed ones).
- No restyling of the drawing, the 3D view or the quote PDF document.
- The AI models and Settings content being reworked by `add-local-models` is not restyled screen by screen; it inherits the new look through tokens and shared components.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-shell`: a readable type scale and spacing rules for every screen (new requirement); window widths keep their guarantees with the larger scale.

## Impact

- `apps/desktop/src/styles.css` (tokens), `apps/desktop/src/components/ui/*` (shadcn components), `components/shell/TopBar.tsx` (Screen, Page, TopBar), screens and components that used ad-hoc sizes or nested boxes.
- `components/InfoTip.tsx` (shared with `add-local-models`), dictionaries (`en`, `fr`, `de`, `it`, `library.*`).
- `apps/desktop/DESIGN.md`.
- No engine, AI, storage or Rust changes.
