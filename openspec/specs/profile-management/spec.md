# profile-management Specification

## Purpose
Keeps the workshop's company profile as immutable published versions and one draft, edits every field of it, shows a draft's effect on a project, compares versions and imports or exports a profile as JSON.

## Requirements

### Requirement: Stored profile versions
The application SHALL store the workshop's company profile locally (SQLite on the desktop, browser storage in the preview) as a list of published versions and at most one draft. A published version SHALL keep its number, publication date, an optional note and the profile, and SHALL never be changed or deleted. Publishing SHALL store the draft as the version one higher than the latest, set that number in the stored profile, and remove the draft. On first start, when no version exists, the bundled sample profile SHALL be stored as version 1, still marked as sample and uncalibrated.

#### Scenario: First start
- **WHEN** the application starts with an empty store
- **THEN** the sample profile is stored as version 1 and is the profile in use

#### Scenario: Publishing a draft
- **WHEN** the latest version is 3 and the user publishes a draft with the note "New sheet prices"
- **THEN** version 4 is stored with that note and the current date, the draft is gone and the profile in use is version 4

#### Scenario: Versions are immutable
- **WHEN** anything tries to update or delete a stored version in the database
- **THEN** it is refused and the version is unchanged

#### Scenario: Quotes keep their version
- **WHEN** a quote was stored with profile version 3 and version 4 is published
- **THEN** the stored quote still states version 3 and shows its stored amounts

### Requirement: Profile draft
Editing the profile SHALL create a draft based on the published version, saved automatically. The user SHALL be able to discard the draft after confirmation. Publishing SHALL ask for an optional note and SHALL be refused, with the reason, while the draft has problems or does not differ from the published version.

#### Scenario: Edit creates a draft
- **WHEN** the user changes the hourly rate of the panel saw
- **THEN** the screen shows a draft based on the published version with one change, and the draft is still there after a restart

#### Scenario: Invalid draft cannot be published
- **WHEN** the draft has an empty sheet price
- **THEN** Publish is unavailable and says that the draft has a problem to fix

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

### Requirement: Referential integrity in the editor
Removing a board, edge band or hardware item that the construction standards use SHALL be blocked, stating which settings use it. Changing the code of such an item SHALL update those settings. Removing a board that stored projects choose for a cabinet SHALL ask for confirmation and name the projects.

#### Scenario: Board in use by the construction standards
- **WHEN** the user tries to remove the carcass board
- **THEN** removal is unavailable and the editor explains that Construction › Carcass board uses it

#### Scenario: Board chosen by a project
- **WHEN** the user removes a board that the project "Kitchen" chooses as front board
- **THEN** a confirmation names "Kitchen" before the board is removed

### Requirement: Live impact of a draft
When pricing is in the interface, while a draft is open, the Company profile section SHALL show, for a chosen stored project and market, the production cost, net price and total including VAT computed by the engine with the published version and with the draft, and the difference. When the draft or the project cannot be priced, it SHALL say why instead. While pricing is out of the interface, the impact panel SHALL NOT be shown.

#### Scenario: Higher sheet price
- **WHEN** pricing is in the interface and the draft raises the price of the carcass board
- **THEN** the impact panel shows a higher production cost and total for the chosen project with the draft than with the published version

#### Scenario: Hidden without pricing
- **WHEN** pricing is out of the interface and a draft is open
- **THEN** the Company profile shows no impact panel

### Requirement: Version history and comparison
The section SHALL list the published versions, newest first, with number, date, note and workshop name. A version SHALL open read-only. The draft and any version SHALL be comparable with the version before it as a list of field-level changes (added, removed, changed, with the values before and after).

#### Scenario: Viewing an old version
- **WHEN** the user opens version 2 from the list
- **THEN** its values are shown read-only with its date and note, and its changes from version 1 are listed

#### Scenario: Comparing the draft
- **WHEN** the draft changes the VAT of market CH from 8.1 % to 8.5 %
- **THEN** the changes list "Markets › CH › VAT" from 8.1 % to 8.5 %

### Requirement: Profile import and export
The user SHALL be able to export the shown profile as a JSON file and import a JSON file as the draft. An imported file SHALL be validated with the engine's profile schema; a file with problems SHALL be refused and its problems listed in the interface language.

#### Scenario: Export and import round trip
- **WHEN** the user exports version 2 and imports the file
- **THEN** the draft holds the values of version 2

#### Scenario: Invalid import
- **WHEN** the user imports a file whose boards lack a thickness
- **THEN** nothing changes and the problems are listed with where they are

### Requirement: Several profiles
The application SHALL keep several profiles on a computer, one of them in use. Each SHALL have its own name, content, edits and settings: interface language, theme, CSV format, AI services and their tasks, watching Downloads for textures, and texture folders. Switching SHALL apply all of them at once, without a restart. The window, the session, AI models downloaded on the computer and the location of the profiles folder SHALL stay with the computer. A store from before several profiles SHALL become the first profile with nothing lost. A switch that was cut short SHALL be completed at the next start. The profile in use SHALL NOT be removable; the stored versions of a removed one SHALL remain.

#### Scenario: Switching
- **WHEN** the user switches from a profile with the light theme to one with the dark theme, and back
- **THEN** boards, hardware, theme and texture folders follow each time

#### Scenario: Cut short
- **WHEN** the application is closed while a switch is under way
- **THEN** the next start shows the profile in use with its own settings

### Requirement: Profiles folder
The user SHALL be able to choose a folder, local or on an SMB share, that holds shared profiles. Publishing SHALL create the next version of the profile in use there: a whole, checksummed file with its number, date, author, note, content, settings and the images its boards use. The application SHALL only create files in the folder, never replace or delete one. A version that is incomplete or changed SHALL be skipped; one written by a newer application SHALL NOT be used, and the user is told to update. Without the folder, the profile on the computer SHALL keep working.

#### Scenario: Two people publish
- **WHEN** a version was published that this computer does not have, and the user publishes
- **THEN** nothing is written until the user looks at it or chooses to publish on top, and both versions stay in the history

#### Scenario: Offline
- **WHEN** the folder does not answer
- **THEN** publishing says why and the profile stays in use

### Requirement: New versions and profiles
The application SHALL look into the folder after launch, when the window gets the focus and every five minutes. A newer version of the profile in use SHALL be announced with its author and note, and what it changes; put off, it SHALL stay quiet until the next version. Using it while there are unpublished changes SHALL put them aside on the computer, from where they can be restored. A profile not seen before SHALL be announced once. An older version SHALL be restorable as changes to publish.

#### Scenario: Own changes are kept
- **WHEN** the user has unpublished changes and uses the new version
- **THEN** the new version is in use and the changes can be brought back from History

### Requirement: Keys in a shared profile
AI keys and share passwords SHALL be in a version only encrypted with the profile's password, and SHALL never be shown to the interface. The password SHALL be asked once per computer and kept in its credential store. Skipped, the application SHALL work without those keys, and publishing from that computer SHALL carry the encrypted keys on unchanged. A key on the computer SHALL be forgotten before a version gives its service another address.

#### Scenario: No password
- **WHEN** a profile with keys is published without a password
- **THEN** the version holds no keys

#### Scenario: Another address
- **WHEN** a new version changes the address of a service whose key is on this computer
- **THEN** the key is not sent to the new address
