## MODIFIED Requirements

### Requirement: Profile editor
The Company profile section SHALL edit every field of the profile schema: workshop identity (code and name), contact (street, building number, postal code, town, country, phone, e-mail, website, VAT number), payment (IBAN or QR-IBAN, reference with an ordinary IBAN) and documents (quote validity in days, QR-bill on quotes, conditions text in English, French, German and Italian); machines (code, name, kind, hourly rate, part length and width limits, time per part, per metre and per operation, the kerf of panel saws, and the program format of CNC and drilling machines); boards (code, name, kind, supplier reference, decor colour with a colour picker, thickness, sheet length and width, trim, sheet price, waste factor, whole-sheet charging, grain, density); edge bands (code, name, thickness, price per metre); hardware (code, name, kind, supplier reference, unit price, mounting time, slide length, slide mounting holes and their height, handle hole spacing); construction standards (boards and edge bands per use, back type and groove settings, base type and height, door gap, adjustable shelf settings, maximum shelf span and door width, hinge table, hinge, shelf pin, connector and connectors per joint, foot, handle, drawer deductions and drawer-bottom groove offset); machining (shelf pins, hinge cups and plates, connectors and dowels, screw and handle holes, front fixing, groove clearance, DXF layer name templates); pricing (cost currency, fixed costs per order and per cabinet, sales channels with their coefficients, and board material: the material mode, the offcut credit in percent and the minimum offcut length and width); markets (code, name, currency, conversion rate from the cost currency, VAT rate, rounding step). Lists SHALL offer add, duplicate and remove. Every number SHALL show its unit. Problems SHALL be shown under the field concerned, in the interface language, from the engine's validation codes.

#### Scenario: Field problem in the interface language
- **WHEN** the interface is in French and the user enters a negative sheet price
- **THEN** the field shows the French message for a value below its minimum

#### Scenario: Duplicate code
- **WHEN** the user duplicates a board
- **THEN** the copy gets a new free code, and entering the code of another board marks the field as a duplicate

#### Scenario: Board colour
- **WHEN** the user picks a new colour for a board and publishes
- **THEN** the board's chips, drawn fronts and 3D faces take the new colour

#### Scenario: Invalid IBAN
- **WHEN** the user enters an IBAN with a wrong check digit in the Workshop section
- **THEN** the IBAN field says the account number is not valid and the draft cannot be published

#### Scenario: Optimised sheets
- **WHEN** the user switches board material to optimised sheets in Pricing and publishes
- **THEN** the material lines of the projects come from their cutting plans

#### Scenario: Slide mounting holes
- **WHEN** the user enters "37, 165, 293" as the mounting holes of a 350 mm slide and publishes
- **THEN** the side's slide holes of drawers with that slide are placed 37, 165 and 293 mm from the carcass front
