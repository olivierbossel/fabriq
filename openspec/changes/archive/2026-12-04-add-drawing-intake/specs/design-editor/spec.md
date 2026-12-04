# Spec Delta

## ADDED Requirements

### Requirement: Guessed values marked
The design editor SHALL be able to mark values as guessed, given as design paths. A marked field, and the column or section containing it, SHALL be visibly marked with text as well as a line style, without the colours reserved for engine messages. Editing a marked value or confirming it SHALL remove its mark.

#### Scenario: Guessed depth
- **WHEN** the editor shows a proposal whose path `cabinets.0.depth` is marked as guessed
- **THEN** the depth field carries a "guess" tag and a dashed border

#### Scenario: Mark removed by editing
- **WHEN** the user types a new depth into the marked field
- **THEN** the mark disappears and the count of values to check decreases by one
