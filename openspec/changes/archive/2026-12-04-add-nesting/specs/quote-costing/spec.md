# Spec Delta

## MODIFIED Requirements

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
