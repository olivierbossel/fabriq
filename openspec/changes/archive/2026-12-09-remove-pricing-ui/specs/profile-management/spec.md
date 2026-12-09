## MODIFIED Requirements

### Requirement: Profile editor
The Company profile section SHALL edit every field of the profile schema: workshop identity (code and name), contact (street, building number, postal code, town, country, phone, e-mail, website, VAT number), payment (IBAN or QR-IBAN, reference with an ordinary IBAN) and documents (quote validity in days, QR-bill on quotes, conditions text in English, French, German and Italian); machines (code, name, kind, hourly rate, part length and width limits, time per part, per metre and per operation, the kerf of panel saws, and the program format of CNC and drilling machines); boards (code, name, kind, supplier reference, decor colour with a colour picker, thickness, sheet length and width, trim, sheet price, waste factor, whole-sheet charging, grain, density); edge bands (code, name, thickness, price per metre); hardware (code, name, kind, supplier reference, unit price, mounting time, slide length, slide mounting holes and their height, handle hole spacing); construction standards (boards and edge bands per use, back type and groove settings, base type and height, door gap, adjustable shelf settings, maximum shelf span and door width, hinge table, hinge, shelf pin, connector and connectors per joint, foot, handle, drawer deductions and drawer-bottom groove offset); machining (shelf pins, hinge cups and plates, connectors and dowels, screw and handle holes, front fixing, groove clearance, DXF layer name templates); pricing (cost currency, fixed costs per order and per cabinet, sales channels with their coefficients, and board material: the material mode, the offcut credit in percent and the minimum offcut length and width); markets (code, name, currency, conversion rate from the cost currency, VAT rate, rounding step). Lists SHALL offer add, duplicate and remove. Every number SHALL show its unit. Problems SHALL be shown under the field concerned, in the interface language, from the engine's validation codes.

While pricing is out of the interface, the editor SHALL NOT show the money and quote fields: the Pricing and Markets sections, the machines' hourly rate, the boards' sheet price and whole-sheet charging, the edge bands' price per metre, the hardware's unit price, and the Workshop section's payment and documents groups. Their values stay in the profile and in its versions, and a saved session on a hidden section opens Workshop.

#### Scenario: Field problem in the interface language
- **WHEN** the interface is in French and the user enters a negative sheet length
- **THEN** the field shows the French message for a value below its minimum

#### Scenario: Duplicate code
- **WHEN** the user duplicates a board
- **THEN** the copy gets a new free code, and entering the code of another board marks the field as a duplicate

#### Scenario: Board colour
- **WHEN** the user picks a new colour for a board and publishes
- **THEN** the board's chips, drawn fronts and 3D faces take the new colour

#### Scenario: Pricing fields hidden
- **WHEN** the user opens the Company profile
- **THEN** there is no Pricing or Markets section, no price or rate field, and no payment or documents group

#### Scenario: Slide mounting holes
- **WHEN** the user enters "37, 165, 293" as the mounting holes of a 350 mm slide and publishes
- **THEN** the side's slide holes of drawers with that slide are placed 37, 165 and 293 mm from the carcass front

### Requirement: Live impact of a draft
When pricing is in the interface, while a draft is open, the Company profile section SHALL show, for a chosen stored project and market, the production cost, net price and total including VAT computed by the engine with the published version and with the draft, and the difference. When the draft or the project cannot be priced, it SHALL say why instead. While pricing is out of the interface, the impact panel SHALL NOT be shown.

#### Scenario: Higher sheet price
- **WHEN** pricing is in the interface and the draft raises the price of the carcass board
- **THEN** the impact panel shows a higher production cost and total for the chosen project with the draft than with the published version

#### Scenario: Hidden without pricing
- **WHEN** pricing is out of the interface and a draft is open
- **THEN** the Company profile shows no impact panel
