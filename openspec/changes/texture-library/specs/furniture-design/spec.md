## ADDED Requirements

### Requirement: Finish textures
A finish SHALL name a texture by a built-in id (`oak`, `walnut`) or a library id (`tex_` and 12 hexadecimal digits), and MAY set a rotation of 0 or 90 degrees and a scale between 0.1 and 10. A finish set at a level of the design SHALL apply to the parts whose board that level chose, over the board's own finish; when the design names another texture, the board's rotation and scale SHALL NOT carry over.

#### Scenario: Rotation
- **WHEN** a finish sets rotation 45
- **THEN** the design is refused

#### Scenario: Board finish under a design finish
- **WHEN** a board has roughness 0.5 and a texture, and a shelf sets another texture on the same board
- **THEN** the shelf shows the other texture with roughness 0.5
