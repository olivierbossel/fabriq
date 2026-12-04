# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Sample project preview`
- TO: `### Requirement: Project preview`

## MODIFIED Requirements

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL show the engine's live result for its design:
- a front elevation drawn from the resolved design;
- the boards in use and the parts list, with checks flagged on the affected parts;
- production cost, net price, VAT and total for a selectable market and sales channel.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time
- **THEN** the Projects section lists the sample project, and opening it shows its parts list and a price computed by the engine

#### Scenario: Part highlighted in the drawing
- **WHEN** the user points at or focuses the drawer-front line
- **THEN** the drawer fronts are highlighted in the elevation
