# Design

## One profile, many versions
An installation belongs to one workshop, so the store keeps one profile line: a list of published versions and at most one draft. The version number is the workshop's sequence (1, 2, 3…), independent of the profile id: the id is data (shown and editable under Workshop), and a quote records both id and version, as before. Publishing never rewrites a version; to go back, a user exports an older version and imports it as the draft.

## Storage (migration 2)

| Table | Columns |
|---|---|
| `profile_versions` | `version` PK, `profile_id`, `name`, `published_at`, `note`, `profile` (JSON text) |
| `profile_draft` | `id` = 1 (one row at most), `based_on`, `updated_at`, `profile` (JSON text) |

Triggers refuse `UPDATE` and `DELETE` on `profile_versions`. `profile_publish(profileJson, note)` runs in one immediate transaction: version = max + 1, the JSON's `version` field is set to that number (so the stored profile and the quotes priced with it agree), the row is inserted and the draft removed. `profile_seed(profileJson, note)` inserts version 1 only when the table is empty. Rust checks that the JSON is an object with string `id` and `name`; the schema itself is the engine's, so the interface publishes only a draft that `validateProfile` accepts.

Commands: `profile_seed`, `profile_current`, `profile_versions` (summaries, newest first), `profile_version_get`, `profile_draft_get`, `profile_draft_save`, `profile_draft_discard`, `profile_publish`, `export_text`.

The browser preview implements the same `ProfileStore` over one localStorage document (`timbr.profiles`), tested with vitest like the project store.

## Draft lifecycle
The editor always shows the draft when there is one, otherwise the published version. The first edit creates the draft (based on the published version) and edits are saved 400 ms after the last change. "Discard draft" (AlertDialog) removes it. "Publish" opens a dialog with an optional note and the number of changes; it is disabled, with the reason in a tooltip, while the draft has problems or no change. The top bar status says "Published · v3", "Draft · 4 changes from v3" or "Draft · 2 problems".

## Validation in the interface language
`validateProfile(input)` returns `InputIssue[]` with paths (`boards.2.sheetPrice`) and codes: zod's (`invalid_type`, `too_small`, `too_big`, `invalid_format`, `invalid_value`) and the profile's (`unknown_board`, `unknown_edge_band`, `unknown_hardware`, `wrong_hardware_kind`, `foot_required`, `duplicate_id`, `duplicate_market`, `hinge_table_empty`). `parseProfile` now emits these codes too, and rejects duplicate codes within machines, boards, edge bands and hardware (two boards with one code made `find` silently pick the first). The interface translates code + params like the design editor does; the field under the path shows the message; a section with problems shows a count in the section list.

## Editor layout
Section list on the left (Workshop, Machines, Boards, Edge bands, Hardware, Construction, Pricing, Markets, Changes, Versions), the section's panel in the middle, the impact panel on the right from a 1536 px window; below that it sits under the section list, so the editor keeps its width at 960–1440 px. Large records (machines, boards, hardware) are a table of the main columns with the selected row's full form under it (master–detail): a row per entity reads well at 960 px where 14 board fields side by side would not. Small records (edge bands, markets, channels, hinge table) are edited inline in their rows. Every list has Add, Duplicate and Remove; added rows get the first free code (`board-2`).

Units come from the field: mm, min, %, kg/m³, and money units built from the cost currency (CHF/h, CHF/sheet, CHF/m, CHF). Ratios stored as fractions (waste, VAT) are edited in percent. Number fields gained a `decimals` option (prices need more than the one decimal of lengths).

The colour of a board uses the native colour input (a decor chip that opens the system picker) plus the hex text, and can be cleared (neutral fallback). No new dependency.

A read-only view (an older version) disables the whole editor with one `<fieldset disabled>` and shows a banner with the version, its date and note.

## Referential integrity
`profileReferences(profile, kind, code)` lists the construction settings that use a board, edge band or hardware item. Remove is disabled while the list is not empty, with the reason in the tooltip and in a line under the table ("Used by Construction › Carcass board"). Changing a code rewrites the construction references to it in the same edit. Removing a board also looks through stored projects for cabinets that choose it; when there are some, an AlertDialog names them before removing (their checks will then report the unknown board; stored quotes are not affected).

## Comparison
`diffProfiles(before, after)` returns changes `{ path: string[], kind: "added" | "removed" | "changed", before?, after? }`. Entity lists are matched by code (`id`, markets by `code`), channels by name, the hinge table by row; `version` is ignored. The interface translates the path (section › code › field label) and formats values. "Changes" shows draft vs published; a version opened from Versions shows its changes from the previous version.

## Live impact
The impact panel takes a project (the last one opened, else the most recently changed; a Select to change), a market and the default channel, and runs `createQuote` with the published profile and with the draft (the engine is pure and takes about a millisecond). It shows production cost, net and total incl. VAT for both and the difference in money and percent. When the draft is invalid, or the project cannot be priced with one of them, it says why instead of a number.

## Profile in use
A `ProfileProvider` seeds (once) and loads the published version and passes the parsed profile to the Projects section, drawing intake and 3D. `App.tsx` no longer imports `sampleSwissWorkshop`; only the seed does. A stored quote loads the profile version it was priced with (when the id matches) for its board names and colours; every amount still comes from the snapshot.

The sidebar footer shows the profile name and `profile v3`, and "sample data, uncalibrated" while the published profile's id is the sample's (`atelier-demo`).

## Import and export
Export writes the shown profile (draft, published or an opened version) as pretty JSON. In the desktop app the Rust command `export_text` writes it into the Downloads folder under a sanitised, non-colliding name and returns the path, shown in a toast with "Show in folder" (opener plugin's reveal). The browser downloads a Blob. This avoids adding the dialog and fs plugins. Import reads a `.json` file, checks it with `validateProfile` and, when valid, replaces the draft (asking first when a draft exists); the version number in the file is ignored. Invalid files are refused with the list of problems, translated.

## Licences
No new dependency. shadcn Checkbox comes from `radix-ui` (MIT), already installed.
