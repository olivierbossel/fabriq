# Design

## Context

A list of leftovers reported by the agents of earlier changes, plus an end-to-end pass. Each item is fixed at its cause; this file records the decisions.

## Decisions

### 1. Short windows (960 × 600, 1280 × 720)
Measured before: at 960 × 600 the inspector left 0 rows for the parts table (header 90 px, tabs 40, legend 128, guide words 33, cost summary 260); at 1280 × 720, 2 rows. The German table overflowed by 22 px because a long role ("Schubladenrückwand") set the Part column's minimum width.
- **Legend scrolls with the table.** `PartsList` takes a `before` slot rendered inside its scroll area; the guide words (`sticky top-0`, 32 px) and the table head (`sticky top-8`) stay on top once the legend has scrolled away. Nothing is hidden, and one scroll gives the rows the whole tab. The guide words now measure rows with bounding rectangles (the table is no longer at offset 0).
- **Cost summary folds.** Below 761 px of window height (`(min-height: 761px)`) the summary starts with the total only (the existing compact form used while editing) and a chevron button ("Show cost details", `aria-expanded`) opens the cost lines; the user's choice holds for the session. Market and channel selects and Create quote stay visible.
- **`short` variant** (`@custom-variant short (@media (max-height: 760px))` in styles.css): tighter inspector header (title 18 px, less padding) and table rows (4 px instead of 6 px vertical padding). Heights are a window property, so a media query is right here; widths stay container queries.
- **No horizontal overflow:** role cells hyphenate in the interface language (`hyphens: auto`, `overflow-wrap: anywhere` as the floor); inspector tabs may shrink with an ellipsis and use smaller gaps below a 400 px inspector.
- Result: 6 rows at 1280 × 720 without scrolling, the full tab after scrolling the legend away at 960 × 600; no overflow in en, fr, de, it.
- **Toasts** on the project and stored-quote screens move from bottom centre (over the inspector's Create quote at 960 px) to bottom left over the canvas, offset past the sidebar (open 265 px, rail 87 px) and 68 px up so they clear the 3D toolbar; other screens keep bottom centre.

### 2. Percentages
`format.ts` already used U+00A0 in `pct()` and `percent()`, but several places did not: the board legend, the profile's board table, the English dictionary and the Calibration band label (patched at runtime by a `replace`). One constant `PERCENT_SPACE = " "` is used by every formatter; dictionaries write ` %` (the narrow no-break space stays for ":" "?" in French). PDFs keep it (WinAnsi has U+00A0; the existing map turns U+202F into it). A test walks the four dictionaries (strings and functions called with numbers) and fails on a breaking space before "%".

### 3. Edge names in the DXF
`DxfLabels` gains `sides`, filled from `t.parts.side` (the parts list's names: L1, L2 and W1/W2, l1/l2, B1/B2, La1/La2). The cut list CSV/XLSX headers already used the dictionary. The machining DXF names edge bores by coordinate (X0, XL, Y0, YW), which is the machine frame and stays language-neutral on purpose. PDFs show no edge names.

### 4. Dark mode
- Tree line: `border-scale` (#cfcdc6 / #4b514e) instead of `border-sidebar-border` (#2b302e on the #191c1b panel, 1.2:1). Scale already draws the to-scale bars and scrollbar thumbs.
- Native background: the theme preference lives in the webview's localStorage, which Rust cannot read. The `ThemeProvider` mirrors it to `appearance.json` (`{ "theme": "light" | "dark" | "system" }`) through `platform.writeSettings`. `appearance.rs` reads it in `open_main_window` before the window is shown and calls `WebviewWindow::set_background_color` (window and WKWebView: wry turns off `drawsBackground`, so the window colour shows until the page paints) with the `--background` token (#f0f0ee / #0f1211). System uses `window.theme()` (macOS: the app's effective appearance). `settings_write` re-applies it when the interface saves the preference, and `ThemeChanged` re-applies it when the system switches. A first launch before any save follows the system.

### 5. Property tests
They were sized for a quiet machine: the coherence tests take 2.3 s each alone, against vitest's 5 s default, and every run drew new cases. Now:
- `test/setup.ts` sets fast-check's global seed (20261204), so the regular suite checks the same cases every time and its run time is stable;
- `runs(n)` keeps each test's case count and `PROPERTY_TIMEOUT` (30 s, about 12× the slowest) is set on each property test; the engine's other tests get 15 s (`vitest.config.ts`);
- `pnpm --filter @timbr/engine test:thorough` (`TIMBR_THOROUGH=1`) drops the seed and runs five times the cases (75 s), to keep exploring; fast-check prints the seed of any counterexample. The optimised-plan coherence test stays seeded in both modes: its sheet-count bound is measured on a sample, not proven.
No case count was lowered.

### 6. Engine version in fixtures
The store keeps the engine version as an opaque label and never interprets it. Rust fixtures use `FIXTURE_ENGINE_VERSION = "fixture-engine"` (one constant in `storage.rs`, used by `calibration.rs`), so they never need bumping; the TS calibration store test uses `ENGINE_VERSION`. The engine's own version stays in `version.ts`, checked against `package.json` by `version.test.ts`.

### 7. Bundle
Measured with source maps: the 1,231 kB entry held all four dictionaries (219 kB), react-dom (202), zod (89), every section and the UI libraries.
- `React.lazy` for Library (and inside it Job, Price list, Calibration), Company profile, AI models, Settings and drawing intake; one `Suspense` in the shell with an empty panel as fallback (local load, a few ms).
- Dictionaries: `LOCALES` keeps code, name and Intl tag; `loadMessages(locale)` imports a dictionary once. `main.tsx` loads the interface language before the first render; choosing a language loads it, then switches; the quote PDF loads the document language.
- `codeSplitting.groups` (rolldown): `react` (react, react-dom, scheduler), `ui` (Radix, floating-ui, cmdk, sonner, lucide, tailwind-merge, cva, clsx and their helpers), `engine` (zod and packages/engine).
- Exporters (pdf-lib, write-excel-file, read-excel-file, STEP/DXF/glTF and machine writers, pdf.js) were already dynamic imports; checked, nothing heavy is eager.
- After: entry 201 kB, react 218 kB, ui 228 kB, engine 156 kB, one dictionary 51–60 kB (≈ 860 kB at start instead of 1,231 kB); pdf.js 444 kB, pdf-lib 425 kB and the 3D view 944 kB load on use. three.js is one module the view needs whole, so `chunkSizeWarningLimit` is 1000 kB with that reason in the config. No behaviour change.

### 8. Fast Refresh
`@vitejs/plugin-react` refreshes a module in place only when all its exports are components. The dev log named i18n/index.tsx (LOCALES), LibrarySection (addMessages), profile/fields (EditingContext), ExportMenu (exportName), profile-context (isSampleProfile), SimilarJobs (useSimilarJobs), projects-context, ui/tabs, ui/badge, SheetsView, Charts. Providers now live in `*Provider.tsx` files and contexts, hooks and helpers in `.ts` modules (`i18n/locales.ts`, `i18n/use-i18n.ts`, `theme/context.ts`, `lib/profile-context.ts`, `lib/projects-context.ts`, `lib/export-file.ts`, `lib/library/use-similar-jobs.ts`, `lib/library/add-messages.ts`, `hooks/use-file-picker.tsx`, `components/profile/editing.tsx`, `components/ui/toggle-variants.ts`); `i18n/index.ts` and `theme/index.ts` re-export them so imports did not change. Unused non-component exports (shadcn variants, `inkOn`, `niceTicks`, `PALETTE_KEY`, `useError`, `useVectorSearch`) are no longer exported. After the change, touching every one of these files gives `hmr update` lines and no `Could not Fast Refresh`.

### 9. Dev relaunch on macOS
tao activates the app at launch (`activateIgnoringOtherApps(true)`), and `open_main_window` called `set_focus`, which activates again; activating an app whose window is on another Space makes macOS switch to that Space. Debug builds now pass `activate_ignoring_other_apps(false)` to the builder (activate only if no other app is active) and skip `set_focus`; `show()` only orders the window front on its own Space. Release builds keep both. The log says `[window-session] debug build: window shown without focus (the app is not activated)`. Verified on the dev log of the running `tauri dev` after Rust changes; the developer's window was not moved by the verification.

### 10. End-to-end pass
Headless Chrome against the Vite dev server (browser platform layer), French, light and dark, 1280 px: sample project → Design (add a column) → 3D → Sheets → create quote → quote PDF preview → cut list XLSX, STEP and MPR exports (downloads) → add the quote to the library → calibration run → company profile price change and publish → AI models. Every step worked in both themes, with no console error (only swiftshader's WebGL performance notes), no horizontal overflow, and the exports downloaded (XLSX with "Chant l1" headers, STEP, MPR zip). The only English text on screen is data: the sample project's name and customer, the sample profile's machine names and workshop name, and the synthetic library jobs' tags and notes. One fix: toasts placed over the canvas also sat over the Company profile's impact panel, so the bottom-left position now applies on the project and stored-quote screens only (bottom centre elsewhere; one Toaster whose position follows the screen, so a toast survives navigation). Left as is: the STEP header's description is English ASCII metadata (`furniture model, one solid per panel`), not shown to users.

## Licences
No new dependency.

## Risks
- `drawsBackground` is a private WKWebView key used by wry; if WebKit drops it the window shows the default white again (no failure).
- `activate_ignoring_other_apps(false)` relies on macOS's cooperative activation; it only affects debug builds.
- Lazy sections add one local chunk load on first open of each section (a few ms from disk in the desktop app).
