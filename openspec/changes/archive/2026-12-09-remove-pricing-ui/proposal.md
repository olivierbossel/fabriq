## Why

timbr is re-scoped (December 2026): sketch → editable 3D furniture model → realistic presentation for the client, with **no price calculation for now** (plan `distributed-inventing-torvalds`, step 2.1). Today every screen revolves around the quote: each edit of the design runs `createQuote`, the inspector ends in a price footer with market, channel and Create quote, a Quotes tab lists stored quotes, the Export menu offers the quote PDF, and every fabrication export reads a `Quote`. Before the 3D editor (2.3) is built on the project screen, the interface has to stop showing and depending on pricing, while the engine keeps its pricing code for later.

## What Changes

- **Engine:** a new `Build` (`createBuild`): resolved cabinets, parts, hardware, messages, the part layout and, when asked, the cutting plan; no cost and no price. `boardUse` and `edgeUse` give the boards' net area, sheets and usage and the edge bands' edges and metres without money (same figures as the cost lines). Tests compare them with the cost lines.
- **Live preview:** the project screen, drawing intake and library jobs evaluate a `Build` instead of a quote. The 3D view uses the build's layout; the Sheets view its cutting plan.
- **Exports on `Build`:** cut list CSV and Excel, STEP, DXF, glTF, machining programs and the cutting-plan PDF take a `Build` and the profile. Board, edge band and hardware names come from the profile, edge banding and board totals from `edgeUse` and `boardUse`. File names no longer carry a quote number.
- **Removed from the interface:** the cost summary with market and channel, Create quote, the Quotes tab and quote list, the read-only stored-quote view, the quote PDF menu item and dialog, the price sanity note and the Similar tab's price comparison, the quote counts in the projects list and sidebar, the price footer of drawing intake and the engine price of library jobs. The board legend reads `boardUse` instead of cost lines.
- **Hidden behind one switch (`PRICING_UI`):** the Company profile's Pricing and Markets sections, its money fields (hourly rate, sheet price, whole-sheet charging, price per metre, unit price), the payment and quote-document settings and the live impact panel; the Library's Calibration view and price list import.
- **Kept:** the engine's pricing (`createQuote`, cost, price, calibration) and its tests; the stored quotes in SQLite and the store's quote functions; the quote PDF generator and QR-bill code; the library with its recorded prices; similar jobs (without prices on the project screen).
- **Session:** a saved stored-quote view reopens its project; the Quotes tab is no longer a saved tab.
- **i18n:** keys no longer used are removed in en, fr, de and it; tooltips that promised prices or quotes are reworded; two new labels for the build line.

## Non-goals

- No change to engine pricing, costing, calibration or the quote snapshot; no database migration; stored quotes are not deleted.
- No new 3D editing, design schema or project file work (changes 2.2 to 2.4).
- No client sheet PDF yet (2.5).
- The Library keeps its recorded prices of past jobs; it is not redesigned.

## Capabilities

### New Capabilities

### Modified Capabilities
- `app-shell`: project preview without price, quotes tab or cost summary; sidebar without quote counts; window widths without the cost summary rule.
- `design-editor`: live result and invalid input without price or Create quote; no stored-quote mode.
- `project-storage`: projects list without quote counts; quote history and the read-only stored quote leave the interface; stored quotes stay in storage.
- `quote-document`: the PDF dialog leaves the interface; the generator stays.
- `cutlist-export`, `cad-export`, `machine-export`, `sheet-nesting`: built from the engine's build; no stored-quote exports.
- `knowledge-base`: add to library from a project only; similar jobs without prices; no price sanity note; price list import hidden.
- `calibration`: the Calibration view is hidden.
- `profile-management`: pricing fields and sections and the live impact panel hidden.
- `session-restore`: no stored-quote view to restore.
- `drawing-intake`: review without price; applying needs no confirmation about quotes.

`quote-pricing` and `quote-costing` keep all their requirements: they describe the engine, which does not change.

## Impact

- `packages/engine/src/build.ts` (new), `index.ts`, `test/build.test.ts` (new).
- `apps/desktop/src`: `lib/evaluate.ts`, `lib/features.ts` (new), `lib/cutlist.ts`, `lib/cad/*`, `lib/machining/*`, `lib/cutting-plan-pdf.ts`, `lib/export-file.ts`, `lib/session.ts`, `lib/nav.ts`; `screens/ProjectScreen.tsx`, `ProjectsSection.tsx`, `IntakeScreen.tsx`, `ProfileScreen.tsx`, `LibrarySection.tsx`, `library/JobScreen.tsx`; `components/ExportMenu.tsx`, `BoardLegend.tsx`, `PartsList.tsx`, `SheetsView.tsx`, `SimilarJobs.tsx`, `shell/AppSidebar.tsx`, `shell/CommandPalette.tsx`, `profile/sections.tsx`, `profile/ImpactPanel.tsx`; `components/QuotePdfDialog.tsx` deleted; dictionaries.
- `apps/desktop/DESIGN.md`, `docs/ROADMAP.md`.
- No Rust or database change.
