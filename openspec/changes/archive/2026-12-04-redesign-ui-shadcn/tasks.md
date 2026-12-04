# Tasks

## 1. shadcn foundation, tokens and theme

- [x] 1.1 Add shadcn/ui (Tailwind v4): `components.json`, `@/` alias in tsconfig and Vite, `lib/utils.ts` (`cn`), dependencies (radix-ui, class-variance-authority, clsx, tailwind-merge, lucide-react, sonner, cmdk, tw-animate-css); copy the components into `components/ui/`
- [x] 1.2 Tokens in `styles.css` for light and dark in shadcn's variable scheme plus timbr extensions (faint, soft border, primary wash and ink, warn, block, canvas, grid, drawing, dimension, scale, chip border); forest defined once as `--forest`
- [x] 1.3 `lib/theme.ts`: preference (light, dark, system), resolution, persistence, application to `<html>`; ThemeProvider following the system; pre-paint script in `index.html`; vitest for resolution and persistence
- [x] 1.4 `lib/css-color.ts`: resolve a CSS colour token to hex for three.js
- [x] 1.5 Commit: `feat(desktop): shadcn/ui foundation, design tokens and colour theme`

## 2. Shared components on shadcn

- [x] 2.1 Fields: number and text fields, `SelectField` on shadcn Select (decor chips in the options, sentinel for the empty value), `Segmented` toggle group; neutral invalid state
- [x] 2.2 Design editor, parts list, board legend and elevation on shadcn components and tokens; parts columns and legend details by container width
- [x] 2.3 3D preview: edge and highlight colours from tokens (dark-aware), floating zoom top right, floating toolbar (Hide fronts, Exploded, Reset view); scan viewer with a floating zoom pill
- [x] 2.4 Top bar, icon button with tooltip and screen frame; navigation context; media-query hook
- [x] 2.5 Translations (en, fr, de, it) for the shell, palette, theme, inspector, dialogs and tabs
- [x] 2.6 Commit: `feat(desktop): shared components on shadcn/ui`

## 3. Shell, project screen, projects list, profile and settings

- [x] 3.1 Sidebar (shadcn Sidebar, floating, collapsible to icons; starts collapsed below 1200 px): brand mark, sections with lucide icons, projects tree with quote counts and New project, footer with profile and sample-data note
- [x] 3.2 Projects context shared by the sidebar, the list and the palette; New project dialog; Tooltip and Sonner providers
- [x] 3.3 Command palette (⌘K / Ctrl+K): projects, sections, new project, theme
- [x] 3.4 Project screen: canvas on a grid with floating 2D | 3D and cabinet select; inspector with tabs and count badges (Parts, Design, Checks, Quotes), cost summary, full-width Create quote with tooltip reason when disabled; toast on quote saved
- [x] 3.5 Stored quote read-only in the same layout; back to the Quotes tab
- [x] 3.6 Projects list (table, row actions menu, edit dialog, delete alert dialog)
- [x] 3.7 Company profile and Settings as tabs and cards (language, theme, about)
- [x] 3.8 Commit: `feat(desktop): floating panel shell, project canvas and inspector, list and settings`

## 4. AI models and drawing intake

- [x] 4.1 AI models (provider cards, task routes, remove alert dialog)
- [x] 4.2 Drawing intake and review (scan canvas with floating zoom, side panel, values and elevation tabs, replace confirmation in an alert dialog)
- [x] 4.3 Remove the migration aliases (old token names, `Switch`)
- [x] 4.4 Verify every screen at 960, 1280, 1600, light and dark, en and fr (de spot checks); console clean
- [x] 4.5 Commit: `feat(desktop): AI models and drawing intake on the new design`

## 5. Design system documentation

- [x] 5.1 Rewrite `apps/desktop/DESIGN.md`: tokens (light and dark), layout regions, component per pattern, do's and don'ts
- [x] 5.2 Regenerate `.impeccable/design.json` from the new tokens
- [x] 5.3 Commit: `docs(desktop): design system for the shadcn redesign`

## 6. Archive

- [x] 6.1 Production build; mark the `redesign-ui-shadcn` row Done in docs/ROADMAP.md; archive the change
- [x] 6.2 Commit: `chore(openspec): archive redesign-ui-shadcn`
