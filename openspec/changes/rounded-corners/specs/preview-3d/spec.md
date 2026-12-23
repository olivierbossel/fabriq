## ADDED Requirements

### Requirement: Curved pieces in 3D
The 3D view, renders and thumbnails SHALL draw pieces with a non-convex outline (corner blocks, kerf-bent strips, rounded backs and tops) as their true extruded shape, smooth along the arcs.

#### Scenario: Console
- **WHEN** a console has kerf-bent top corners
- **THEN** the 3D view shows the top bending down into the sides
