# Proposal

## Why

The interface was built screen by screen with hand-rolled controls (buttons, selects, switches, inline confirmations) styled by class strings copied between files. Each new feature restyles them again, keyboard and screen-reader behaviour differ from one copy to the next, and there is no dark mode for long evening sessions at the bench. The shell also shows its limits: at 960 px the project top bar overflows in French, the parts list and the editor compete for one column, and the quote history is a separate page.

The user asked for three things together, so nothing is restyled twice: a component library (shadcn/ui), a new visual design inspired by three reference shots (FlexSpace first, then Sococo and CopyCase), and dark mode.

## What Changes

- **shadcn/ui** (Tailwind v4 flavour, Radix primitives, lucide icons, sonner, cmdk; all MIT) copied into `apps/desktop/src/components/ui/`, with `components.json` and a `cn()` helper. Every home-grown control is replaced: Button, Input, Textarea, Label, Select, ToggleGroup, Tabs, Badge, Separator, ScrollArea, Card, DropdownMenu, Dialog, AlertDialog, Tooltip, Sidebar, Command palette and Sonner toasts.
- **New shell after the references:** floating white panels with 14 px corners on a light grey ground with 12 px gutters. A collapsible left sidebar panel (brand, Projects with the stored projects nested as a tree with quote counts and "New project", Company profile, AI models, Settings, profile footer), a top bar panel per screen (breadcrumb, status pill, icon buttons, ⌘K search, secondary actions) and the screen's work area.
- **Project screen as canvas + inspector:** the drawing (2D elevation or 3D view) on a gridded canvas with floating controls (2D | 3D and cabinet choice top left, 3D zoom top right, 3D toolbar at the bottom); a right inspector panel with the project summary, tabs with count badges (Parts, Design, Checks, Quotes) and, at its foot, the cost summary with market and channel and the full-width primary Create quote. The Design tab is the design editor; the Quotes tab is the quote history. A stored quote opens read-only in the same layout.
- **Other screens** (Projects list, Company profile, AI models, Settings, Drawing intake and review) rebuilt with the same panels and components; Settings and Company profile use tabs and cards.
- **Dark mode:** Light / Dark / System in Settings, kept like the language and applied before the first paint. Every surface has a dark value: panels, drawing lines and dimensions, 3D background and edges, bars, focus rings, warning and blocking colours (WCAG AA text). Board and decor colours stay the profile's colours in both modes; decor chips get a border that reads on dark.
- **Command palette** (⌘K / Ctrl+K): open a project, go to a section, create a project, change the theme.
- **One accent token:** forest green stays the accent and is defined once (`--forest`); every derived shade (wash, deep ink, ring) is computed from it.
- **960 px to 1920 px without overflow:** below 1200 px the sidebar starts collapsed to icons; the inspector narrows with the window and the parts table reveals columns by the inspector's own width (container queries).
- DESIGN.md and its tokens sidecar rewritten for the new system; translations for every new string in en, fr, de, it.

## Non-goals

- New features beyond the shell: no profile editing, no exports, no new engine behaviour.
- A mobile or touch layout: the app stays a desktop tool, 960 px minimum.
- Theming of the native window frame (title bar colour follows the OS).
- Custom themes or accent picker in the interface: the accent is one token in code, not a setting.
- Changing board colours, the elevation's line technique or the 3D model.

## Capabilities

### New Capabilities
(none: theme and command palette are part of the app shell)

### Modified Capabilities
- `app-shell`: sidebar navigation with the project tree, colour theme (light, dark, system), command palette, window widths, project screen as canvas and inspector.
- `project-storage`: the quote history moves into the project's Quotes tab; deleting asks in a dialog.
- `design-editor`: editing happens in the Design tab of the project inspector.

## Impact

- `apps/desktop`: new dependencies `radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `sonner`, `cmdk`, `tw-animate-css` (all MIT); `components.json`; `@/` import alias; `components/ui/*`; new `lib/theme.ts` (with vitest), `lib/css-color.ts`; `index.html` pre-paint theme script; every screen and component restyled; `styles.css` tokens for light and dark; translations.
- `apps/desktop/DESIGN.md` and `.impeccable/design.json` rewritten.
- `docs/ROADMAP.md`: row `redesign-ui-shadcn` marked Done.
