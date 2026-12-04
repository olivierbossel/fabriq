# quote-costing Specification

## Purpose
Computes what a piece of furniture really costs a given workshop to produce, line by line and traceable to the parts that cause each cost.

## Requirements

### Requirement: Board material cost
For each board used, the cost SHALL depend on the profile's material mode.

In **area** mode (the default):
- net part area × (1 + waste factor) × (sheet price ÷ sheet area), when the board is not flagged for whole-sheet charging;
- the estimated sheet count × sheet price, when it is flagged.

The estimated sheet count SHALL be the area including waste divided by the usable sheet area (after trim), rounded up.

In **optimised** mode, from the cutting plan of the parts:
- the plan's sheet count × sheet price, when the board is flagged for whole-sheet charging;
- otherwise (plan's sheet count × sheet area − reusable offcut area × offcut credit rate) × (sheet price ÷ sheet area).

Pieces the plan could not place SHALL count one sheet each. While the plan is not available, the line SHALL use the area-mode formula and be marked as estimated. Every material line SHALL report the net area, the sheet count and the usage; optimised lines also the offcut area.

#### Scenario: Area-based board cost
- **WHEN** the net area of parts in board B is 2.0 m², its waste factor 0.15, its sheet 2.8 × 2.07 m priced 75.00, in area mode
- **THEN** the material line for B is 2.0 × 1.15 × 75.00 / 5.796 = 29.76 (rounded to 0.01)

#### Scenario: Whole-sheet charging
- **WHEN** a board flagged for whole-sheet charging has 0.6 m² of parts including waste, in area mode
- **THEN** the line charges 1 sheet at the full sheet price

#### Scenario: Whole sheets from the plan
- **WHEN** in optimised mode the plan puts five 1388 × 1023 mm pieces of a whole-sheet board priced 75.00 on 2 sheets
- **THEN** the line charges 2 sheets, 150.00

#### Scenario: Offcut credit
- **WHEN** in optimised mode a board charged by area uses 2 sheets of 5.796 m² and leaves 2.0 m² of reusable offcuts, with a credit rate of 50 %
- **THEN** the line charges 2 × 5.796 − 0.5 × 2.0 = 10.592 m² at the sheet price ÷ 5.796

#### Scenario: Plan not computed yet
- **WHEN** in optimised mode the cost is computed before the plan is available
- **THEN** the line uses the area-mode formula and is marked as estimated

### Requirement: Edge banding cost
For each edge band, the cost SHALL be the total banded length in metres × the price per metre. The line SHALL also report the number of banded edges, used for machine time.

#### Scenario: Edge banding metres
- **WHEN** parts carry 12.4 m of a band priced 0.90 per metre
- **THEN** the edge banding line is 11.16 with 12.4 m reported

### Requirement: Machine time cost
For each machine, time SHALL be computed from its time factors applied to quantities that depend on its kind:
- **panel saw:** per part, and per metre of cut length (part length + width per part);
- **edge bander:** per banded edge, and per metre banded;
- **CNC / drill:** per part with operations, and per operation (holes, hinge cups, grooves);
- **assembly:** per part, plus the mounting time of the hardware.

Cost SHALL be minutes ÷ 60 × hourly rate. Lines SHALL report the minutes.

#### Scenario: Saw time
- **WHEN** 10 parts with a total length + width of 15 m go through a saw with 0.5 min per part, 0.2 min per metre and 90 per hour
- **THEN** the saw line reports 8 minutes and costs 12.00

### Requirement: Hardware and fixed costs
Hardware lines SHALL be unit price × quantity per item. Fixed lines SHALL add the per-order cost once and the per-cabinet cost once per cabinet.

#### Scenario: Two cabinets
- **WHEN** a design has 2 cabinets, per-order cost 40 and per-cabinet cost 15
- **THEN** the fixed lines total 70

### Requirement: Traceability
Every cost line SHALL state its category, label, quantity, unit, unit cost, total, and the identifiers of the parts or hardware items it comes from. The total cost SHALL equal the sum of the line totals.

#### Scenario: Line references parts
- **WHEN** a material line is produced for board B
- **THEN** it lists the ids of all parts made from B

### Requirement: Weight estimate
The quote SHALL include a weight in kg: the sum over parts of area × thickness × board density, rounded to 0.1 kg.

#### Scenario: Weight of one panel
- **WHEN** a single 1000×500×19 mm part has density 650 kg/m³
- **THEN** the weight is 6.2 kg
