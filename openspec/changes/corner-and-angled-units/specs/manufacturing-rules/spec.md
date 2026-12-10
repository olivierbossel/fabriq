## ADDED Requirements

### Requirement: Checks of corner units and angled ends
The engine SHALL refuse with blocking messages: a leg or blind width too small for its fronts or hardware, an end angle outside 15° to 75°, a corner unit or angled end together with a sloped top or column sizes, and corner doors when the profile has no corner hinge.

#### Scenario: Angle out of range
- **WHEN** a unit's end angle is 80°
- **THEN** a blocking message gives the allowed range
