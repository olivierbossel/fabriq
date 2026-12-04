# Spec Delta

## MODIFIED Requirements

### Requirement: Immutable quote snapshot
A quote SHALL contain:
- the input design and the resolved design;
- parts, hardware, messages and cost lines;
- the cutting plan of the parts with its key (none while the plan is not computed; quotes stored before cutting plans existed have none);
- the price, market and channel;
- the profile id and version, the engine version, and the creation timestamp supplied by the caller.

Recomputing from the same design, profile version, engine version, market and channel SHALL give an identical quote, cutting plan included, apart from the timestamp.

#### Scenario: Reproduction
- **WHEN** a stored quote's design is re-quoted with the same profile version, market and channel
- **THEN** all amounts and the cutting plan are identical to the stored quote

#### Scenario: Plan supplied by the app
- **WHEN** the app supplies the cutting plan it computed outside the interface thread for the same parts
- **THEN** the quote is identical to the one the engine computes on its own

### Requirement: Price coherence
For a fixed profile, market and channel, with board material in area mode:
- increasing any overall dimension of a cabinet SHALL NOT lower the net price, as long as the design stays manufacturable and keeps the same structure;
- adding a shelf, door, drawer or column SHALL NOT lower the net price, when the existing elements keep their sizes (an added column widens the cabinet by its own width plus one upright).

With board material in optimised mode the quote prices the cutting plan, which is not monotone in the part sizes. Then:
- every cost line other than board material SHALL keep the properties above;
- a board's material SHALL never cost less than its net part area at the sheet price per m², and its sheet count SHALL never be below the area lower bound;
- on a fixed, seeded sample of cabinets grown by 1 to 300 mm in one dimension, sheet counts SHALL never drop and the net price SHALL never drop by more than the channel coefficient × the offcut credit rate × one sheet price per board.

#### Scenario: Wider is not cheaper
- **WHEN** a manufacturable cabinet's width increases by 1 to 300 mm, keeping the same structure, in area mode
- **THEN** the net price is greater than or equal to the original

#### Scenario: Adding a shelf
- **WHEN** an adjustable shelf is added to an open section, in area mode
- **THEN** the net price is greater than or equal to the original

#### Scenario: Larger part, better offcut
- **WHEN** in optimised mode a cabinet grows by 10 mm and its plan now leaves a reusable offcut that the smaller one did not
- **THEN** the net price may be lower, by no more than the coefficient × credit rate × one sheet price per board, and every other cost line is not lower
