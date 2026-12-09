## MODIFIED Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer the editor workspace as its Design step (⌘2), replacing the work area:
- a left column showing the cabinet menu (cabinet choice; dimensions; top; base; options; colours; handles; add cabinet from a template) when the cabinet is selected, and the inspector of the selection otherwise, with a back arrow, an information tip and delete;
- the 2D front elevation of the selected cabinet as the editing surface, with tabs Interior, Fronts and Back that filter what is shown and what a click on a niche adds;
- the live 3D preview of the design, or the parts list, with the checks;
- undo and redo buttons.

The panes SHALL be resizable and collapsible and SHALL keep their sizes; 2, 3 and 0 SHALL show the 2D view only, the 3D view only or both. When the workspace is narrower than about 980 px (a window of about 1260 px or less) the 2D and 3D views SHALL take turns in the middle pane with a switch. Choices among a few kinds (door kind, overlay or inset, runners, base, rail kind, top, back, width policy) SHALL be picture cards, not selects. Templates SHALL be wardrobe, bookcase, TV unit, desk, sideboard and free-form. The selection SHALL be movable by keyboard (Esc to the parent, ↵ to the first child, ← and → between elements of the same level) and the selected niche SHALL take additions by key (shelf, glass shelf, door, drawer, rail, dividers, cut-out, back), each one undo step.

#### Scenario: Opening the editor
- **WHEN** the user presses ⌘2 on the sample project
- **THEN** the cabinet menu, the elevation with the Interior tab and the 3D preview are shown side by side, and ⌘4 brings back the Build step

#### Scenario: Adding a column
- **WHEN** the user presses "+" on the second upright of a cabinet with two columns
- **THEN** the cabinet has three columns and the elevation shows three columns

#### Scenario: Changing a section to drawers
- **WHEN** the user clicks an empty niche and chooses 3 drawers
- **THEN** the niche gets 3 drawers, and the parts list shows 3 drawer fronts for it

#### Scenario: Front board from the profile
- **WHEN** the user opens the front colour of a door
- **THEN** the picker lists every board of the company profile grouped by kind, each with its decor chip, and choosing one changes the front colour in 2D and 3D

#### Scenario: Last element kept
- **WHEN** a cabinet has a single column
- **THEN** that column cannot be deleted

#### Scenario: Lift-up door
- **WHEN** the user picks the lift-up card for a front
- **THEN** the elevation draws one flap opening upwards and the parts list has a flap instead of doors

#### Scenario: Cabinet from a template
- **WHEN** the user adds a cabinet from the TV unit template
- **THEN** a second cabinet with the template's columns, flaps and cable cut-out is added and selected

#### Scenario: Narrow window
- **WHEN** the window is 960 px wide
- **THEN** the elevation fills the middle pane and a 2D | 3D switch shows the 3D preview in its place

#### Scenario: Door by key
- **WHEN** a niche is selected and the user presses D
- **THEN** the niche gets a door, the Fronts tab is shown and the door is selected
