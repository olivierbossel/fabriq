## MODIFIED Requirements

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL show the engine's live build of its design (parts, layout and cutting plan, without cost or price) as a canvas and an inspector:
- the canvas shows a 2D | 3D | Sheets switch: in 2D, a front elevation drawn from the resolved design, one cabinet at a time, with a choice of cabinet when the design has several; in 3D, every cabinet of the design from the engine's part layout; in Sheets, the cutting plan of every board;
- the inspector shows the project's name, customer and dimensions, then tabs with counts: Parts (the boards in use and the parts list, with checks flagged on the affected parts), Checks (the engine's messages) and Similar (similar past jobs);
- at the foot of the inspector, one line with the build's figures: pieces, sheets and metres of edge banding, and the engine version.

The Edit button of the top bar SHALL switch the screen to the design editor's workspace and back.

The project screen SHALL NOT show a price, a market, a sales channel or a quote anywhere: top bar, canvas, inspector, menus or dialogs.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation, the 3D view or the sheets. A design the engine rejects SHALL NOT break the screen.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time
- **THEN** the Projects section lists the sample project, and opening it shows its parts list and build figures computed by the engine, and no price

#### Scenario: Part highlighted in the drawing
- **WHEN** the user points at or focuses the drawer-front line
- **THEN** the drawer fronts are highlighted in the elevation

#### Scenario: Several cabinets
- **WHEN** a design has two cabinets and the user chooses the second on the canvas
- **THEN** the elevation draws the second cabinet, and the parts list still lists the parts of both

#### Scenario: Switching to 3D
- **WHEN** the user chooses 3D on the canvas
- **THEN** the canvas shows the 3D view of every cabinet, and choosing 2D brings back the elevation

#### Scenario: Checks tab
- **WHEN** the design has two warnings
- **THEN** the Checks tab shows the count 2 and lists both messages with the part they concern

#### Scenario: Switching to Sheets
- **WHEN** the user chooses Sheets on the canvas
- **THEN** the canvas shows the cutting plan of every board, and the choice is kept the next time a project opens

#### Scenario: Edit mode
- **WHEN** the user presses Edit
- **THEN** the editor workspace takes the place of the canvas and inspector, and pressing Edit or Done again brings them back
