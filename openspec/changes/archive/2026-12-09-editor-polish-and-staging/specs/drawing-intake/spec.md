## ADDED Requirements

### Requirement: Dropped files in the desktop app
In the desktop app, files dropped on the intake area and on the library drop areas SHALL be taken from Tauri's drag-drop event. The native handler takes the drop before the web view, so HTML5 drop events never fire there. The drop outline SHALL show while files are over the area. The Rust shell SHALL read only paths that were part of the last drop, up to a size limit. Project files (`.timbr`) dropped on the window SHALL still open as projects. The browser preview SHALL keep HTML5 drops.

#### Scenario: A scan dropped on intake in the desktop app
- **WHEN** a PNG drawing is dropped on the intake area in the desktop app
- **THEN** intake reads it as if it had been chosen with the file chooser

#### Scenario: A path that was not dropped
- **WHEN** the web view asks the shell to read a path that was not part of the last drop
- **THEN** the shell refuses
