# @craft/engine

Deterministic furniture engine: turns a furniture **design** into the parts list, hardware list and manufacturing messages of one **workshop** (its company profile). Pure TypeScript, synchronous, `zod` as its only runtime dependency. The same code runs in the desktop UI, a future server and AI tool loops.

The AI proposes designs; this engine decides what gets built and priced.

## Pipeline

```
design (JSON) ──parseDesign──▶ normalize ──▶ derive ──▶ merge ──▶ rules ──▶ DeriveResult
profile ──parseProfile──────────┘
```

1. **normalize**: validates the design and the profile, checks every reference, and resolves omitted column widths and section heights (shared equally, 0.1 mm rounding, remainder on the last omitted element).
2. **derive**: applies the profile's construction standards: carcass (sides, top/bottom between the sides, uprights, fixed shelves), back (`inset`, `overlay`, `none`), base (`plinth`, `feet`, `none`), adjustable shelves, full-overlay doors and drawer fronts, drawer boxes with slide selection, and hardware.
3. **merge**: identical parts in a cabinet become one line with a quantity and the list of design paths they come from. Lines are numbered `P01`, `P02`... in a stable order.
4. **rules**: coded, levelled messages (`info`, `warning`, `blocking`). `manufacturable` is false when any message is blocking. Messages carry codes and parameters only; the UI translates them.

Invalid input (schema or reference errors) throws `EngineInputError` with `issues: {path, message}[]`. A valid but non-manufacturable design returns messages instead.

## Quick start

```ts
import { deriveParts, sampleSwissWorkshop } from "@craft/engine";

const result = deriveParts(
  {
    schemaVersion: 1,
    cabinets: [
      {
        id: "c1",
        name: "Hall cabinet",
        width: 1200, height: 900, depth: 450,
        columns: [
          { sections: [{ kind: "door", door: "left", shelves: 1 }] },
          { width: 500, sections: [{ kind: "drawers", drawers: 3 }] },
        ],
      },
    ],
  },
  sampleSwissWorkshop,
);

for (const p of result.parts) {
  console.log(p.id, p.role, `${p.quantity} × ${p.length} × ${p.width} × ${p.thickness}`, p.boardId);
}
console.log(result.hardware.map((h) => `${h.quantity} × ${h.hardwareId}`).join(", "));
console.log(result.manufacturable ? "manufacturable" : result.messages.filter((m) => m.level === "blocking"));
```

## API

| Export | Purpose |
|---|---|
| `deriveParts(design, profile)` | Full pipeline. Returns `{ engineVersion, profileId, profileVersion, cabinets, parts, hardware, messages, manufacturable }`. |
| `parseDesign(input)`, `parseProfile(input)` | Validation only. Throw `EngineInputError`. |
| `designJsonSchema()` | JSON Schema of the design, to constrain AI models and other producers. |
| `DesignSchema`, `CompanyProfileSchema` | zod schemas. |
| `sampleSwissWorkshop` | Sample profile. Every value is a placeholder to calibrate with a real workshop. |
| `hingeCount(profile, height)`, `selectSlide(profile, depth)` | Construction helpers used by the derivation. |

Units: lengths in mm, money in the profile's cost currency, times in minutes.

## Part conventions

- `length` is the main axis of the part: the grain direction when the board has one (height for sides, uprights and doors; width for tops, shelves and drawer fronts).
- `edges.length1` is the visible front edge of carcass parts. Fronts are banded on all four sides.
- `operations` counts holes, hinge cups and grooves per piece, for machine time.
