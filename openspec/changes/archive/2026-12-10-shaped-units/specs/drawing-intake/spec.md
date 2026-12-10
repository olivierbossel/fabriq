## ADDED Requirements

### Requirement: Sloped tops in intake
The intake schema and its description SHALL include the sloped top (`slope: { low, height }` on a version 1 cabinet), and the repair loop SHALL treat a refused slope height as a problem at the slope's height path, with a hint giving the allowed range.

#### Scenario: Under the stairs
- **WHEN** a drawing shows a unit 2000 mm high on the right and 1400 mm on the left
- **THEN** the proposal has `slope: { low: "left", height: 1400 }` and derives a sloped unit
