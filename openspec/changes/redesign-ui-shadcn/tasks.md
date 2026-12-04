# Tasks

## 1. shadcn foundation, tokens and theme

- [x] 1.1 Add shadcn/ui (Tailwind v4): `components.json`, `@/` alias in tsconfig and Vite, `lib/utils.ts` (`cn`), dependencies (radix-ui, class-variance-authority, clsx, tailwind-merge, lucide-react, sonner, cmdk, tw-animate-css); copy the components into `components/ui/`
- [x] 1.2 Tokens in `styles.css` for light and dark in shadcn's variable scheme plus timbr extensions (faint, soft border, primary wash and ink, warn, block, canvas, grid, drawing, dimension, scale, chip border); forest defined once as `--forest`
- [x] 1.3 `lib/theme.ts`: preference (light, dark, system), resolution, persistence, application to `<html>`; ThemeProvider following the system; pre-paint script in `index.html`; vitest for resolution and persistence
- [x] 1.4 `lib/css-color.ts`: resolve a CSS colour token to hex for three.js
- [x] 1.5 Commit: `feat(desktop): shadcn/ui foundation, design tokens and colour theme`

## 2. App shell

- [ ] 2.1 Sidebar (shadcn Sidebar, floating, collapsible to icons; starts collapsed below 1200 px): brand mark, sections with lucide icons, projects tree with quote counts and New project, footer with profile and sample-data note
- [ ] 2.2 Projects context shared by the sidebar, the list and the palette; New project dialog
- [ ] 2.3 Top bar panel with breadcrumb and actions; screen frame with gutters; Tooltip and Sonner providers
- [ ] 2.4 Command palette (⌘K / Ctrl+K): projects, sections, new project, theme
- [ ] 2.5 Translations (en, fr, de, it) for the new shell strings
- [ ] 2.6 Commit: `feat(desktop): floating panel shell with sidebar, top bar and command palette`

## 3. Project screen

- [ ] 3.1 Canvas: gridded ground, floating 2D | 3D toggle group and cabinet select, 3D zoom top right, 3D bottom toolbar; elevation and 3D colours from tokens (dark-aware)
- [ ] 3.2 Inspector: summary, tabs with count badges (Parts, Design, Checks, Quotes), cost summary with market and channel selects, full-width Create quote with tooltip reason when disabled; toast on quote saved
- [ ] 3.3 Parts list, board legend, design editor and fields rebuilt on shadcn components; parts columns by container width
- [ ] 3.4 Stored quote read-only in the same layout; back to the Quotes tab
- [ ] 3.5 Verify at 960, 1280, 1600, light and dark, en and fr: hover links both ways, edit mode, 3D, stored quote
- [ ] 3.6 Commit: `feat(desktop): project screen as canvas and inspector`

## 4. Other screens

- [ ] 4.1 Projects list (table, row actions menu, edit dialog, delete alert dialog)
- [ ] 4.2 Company profile and Settings as tabs and cards (language, theme, about)
- [ ] 4.3 AI models (provider cards, task routes, remove alert dialog)
- [ ] 4.4 Drawing intake and review (scan canvas with floating zoom, side panel, replace confirmation in an alert dialog)
- [ ] 4.5 Verify every screen at 960, 1280, 1600, light and dark, en and fr; console clean
- [ ] 4.6 Commit: `feat(desktop): restyle projects, profile, models, settings and intake screens`

## 5. Design system documentation

- [ ] 5.1 Rewrite `apps/desktop/DESIGN.md`: tokens (light and dark), layout regions, component per pattern, do's and don'ts
- [ ] 5.2 Regenerate `.impeccable/design.json` from the new tokens
- [ ] 5.3 Commit: `docs(desktop): design system for the shadcn redesign`

## 6. Archive

- [ ] 6.1 Production build; mark the `redesign-ui-shadcn` row Done in docs/ROADMAP.md; archive the change
- [ ] 6.2 Commit: `chore(openspec): archive redesign-ui-shadcn`
