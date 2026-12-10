## ADDED Requirements

### Requirement: Column heights and depths in intake
The intake prompt SHALL describe a column's optional outside `height` and `depth`, to give only when that column is visibly lower or shallower than the rest of the cabinet, and SHALL say that the cabinet's height and depth are those of its tallest and deepest column. An answer with a column larger than its cabinet SHALL go back to the model as a problem at that column's `height` or `depth` path with a hint, and guessed column sizes SHALL be marked on the migrated design.

#### Scenario: Lower column read from a drawing
- **WHEN** the model answers with a second column 600 mm high in an 800 mm sideboard and marks its height as guessed
- **THEN** the proposal's second column is 600 mm high and its height is marked as guessed

#### Scenario: Column taller than its cabinet
- **WHEN** the model gives a column a height of 950 mm in an 800 mm cabinet
- **THEN** the repair request names `cabinets.0.columns.1.height` with `column_exceeds_cabinet` and explains that column sizes are outside sizes at most the cabinet's
