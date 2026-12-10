## ADDED Requirements

### Requirement: Column size shortcuts
In the Design step, outside text fields, ⇧H SHALL select the column of the selection and focus its Height field, ⇧D its Depth field, ⇧E SHALL give that column the cabinet's height and depth, and ⇧↑ / ⇧↓ SHALL raise or lower its top by 10 mm. They SHALL be in the command palette and in the tooltips of their buttons and fields, without conflicting with any key active at the same time.

#### Scenario: Lowering a column from the keyboard
- **WHEN** a shelf of the middle column is selected and the user presses ⇧↓ three times
- **THEN** the middle column is 30 mm lower and the shelf stays selected
