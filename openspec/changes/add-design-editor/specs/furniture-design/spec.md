# Spec Delta

## ADDED Requirements

### Requirement: Coded validation issues
Each validation issue of a design SHALL carry the path of the faulty value, an English message, a code and parameters, so that interfaces can translate it. Codes SHALL include the schema's own (`invalid_type` with `expected`, `too_small` with `minimum` and `inclusive`) and the design checks `door_required`, `drawers_required`, `duplicate_id`, `unknown_board` and `unsupported_version`.

#### Scenario: Drawer count missing
- **WHEN** a section of kind `drawers` has no drawer count
- **THEN** validation fails with an issue at `cabinets.0.columns.0.sections.0.drawers` with code `drawers_required`

#### Scenario: Negative column width
- **WHEN** a column width is −10
- **THEN** the issue has code `too_small` with minimum 0, not inclusive

#### Scenario: Unknown board
- **WHEN** the second cabinet's front board is not in the company profile
- **THEN** the engine reports an issue at `cabinets.1.frontBoardId` with code `unknown_board` and the board id
