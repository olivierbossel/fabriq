# Proposal

## Why

The whole product depends on one deterministic step: turning a furniture description into the exact list of parts a workshop must cut, band, drill and assemble. Loic needs exactly this, a parts list to calculate quotes from. A scanned drawing is only useful once this step exists, and the price and the 3D model are derived from it. It has to be company-agnostic: the same description gives a different parts list depending on how a workshop builds, so every construction choice must come from the company profile, never from code.

## What Changes

- **Furniture description schema**, versioned: cabinets with overall dimensions, columns left to right, and sections bottom to top. A section is open, has a door (left, right or double), or has stacked drawers, with optional adjustable shelves. Omitted widths and heights are shared equally. The same schema is the target for AI drawing intake later.
- **Company profile schema**, versioned:
  - machines with hourly rates, capacity limits and time factors;
  - boards (sheet size, thickness, price, waste, grain, density);
  - edge bands;
  - hardware (hinges, slides, shelf pins, connectors, feet, handles);
  - construction standards (back type, base type, door gap, shelf clearances, hinge table, drawer deductions, max shelf span, max door width);
  - pricing settings and markets, used by the costing change.
- **Parts derivation:** description + profile → parts list. Each part has a name, role, board, length × width × thickness, quantity, grain direction, edge banding per side and machining operation counts. A hardware list is derived alongside.
- **Manufacturing rules:** coded messages at three levels (info, warning, blocking) with parameters and the affected part. Derived from the profile (sheet and machine limits, minimum sizes, shelf span, door width, hinge table, drawer fit, slide fit) and from the description (dimensions that don't add up, non-positive sizes).
- A sample Swiss workshop profile, with placeholder values clearly marked, for tests and demos.

## Non-goals

- Prices and costs: see `add-quote-costing`.
- Non-rectangular furniture (sloped ceilings, under-stairs, corner units), drawer-box variants per slide brand, sliding doors, lift-up doors.
- Persistence, UI and AI. The engine stays a pure library.
- Detailed drilling coordinates for CNC. Only operation counts in this change; coordinates come with the machine export change.

## Capabilities

### New Capabilities
- `furniture-design`: the structured furniture description, its validation and the space-sharing rules for omitted dimensions.
- `company-profile`: the versioned description of a workshop (machines, materials, hardware, construction standards, pricing settings) and its validation.
- `parts-derivation`: producing the parts list and hardware list from a design and a profile, deterministically.
- `manufacturing-rules`: the coded, levelled validation messages that say whether and how a design can be manufactured by a given workshop.

### Modified Capabilities
_None._

## Impact

- `packages/engine`: new modules (design, profile, derive, rules, sample profile) and a public API `deriveParts(design, profile)`.
- Depends on `setup-foundation` (zod, vitest).
- Draft files `packages/engine/src/design.ts` and `profile.ts` already exist and will be completed under this change.
