## ADDED Requirements

### Requirement: Readable type and spacing
The interface SHALL use one type scale from the design tokens: body text (table cells, fields, buttons, menu items, prose) at 15 px with a line height of about 1.5, secondary and meta text at 13 px or more, and no text below 12 px, including badges, keyboard hints and captions. Screen titles SHALL be larger than panel and section titles, which SHALL be larger than body text. Controls SHALL be about 40 px high (32 px for compact controls), cards and dialogs SHALL have about 24 px of padding, and list and table rows SHALL be about 44 px high, with data-dense tables (parts list, profile tables, quote lines) at no less than 32 px. Panels SHALL separate groups by space and subtle surfaces rather than nested bordered boxes.

#### Scenario: Smallest text
- **WHEN** any screen is shown in any interface language
- **THEN** no visible text is smaller than 12 px and body text is 15 px

#### Scenario: Title hierarchy
- **WHEN** a screen with panels is shown
- **THEN** the screen title in the top bar is larger than the panel titles, which are larger than the body text

#### Scenario: Larger scale at the minimum window
- **WHEN** the window is 960 × 600, the interface is in French and a project is open
- **THEN** the top bar, canvas and inspector fit the window without horizontal overflow and the parts table keeps every column visible
