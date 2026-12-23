## ADDED Requirements

### Requirement: Parts of rounded corners
The boards that meet in a rounded corner SHALL stop where the curve starts. A block corner SHALL add a corner block as deep as the cabinet, a bent corner a bent shell as long as the bend; neither SHALL be nested on sheets. Boards joined by kerf-bent corners SHALL be one flat part as long as their straight parts plus the bends on the neutral axis, with its bends (position, length, kerfs, spacing, depth). The back SHALL follow corners round inside. Joints at the curves SHALL not be drilled and an info message SHALL say how many.

#### Scenario: Kerf-bent console
- **WHEN** a 1000 × 800 console with 19 mm boards has both top corners kerf-bent at radius 100
- **THEN** the top and both sides are one part about 2484 mm long with two bends at 700 mm and 1642 mm
