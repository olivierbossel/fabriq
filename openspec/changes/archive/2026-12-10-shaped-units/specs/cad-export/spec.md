## ADDED Requirements

### Requirement: Shaped pieces in CAD files
STEP files SHALL describe each shaped piece as a closed solid of its true shape, glTF files SHALL contain its true mesh and still pass the Khronos validator, and a face-cut part's DXF SHALL draw its true outline at size; a bevelled part's DXF SHALL draw its blank and name its cuts in text.

#### Scenario: Sloped back in DXF
- **WHEN** the DXF of a sloped unit's back is exported
- **THEN** its outline is a trapezoid with the back's length, width and short side
