## ADDED Requirements

### Requirement: Corner units and angled ends in CAD files
STEP and glTF files SHALL carry the true solids of corner units and angled ends, and DXF files their face-cut outlines.

#### Scenario: Angled shelf in DXF
- **WHEN** the DXF of a shelf next to a 45° end is exported
- **THEN** its outline is a trapezoid at size
