## Context

timbr's interface (DESIGN.md, "The Drafting Table") was set to a deliberate desktop density: 13 px body, 11.5 px labels, 11 px captions, 32 px controls, 16–20 px panel padding. Users find it small and cramped. The direction (floating panels on a grey ground, one forest accent, decor chips) stays; the scale and the spacing change.

Another change (`add-local-models`) is reworking Settings and the AI models screen at the same time, so this change works through tokens and shared components first, and edits that work's files only where a class change is unavoidable.

## Goals / Non-Goals

**Goals:** readable text (15 px body, 12 px floor), a clear title hierarchy, 40 px controls, more padding and air, fewer nested boxes, and no regression at 960 × 600 and 1280 × 720.

**Non-Goals:** new colours or typeface, new behaviour, restyling of the drawing, 3D view or quote PDF.

## Decisions

### Re-scale the existing text tokens instead of renaming them
The code already uses `text-2xs`, `text-xs` and `text-sm` as roles (caption, label/meta, body). Redefining them in `@theme` moves every screen at once and keeps the class names that shadcn components use: `2xs` 12/16 (caption, badges, kbd), `xs` 13/18 (labels, meta, column heads, tabs), `sm` 15/22 (body), `base` 16/24 (card and panel titles), `lg` 18/26 (screen title, dialog title), `xl` 22/28 (project title), `2xl` 24/30 (total). Ad-hoc pixel sizes are replaced by these names. Alternative: new semantic names (`text-body`, `text-caption`); rejected because it touches hundreds of class strings, including in the files of the concurrent change, for no visual difference.

### Controls 40 px, compact 32 px
Default button, input, select and toggle are 40 px; the `sm` sizes (used in toolbars, the design editor and tables) are 32 px; icon buttons 36 px (top bar and toolbars). The top bar becomes 64 px (56 px on short windows, so the 960 × 600 project screen keeps its parts rows).

### Data-dense tables are roomier but stay compact
The parts table, quote lines and profile tables move from about 30 px to about 38 px rows (34 px on short windows), not to the 44–48 px of ordinary lists: staff compare dozens of rows with the drawing, and the 1280 × 720 scenario of "Window widths" still needs at least six visible part rows. Ordinary lists (projects, library) get 48 px rows.

### Gutters
Outer gutters between floating panels stay 12 px (the shell's `p-3` lives in `App.tsx`, which the concurrent change owns, and the ground gap reads well). Inside panels, content gutters go from 20 px to 24 px, and 32 px on wide windows (`xl`, 1280 px). Cards have 24 px padding and 20–24 px between header and content.

### Fewer boxes
Sub-tables drawn as a bordered box inside a panel (profile records, settings rows) lose their outer border and sit on the panel with soft row rules; card headers lose their bottom rule where the space alone separates header and content.

### Copy: labels, not sentences
Explanations move into an info tip: a lucide `Info` icon in a focusable round button after the title or label, with the text in the shadcn Tooltip (opens on hover and keyboard focus; the tooltip inverts in dark with Foreground on Background). The component (`components/InfoTip.tsx`, `label` required as the accessible name) is shared with `add-local-models`, which wrote it at the same time. Dialog descriptions stay for screen readers (`sr-only`) and appear in an info tip beside the title. Removed outright where the explanation repeats what the screen already says: the quotes tab intro, the similar-jobs intro, the "past jobs inform" note; their keys leave the dictionaries. Screen-level intros without a title in the panel (price list import) go in the top bar's status slot.

## Risks / Trade-offs

- Longer French and German strings with a larger font may truncate at 960 px → checked with screenshots in EN and FR at 960 and 1280; labels already truncate with a title.
- Fewer rows visible on short windows → short variant keeps tighter rows; verified at 1280 × 720 and 960 × 600.
- Explanations in tooltips are less discoverable → the info icon sits right after the title it explains, and errors and engine messages that need action stay visible.
- Concurrent change restyles Settings and AI models → it inherits the tokens; no edits to its files except class names.

## Licences

No new dependencies.
