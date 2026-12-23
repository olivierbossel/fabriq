## ADDED Requirements

### Requirement: Curves in the cut list
The cut list SHALL name the bends of kerf-bent parts (radius, kerfs, spacing, depth), the radius of corner blocks and bent shells, and the rounded corners of parts; blocks and shells SHALL not be on the cutting plan's sheets.

#### Scenario: Kerf-bent console
- **WHEN** the cut list of a kerf-bent console is exported
- **THEN** the strip's row says "2 bends R100, 19 kerfs each"
