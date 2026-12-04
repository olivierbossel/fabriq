# Spec Delta

## ADDED Requirements

### Requirement: Profile in use
Projects, quotes, drawing intake and the 3D view SHALL use the latest published version of the stored company profile, not a profile built into the interface. The sidebar footer SHALL show the profile's name and version, and SHALL say "sample data, uncalibrated" while the sample profile is in use. A stored quote SHALL show board names and colours from the profile version it was priced with when that version is stored.

#### Scenario: New version in use
- **WHEN** the user publishes version 2 with a higher hourly rate and opens a project
- **THEN** the project's live price uses version 2, a new quote records version 2, and the sidebar footer shows "profile v2"

#### Scenario: Sample flagged
- **WHEN** the sample profile is in use
- **THEN** the sidebar footer says "sample data, uncalibrated"
