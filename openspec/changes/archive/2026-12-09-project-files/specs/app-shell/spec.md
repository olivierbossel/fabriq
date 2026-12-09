## MODIFIED Requirements

### Requirement: Command palette
The shell SHALL offer a command palette, opened with ⌘K on macOS or Ctrl+K elsewhere and from a search button in the top bar, that finds and runs: opening a stored project, going to a section, creating a project, opening a project file and the recent files, saving the open project and saving it as a file, and choosing the theme. It SHALL be fully usable with the keyboard.

#### Scenario: Opening a project by name
- **WHEN** the user presses Ctrl+K, types "sample" and presses Enter on the sample project
- **THEN** the sample project's screen opens

#### Scenario: Saving from the palette
- **WHEN** a project is open and the user runs "Save as…" from the command palette
- **THEN** the save dialog asks where to save the project file
