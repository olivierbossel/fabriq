## MODIFIED Requirements

### Requirement: Part attributes
Each part SHALL state:
- identifier, cabinet, name and role (side, top, bottom, upright, fixed shelf, adjustable shelf, back, plinth, door, drawer front, drawer side, drawer front/back, drawer bottom);
- board, length, width and thickness in mm, and quantity;
- grain direction (along the length, or none);
- edge band per side (two long sides, two short sides, or none);
- counts of machining operations: holes, hinge cup holes, grooves.

The counts SHALL follow the rules used to place the operations (machining capability): connectors count their cam, bolt and dowel bores on both mating parts, including drawer box sides and ends; shelf-pin holes follow the shelves or the system-32 rows; slide holes come from the slide's mounting data; handle holes from the handle's hole spacing; drawer-front fixing holes exist only with a drawer box; plinth boards have none.

Identical parts within a cabinet SHALL be merged into one line with a quantity.

#### Scenario: Identical shelves merged
- **WHEN** a column contains 4 identical adjustable shelves
- **THEN** the parts list contains one adjustable-shelf line with quantity 4

#### Scenario: Counts equal the placed operations
- **WHEN** a cabinet with doors, drawers and adjustable shelves is derived and machined
- **THEN** every line's hole, hinge-cup and groove counts equal the operations placed on each of its pieces
