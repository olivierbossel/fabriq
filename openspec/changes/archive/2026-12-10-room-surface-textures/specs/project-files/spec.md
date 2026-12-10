## MODIFIED Requirements

### Requirement: Textures in project files
A project file SHALL carry the library textures its design, the profile boards it uses and its room's floor and walls name: their records in `textures.json` and their maps as assets with role `texture`, and the manifest SHALL record format minor version 1. Opening a file SHALL add the textures that are not in the user's library, marked as coming from a project. Files without `textures.json` SHALL open as before, and a damaged `textures.json` or a texture whose maps are missing SHALL be left out without stopping the project from opening.

#### Scenario: Open on another Mac
- **WHEN** a project using a library texture is saved and opened on a machine without that texture
- **THEN** the texture is added to that library and the furniture shows it

#### Scenario: Room texture travels
- **WHEN** a project whose room floor uses a library texture is saved and opened on a machine without it
- **THEN** the texture is added to that library and the room's floor shows it

#### Scenario: Older file
- **WHEN** a file saved before this change is opened
- **THEN** it opens as before, with no textures
