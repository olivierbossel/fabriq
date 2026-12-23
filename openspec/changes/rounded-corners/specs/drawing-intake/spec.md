## ADDED Requirements

### Requirement: Rounded corners in drawings
The intake schema and prompt SHALL describe rounded corners seen from the front and from above, and the reading rules SHALL tell the model to give them only when drawn round, with the radius written or estimated (estimated radii listed as uncertain) and the method only when a note says it. Corners that cannot be built SHALL be sent back for repair with a hint.

#### Scenario: Bottom corners on a plinth
- **WHEN** the model proposes rounded bottom corners on a cabinet with a plinth
- **THEN** the problem names `cabinets.0.corners.bottomLeft` and the hint says the cabinet stands on its sides or on feet
