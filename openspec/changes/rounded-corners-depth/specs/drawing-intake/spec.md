## ADDED Requirements

### Requirement: Curves drawn in the top and side views
The intake SHALL read cabinet corners drawn round in the top view and in the side view, apart from those of an overhanging top alone, and SHALL send back for repair those that cannot be built, with a hint.

#### Scenario: Curves that meet
- **WHEN** the model proposes two curves of different views at the same corner of the cabinet
- **THEN** the problem names the second one and the hint says to keep the one drawn most clearly
