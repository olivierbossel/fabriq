# quote-pricing Specification

## Purpose
Turns production cost into a coherent market price and records it as an immutable, reproducible quote.

## Requirements

### Requirement: Price computation
The engine SHALL compute:
- net price in cost currency = total cost × the coefficient of the chosen sales channel;
- net price in market currency = that amount × the market's explicit conversion rate, rounded to 0.01;
- VAT = net × market VAT rate;
- gross = net + VAT, rounded to the market rounding step (half up).

VAT SHALL be restated as gross − net, so that the displayed amounts add up exactly.

#### Scenario: Swiss price
- **WHEN** total cost is 412.37 CHF, channel coefficient 1.8, market CH (CHF, rate 1, VAT 8.1 %, step 0.05)
- **THEN** net is 742.27, gross is 802.40, and VAT is 60.13

#### Scenario: Unknown market or channel
- **WHEN** a quote is requested for a market code or channel not in the profile
- **THEN** the request fails with an error naming the unknown code

### Requirement: No price for non-manufacturable designs
When the design has any blocking message, the quote SHALL still contain parts, messages and cost lines, but SHALL have no price. It SHALL be marked as requiring manual review.

#### Scenario: Blocking design
- **WHEN** a design contains a part longer than its sheet
- **THEN** the quote has no price and `requiresReview` is true

### Requirement: Immutable quote snapshot
A quote SHALL contain:
- the input design and the resolved design;
- parts, hardware, messages and cost lines;
- the cutting plan of the parts with its key (none while the plan is not computed; quotes stored before cutting plans existed have none);
- the price, market and channel;
- the profile id and version, the engine version, and the creation timestamp supplied by the caller.

Recomputing from the same design, profile version, engine version, market and channel SHALL give an identical quote, cutting plan included, apart from the timestamp.

#### Scenario: Reproduction
- **WHEN** a stored quote's design is re-quoted with the same profile version, market and channel
- **THEN** all amounts and the cutting plan are identical to the stored quote

#### Scenario: Plan supplied by the app
- **WHEN** the app supplies the cutting plan it computed outside the interface thread for the same parts
- **THEN** the quote is identical to the one the engine computes on its own

### Requirement: Price coherence
For a fixed profile, market and channel, with board material in area mode:
- increasing any overall dimension of a cabinet SHALL NOT lower the net price, as long as the design stays manufacturable and keeps the same structure;
- adding a shelf, door, drawer or column SHALL NOT lower the net price, when the existing elements keep their sizes (an added column widens the cabinet by its own width plus one upright).

With board material in optimised mode the quote prices the cutting plan, which is not monotone in the part sizes. Then:
- every cost line other than board material SHALL keep the properties above;
- a board's material SHALL never cost less than its net part area at the sheet price per m², and its sheet count SHALL never be below the area lower bound;
- on a fixed, seeded sample of cabinets grown by 1 to 300 mm in one dimension, sheet counts SHALL never drop and the net price SHALL never drop by more than the channel coefficient × the offcut credit rate × one sheet price per board.

#### Scenario: Wider is not cheaper
- **WHEN** a manufacturable cabinet's width increases by 1 to 300 mm, keeping the same structure, in area mode
- **THEN** the net price is greater than or equal to the original

#### Scenario: Adding a shelf
- **WHEN** an adjustable shelf is added to an open section, in area mode
- **THEN** the net price is greater than or equal to the original

#### Scenario: Larger part, better offcut
- **WHEN** in optimised mode a cabinet grows by 10 mm and its plan now leaves a reusable offcut that the smaller one did not
- **THEN** the net price may be lower, by no more than the coefficient × credit rate × one sheet price per board, and every other cost line is not lower

### Requirement: Price per meuble
The engine's project quote SHALL price every meuble on its own (its own cutting plan) and give one line per meuble (meuble id, name, price, total cost and cost lines) and the project price as the sum of the lines (net, VAT and gross in minor units, each line already rounded to the market's step). A quote stored before meubles SHALL read as one line named after the project. The quote PDF SHALL print one net row per meuble when there are several, then the total.

#### Scenario: Lines add up
- **WHEN** a project of a wardrobe and a chest is quoted
- **THEN** the quote has two lines and its net, VAT and gross are the sums of theirs

#### Scenario: Stored quote
- **WHEN** a quote stored before meubles is shown
- **THEN** it reads as one line with the stored price
