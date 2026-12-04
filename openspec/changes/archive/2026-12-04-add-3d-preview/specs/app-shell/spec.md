# Spec Delta

## MODIFIED Requirements

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL show the engine's live result for its design:
- a drawing sheet with a 2D | 3D switch: in 2D, a front elevation drawn from the resolved design, one cabinet at a time, with a choice of cabinet when the design has several; in 3D, every cabinet of the design from the engine's part layout;
- the boards in use and the parts list, with checks flagged on the affected parts;
- production cost, net price, VAT and total for a selectable market and sales channel.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation or the 3D view. A design the engine rejects SHALL NOT break the screen.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time
- **THEN** the Projects section lists the sample project, and opening it shows its parts list and a price computed by the engine

#### Scenario: Part highlighted in the drawing
- **WHEN** the user points at or focuses the drawer-front line
- **THEN** the drawer fronts are highlighted in the elevation

#### Scenario: Several cabinets
- **WHEN** a design has two cabinets and the user chooses the second in the drawing sheet
- **THEN** the elevation draws the second cabinet, and the parts list still lists the parts of both

#### Scenario: Switching to 3D
- **WHEN** the user chooses 3D on the drawing sheet
- **THEN** the sheet shows the 3D view of every cabinet, and choosing 2D brings back the elevation
