## ADDED Requirements

### Requirement: Parts of the compartment tree
The engine SHALL derive parts and hardware from the compartment tree:
- a divider for each split whose children are side by side or stacked, unless the split has no divider;
- shelves per element (fixed, adjustable with shelf pins, half depth, glass shelves from the glass board), pull-out shelves with slides, rails with their fittings, drawers with fronts, boxes and slides (inner drawers behind a front without their own front);
- one front per fronted compartment covering every slot below it: doors with hinges by height (glass or wide hinges when asked), a fixed panel with clips, a lift-up or drop-down flap with its stay, glass fronts from the glass board;
- per-niche backs, a top with overhangs, a plinth or feet, fillers, and both faces of a double-sided cabinet edged.
Part paths SHALL use the ids of the tree (cabinet/column/compartment/element). A fitting the profile does not set SHALL be left out of the hardware and reported.

#### Scenario: Glass shelf
- **WHEN** a leaf has one glass shelf and the profile has a glass board
- **THEN** the parts list has one `glass_shelf` part from the glass board, without edge banding

#### Scenario: Door spanning two slots
- **WHEN** a height split of two leaves carries one left-hinged front
- **THEN** one door covers both slots and gets the hinge count for its full height

#### Scenario: Migrated design unchanged
- **WHEN** any version 1 design is derived before and after migration (seeded property test)
- **THEN** parts, hardware, messages and layout are equal
