## ADDED Requirements

### Requirement: Curved pieces in CAD and machine files
STEP and glTF SHALL export curved pieces as their solids; machining DXF SHALL draw rounded outlines and the kerfs of kerf-bent strips.

#### Scenario: Rounded worktop
- **WHEN** a worktop has rounded front corners
- **THEN** its DXF outline follows the arcs
