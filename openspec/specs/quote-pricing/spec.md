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
- the price, market and channel;
- the profile id and version, the engine version, and the creation timestamp supplied by the caller.

Recomputing from the same design, profile version, engine version, market and channel SHALL give an identical quote, apart from the timestamp.

#### Scenario: Reproduction
- **WHEN** a stored quote's design is re-quoted with the same profile version, market and channel
- **THEN** all amounts are identical to the stored quote

### Requirement: Price coherence
For a fixed profile, market and channel:
- increasing any overall dimension of a cabinet SHALL NOT lower the net price, as long as the design stays manufacturable and keeps the same structure;
- adding a shelf, door, drawer or column SHALL NOT lower the net price, when the existing elements keep their sizes (an added column widens the cabinet by its own width plus one upright).

#### Scenario: Wider is not cheaper
- **WHEN** a manufacturable cabinet's width increases by 1 to 300 mm, keeping the same structure
- **THEN** the net price is greater than or equal to the original

#### Scenario: Adding a shelf
- **WHEN** an adjustable shelf is added to an open section
- **THEN** the net price is greater than or equal to the original
