## ADDED Requirements

### Requirement: Development relaunch keeps the desktop
In development builds on macOS, the restored main window SHALL be shown without activating the application or focusing the window, so that a relaunch by the development tooling leaves the developer on the desktop they are on. Release builds SHALL activate the application and focus the window as before. The development log SHALL say that the window was shown without focus.

#### Scenario: Relaunch after a Rust change
- **WHEN** the developer works on desktop 1, the app's window is on desktop 3, and `tauri dev` relaunches the app
- **THEN** the window reappears on desktop 3 and the screen stays on desktop 1

#### Scenario: Release build
- **WHEN** a release build is launched
- **THEN** the window is shown on its desktop and receives the focus
