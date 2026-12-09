## ADDED Requirements

### Requirement: Rules of the version 2 elements
The engine SHALL check, with coded messages:
- glass parts larger or smaller than the profile limits (`glass_too_large`, `glass_too_small`, blocking) and glass without a glass board (`no_glass_board`, blocking);
- flaps smaller than the minimum (`flap_too_small`, blocking) or larger than the maximum (`flap_too_large`, warning), and a lift-up door rising above the cabinet (`lift_up_above_cabinet`, info);
- cut-outs closer to an edge than the profile distance (`cutout_too_close`, warning; blocking when the cut-out leaves the panel) and cut-outs on a panel that does not exist (`cutout_no_panel`, warning);
- top overhangs above the profile maximum (`overhang_exceeded`, warning);
- compartments without a back (`no_back_stability`, info);
- fittings the profile does not set (`fitting_not_set`, info).

#### Scenario: Glass door too tall
- **WHEN** a glass door is 1200 mm tall and the profile allows 1000 mm
- **THEN** a blocking `glass_too_large` message names the door

#### Scenario: Cut-out near the edge
- **WHEN** a cable cut-out on a back is 10 mm from its edge and the profile asks for 30 mm
- **THEN** a `cutout_too_close` warning names the cut-out
