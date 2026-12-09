## ADDED Requirements

### Requirement: Shelf styling
Present mode SHALL be able to dress open shelves with decor: books of several heights and spine colours, standing or stacked; ceramics and vases; a small plant (at most one per piece of furniture, two from eight open bays); lidded boxes. The decor SHALL be generated from a seed derived from the compartment's design path, so the same design always gives the same decor. Every object SHALL stay inside the niche with clearances to the sides, the shelf above and the front. Niches covered by a front, niches with drawers, a rail or a pull-out shelf, glass shelves and very small niches SHALL stay empty. A switch in the Room tab SHALL turn styling on or off; it SHALL be on by default and saved with the scene. Styling SHALL NOT change the design, the parts, the exports or the client sheet's front elevation.

#### Scenario: Same design, same decor
- **WHEN** the decor is generated twice for the same niches
- **THEN** both results are identical

#### Scenario: Decor fits the niche
- **WHEN** decor is generated for any niche size
- **THEN** every object lies inside the niche, at least the side clearance from its sides and below the shelf above with the top clearance

#### Scenario: Styling off
- **WHEN** the user turns styling off
- **THEN** the shelves show empty in the viewport and in renders, and the design is unchanged

### Requirement: Room details by type
The room presets SHALL carry modest details built in code:
- kitchen: a worktop with a backsplash, a sink and a hob, and a few utensils;
- living room: a rug, a sofa with seat, back and arm proportions of a real sofa, and a side table;
- bedroom: a bed with a fitted sheet, a duvet folded back, a throw and pillows.

#### Scenario: Kitchen details
- **WHEN** the kitchen preset is shown with props
- **THEN** the counter has a backsplash, a sink, a hob and utensils on the worktop

### Requirement: Plausible plants
Plants SHALL have many leaves of varied size, shape and orientation, on stems that branch from a pot filled with soil. A floor plant standing beside the furniture SHALL NOT reach into it.

#### Scenario: Plant from a seed
- **WHEN** a plant is built twice with the same seed
- **THEN** it has the same leaves

### Requirement: Plausible hardboard
Raw hardboard SHALL be rendered with a linear albedo between 0.35 and 0.45, keeping the hue of the board's colour. The board's colour in the profile SHALL stay unchanged.

#### Scenario: A dark hardboard colour
- **WHEN** a raw hardboard has the colour #8a6a4c
- **THEN** its render material has a linear luminance between 0.35 and 0.45 and a brown hue
