## ADDED Requirements

### Requirement: Angled cuts in the cut list
The cut list (CSV and Excel) SHALL have an Angled cuts column naming, for each part line, each cut's kind, angle, where it is and its short side; its length and width SHALL be the blank's. The parts list and the cutting plan PDF SHALL show the angle beside the part.

#### Scenario: Sloped top in the cut list
- **WHEN** the cut list of a unit whose top slopes at 7.1° is exported in English
- **THEN** the top's row says "Bevel 7.1°, both ends, short side …" in Angled cuts
