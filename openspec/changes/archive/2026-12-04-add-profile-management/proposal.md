# Proposal

## Why

Every number the engine uses to price a job (hourly rates, sheet prices, waste, hardware, construction standards, sales coefficients, VAT, rounding) lives in the company profile, and today that profile is the bundled sample, imported as code by the interface and shown read-only. A workshop cannot enter its own machines, boards or prices, so no quote it produces is real. Changing a profile also has to stay traceable: a quote records the profile id and version it was priced with, so a profile must never change under an existing version.

## What Changes

- **Stored, versioned profile:** the workshop's profile is kept by the platform layer (SQLite in the Rust shell, one localStorage document in the browser preview). Published versions are immutable (a trigger refuses updates and deletes); editing works on one draft based on a published version; "Publish" stores the draft as version n+1 with its date and an optional note. On first start the sample profile is seeded as version 1, still named and flagged as sample, uncalibrated.
- **Profile editor** (Company profile section) covering every field of the engine's profile schema: workshop identity, machines, boards (with a colour picker: colour is data), edge bands, hardware, construction standards, pricing (cost currency, fixed costs, sales channels and coefficients) and markets (currency, conversion rate, VAT, rounding step). Tables with add, duplicate and remove; field-level validation from the engine (zod issue codes plus profile reference codes), translated; units shown next to every number.
- **Referential integrity:** removing a board, edge band or hardware item that the construction standards use is blocked, with the reason; removing a board that projects choose for a cabinet asks first and names the projects. Renaming a code updates the construction standards that use it.
- **Live impact:** while a draft is open, a panel shows the production cost, net price and total of a chosen project with the published version and with the draft, and the difference.
- **Versions:** a list of published versions; any version opens read-only; a version (or the draft) can be compared with the version before it, as a list of field-level changes.
- **Import and export** of a profile as JSON. An import is validated by the engine and becomes the draft; problems are listed in the interface language.
- **Published profile everywhere:** projects, quotes, drawing intake and the 3D colours use the published version instead of the bundled sample; the sidebar footer shows the profile's name and version (and "sample data, uncalibrated" only while the sample is in use). A stored quote shows board colours from the profile version it was priced with.
- **Engine:** coded issues for profile references and duplicate codes, `validateProfile`, `diffProfiles` and `profileReferences`, with tests.

## Non-goals

- Several profiles per installation, or switching between workshops: one workshop, one profile, many versions.
- Undo inside the profile editor (the draft can be discarded instead), and concurrent editing.
- Deleting or editing a published version; "rolling back" is done by publishing an older version's content again (import its export).
- Editing designs of projects that use a removed board: the project's checks report it.
- Live currency rates: conversion rates stay explicit, versioned numbers.
- Supplier price-list import (knowledge base, change 12).

## Capabilities

### New Capabilities
- `profile-management`: stored drafts and immutable versions of the company profile, the profile editor, live impact, version history and comparison, import and export.

### Modified Capabilities
- `company-profile`: profile reference problems carry codes; codes must be unique within a list; profiles can be compared field by field.
- `app-shell`: the interface uses the published profile; the sidebar footer shows it.

## Impact

- `packages/engine`: `normalize.ts` (coded reference issues, duplicate codes), new `profile-tools.ts` (`validateProfile`, `diffProfiles`, `profileReferences`), tests.
- `apps/desktop/src-tauri`: migration 2 (`profile_versions`, `profile_draft`), profile commands, an export command that writes into the Downloads folder, cargo tests.
- `apps/desktop/src`: profile store in the platform layer (Tauri and browser, vitest), profile context replacing the `sampleSwissWorkshop` import, Company profile screen rebuilt as the editor, shadcn Checkbox, translations in en, fr, de, it.
- `docs/ROADMAP.md`: row `add-profile-management` marked Done.
