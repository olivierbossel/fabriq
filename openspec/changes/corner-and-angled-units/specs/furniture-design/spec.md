## ADDED Requirements

### Requirement: Corner units and angled ends
A cabinet SHALL be able to be an L-shaped corner unit (`corner: { kind: "l", leg: { width, depth } }`), a blind corner unit (`corner: { kind: "blind", side, blind }`) and to have angled end panels in plan (`end: { left?: { angle }, right?: { angle } }`, 15° to 75°). The fields SHALL be optional with no schema version change, and a design without them SHALL derive exactly as before (property tests against a frozen engine).

#### Scenario: L unit
- **WHEN** a 1200 mm wide cabinet has an L leg 900 mm wide and 600 mm deep
- **THEN** it derives two legs meeting at a corner post

#### Scenario: Older design
- **WHEN** a design saved before corner units is derived
- **THEN** its parts, layout, machining and messages are those of the previous engine
