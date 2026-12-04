# Proposal

## Why

The first market is Switzerland, where workshops work in French, German and Italian, and the shell was English only. Text for engine codes was already kept out of the engine (codes and parameters only), so the interface can be translated without touching calculations.

## What Changes

- Interface text moves into one dictionary per language: English (reference), French, German, Italian. A missing key in any language fails the type check.
- Engine message codes, part roles and short flags are translated through the same dictionaries.
- Settings gets a Language picker. The choice is saved; on first start the system language is used when supported, otherwise English.
- Lengths, areas, percentages and times use the interface language's number style. Prices keep the market's number style, so a price reads as the customer will see it.
- The development port moves from 1420 to 1520 (Vite HMR 1521) so the app starts next to other Vite projects that use Vite's Tauri default.

## Non-goals

- Translating data: project names, customer names, profile names, board decors, market and channel codes.
- Right-to-left languages, per-user translation files, translation tooling.
- Translating generated documents (quote PDF): that comes with the export change, which will reuse these dictionaries.

## Capabilities

### New Capabilities
_None._

### Modified Capabilities
- `app-shell`: adds interface language selection and localised number display.

## Impact

- `apps/desktop/src/i18n/`: dictionaries and `I18nProvider` / `useI18n`.
- All components read text from `useI18n().t`; `lib/labels.ts` keeps only `messageText`.
- `lib/format.ts`: `mm`, `area`, `percent` take a locale.
- `vite.config.ts`, `tauri.conf.json`, README: port 1520.
