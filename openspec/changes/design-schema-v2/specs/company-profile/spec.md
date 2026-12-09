## ADDED Requirements

### Requirement: Glass, fittings and limits
The company profile SHALL allow boards of kind glass and an optional board finish (texture, roughness, tint), a runner type on slides, and in the construction an optional glass board, optional fittings (rail, fold-down rail, pull-out rail, lift-up stay, drop-down stay, push latch, glass hinge, wide hinge, panel clip) and limits for glass, flaps, overhangs and cut-outs with defaults. A stored profile without these fields SHALL stay valid. Fittings and the glass board SHALL be checked for referential integrity like other references.

#### Scenario: Older profile
- **WHEN** a profile saved before this change is loaded
- **THEN** it validates, with default limits and no fittings

#### Scenario: Fitting reference
- **WHEN** the push latch fitting names a hardware item that does not exist
- **THEN** validation fails with code `unknown_hardware` at `construction.fittings.pushLatch`
