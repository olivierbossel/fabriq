# Tasks

## 1. Engine: profile validation codes, comparison and references

- [x] 1.1 Coded reference issues and duplicate-code checks in `parseProfile`; `validateProfile` returning coded issues
- [x] 1.2 `diffProfiles` (entities by code, markets by code, channels by name, hinge rows by position, version ignored) and `profileReferences`
- [x] 1.3 Tests for every new behaviour
- [x] 1.4 Commit: `feat(engine): coded profile issues, profile comparison and references`

## 2. Versioned profile storage

- [x] 2.1 Migration 2 (`profile_versions` with immutability triggers, `profile_draft`), seed, current, versions, version, draft save/get/discard, publish; `export_text` into Downloads; Tauri commands; cargo tests
- [x] 2.2 `ProfileStore` in the platform layer (Tauri commands, localStorage document) with vitest; export helper for the browser
- [x] 2.3 Commit: `feat(desktop): versioned company profile storage`

## 3. Published profile in use

- [ ] 3.1 `ProfileProvider`: seed the sample once, load the published version; replace the `sampleSwissWorkshop` import in the interface
- [ ] 3.2 Sidebar footer with name, version and the sample flag; stored quotes use the profile version they were priced with for names and colours
- [ ] 3.3 Commit: `feat(desktop): use the published company profile across the app`

## 4. Profile editor

- [ ] 4.1 Pure edit helpers (add, duplicate, remove with references, rename codes, free codes) and issue/path/diff labels, with vitest
- [ ] 4.2 Section list, Workshop, Machines, Boards (colour picker), Edge bands, Hardware, Construction, Pricing, Markets editors with units and translated field problems; shadcn Checkbox
- [ ] 4.3 Draft autosave, discard, publish dialog with note, status in the top bar
- [ ] 4.4 Live impact panel; Changes and Versions with read-only versions and comparison; import and export
- [ ] 4.5 Translations in en, fr, de, it; verify light/dark, en/fr, 960/1280/1600 in the browser preview
- [ ] 4.6 Commit: `feat(desktop): company profile editor with drafts, versions and live impact`
