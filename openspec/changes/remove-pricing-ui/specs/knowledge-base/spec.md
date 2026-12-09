## MODIFIED Requirements

### Requirement: Review before a job is used
A job SHALL become `reviewed` only by the user's action on the review screen, which SHALL show the documents, the job's fields and the design editor with the guesses marked as in drawing intake. Marking as reviewed SHALL be refused while guesses remain unconfirmed. Marking as reviewed SHALL store the engine's result for the job's design under the published profile. Only reviewed jobs SHALL be used for similar jobs, intake examples and the calibration set.

#### Scenario: Guesses block review
- **WHEN** a draft job still has two unconfirmed guesses
- **THEN** "Mark as reviewed" is not available and says that two values are still to check

#### Scenario: Engine result at review
- **WHEN** the user marks a job with a valid design as reviewed under profile version 3
- **THEN** the job records the engine version, profile version 3, its part count, production cost and net price

### Requirement: Add to library from a project or quote
The user SHALL be able to add the current design of a project to the library. The new draft job SHALL carry the project's name and customer and the design, without an engine price; the engine result is recorded when the job is marked reviewed. While pricing is out of the interface, stored quotes are not offered.

#### Scenario: Project added
- **WHEN** the user chooses "Add to library" on project "Muller kitchen"
- **THEN** a draft job "Muller kitchen" with the project's design is created and the notice offers to open it in the library

### Requirement: Similar past jobs beside a quote
The project inspector SHALL have a Similar tab listing the most similar reviewed jobs with their similarity, customer, date and size; each opens the job in the library. While pricing is out of the interface, the tab SHALL NOT show prices or compare them.

#### Scenario: Similar job shown
- **WHEN** a reviewed job "Oak sideboard" scores 0.82 against the open project and was charged CHF 3 400
- **THEN** the Similar tab shows "Oak sideboard" and 82 %, and no price

### Requirement: Price list into the profile draft
The user SHALL be able to import a supplier price list (PDF, CSV, xlsx). The application SHALL extract its lines with the `extraction` route, match them to the profile's boards, edge bands and hardware by supplier reference, code and name (and thickness for boards), convert units (sheet, m², metre, piece, pair, pack), and list each price change with the current and new value. The user SHALL accept changes line by line; accepted changes SHALL be written to the profile draft, created from the published version when there is none. The published profile SHALL NOT change. Lines in another currency than the profile's cost currency SHALL be listed as skipped. While pricing is out of the interface, the Library SHALL NOT offer the import; the screen comes back with pricing.

#### Scenario: Board price per m²
- **WHEN** a price list gives "W1000 ST9, 19 mm, CHF 14.10 per m²" and the profile's board W1000-19 has 2800 × 2070 mm sheets at CHF 78.00
- **THEN** the change proposed is sheet price CHF 78.00 → CHF 81.72

#### Scenario: Accepting some lines
- **WHEN** four changes are proposed and the user accepts two
- **THEN** the profile draft holds exactly those two new prices, and the published version is unchanged

## REMOVED Requirements

### Requirement: Price sanity note
**Reason**: Pricing is out of the interface for now (remove-pricing-ui). The note compared the live net price with similar past jobs; there is no live price any more.
**Migration**: None: the ranking code (`priceSanity`) stays for when pricing returns.
