## ADDED Requirements

### Requirement: A front that cannot open
In Present, a front the user asks open (a click in the scene, a drag, a switch of the Custom list) that cannot open at all, even with every other front out of its way, SHALL NOT move and SHALL NOT be added to the list: the cursor SHALL show no-go over it, a toast SHALL name the front with its column and say why ("The door in front of it can't open far enough." or "Something is in its way, even with the other fronts shut: the carcass, a wall or a room object."), and its row in Custom SHALL show "Can't open" with the reason in an InfoTip until the fronts change, in the four interface languages.

#### Scenario: An inner drawer whose doors meet the sofa
- **WHEN** the doors in front of an inner drawer cannot open past a room object and the user clicks the drawer
- **THEN** nothing moves, the toast says the door in front of it can't open far enough, and the drawer's row shows "Can't open"

#### Scenario: Switched on in the list
- **WHEN** the user switches on a front that cannot open
- **THEN** the switch stays off, the row shows "Can't open" and the toast explains why
