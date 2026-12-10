# session-restore Specification

## Purpose
Reopens the application where the user left it: same window size and place, same macOS desktop (Space), and the same section, project, quote and view.

## Requirements

### Requirement: Place in the app is restored
The app SHALL save where the user is as it changes (the open project or none; the last overlay tab used; the step of each project, Drawing, Design, Render or Build; the project's inspector tab; the canvas view 2D, 3D or Sheets; the sizes of the resizable panels, collapsed or not; the Company profile section; the Settings page General, AI models or About) as a versioned document (version 3) through the platform layer, and SHALL reopen there at launch, in the desktop app and in the browser preview: the last project with the overlay closed, or, without one, the Projects tab of the overlay. An unreadable, invalid or unknown-version document SHALL give the defaults (no project and Projects, Design step, Parts, 2D, default panel sizes, Workshop, General) without an error; an invalid field SHALL fall back to its own default only. A document of version 2 SHALL keep its fields: its open project reopens, and a document saved on another section reopens with no project and that section's tab remembered (Library › Textures as Textures). A document of version 1 SHALL keep its fields; its project opens on the Design step when its inspector tab was the design tab, on the Build step otherwise. A document saved while AI models was a section of its own SHALL remember Settings › AI models. A document saved on a stored quote, from before pricing left the interface, SHALL reopen that quote's project on the Parts tab.

#### Scenario: Reopen on a project tab
- **WHEN** the user opens a project on the Build step, chooses the Checks tab and the 3D view, quits and relaunches
- **THEN** the app opens on that project's Build step with the Checks tab and the 3D view, and no overlay

#### Scenario: Step per project
- **WHEN** the user leaves project A on Render and project B on Drawing, then reopens A
- **THEN** A opens on Render, and B opens on Drawing when it is reopened

#### Scenario: Panel sizes
- **WHEN** the user widens the Build inspector and collapses the Design preview, then relaunches
- **THEN** the inspector has its new width and the Design preview stays folded

#### Scenario: Previous version
- **WHEN** the saved document is of version 1 with the design tab of a project
- **THEN** the app opens that project on the Design step

#### Scenario: Version 2 on another section
- **WHEN** the saved document of version 2 is on Library › Textures
- **THEN** the app opens with no project and the Projects tab, and Textures is the remembered tab

#### Scenario: Former stored-quote view
- **WHEN** the saved document points at stored quote 2 of a project, on the Quotes tab
- **THEN** the next launch opens that project on the Parts tab

#### Scenario: Other sections
- **WHEN** the user quits after visiting Company profile › Boards and Settings › About
- **THEN** after the next launch those tabs open on Boards and About

#### Scenario: Former AI models section
- **WHEN** the saved document's section is `models`
- **THEN** the Settings tab opens on AI models

#### Scenario: Project deleted
- **WHEN** the saved project no longer exists at launch
- **THEN** the app opens the Projects tab over the welcome canvas and shows no error

#### Scenario: Drawing intake
- **WHEN** the user quits while a drawing is being read on the Drawing step
- **THEN** the next launch opens that project on the Drawing step (the reading is not resumed)

#### Scenario: Damaged document
- **WHEN** the saved document is not JSON, has another version or invalid values
- **THEN** the app opens with the defaults for the invalid parts and keeps the valid ones

### Requirement: Window geometry is restored
The desktop app SHALL save the main window's size, position, display and maximised and fullscreen state when the window closes and when the app quits, and SHALL restore them at launch before the window is shown. A restored window SHALL lie inside the work area of a connected display (moved, then shrunk if needed, never below 960 × 600); when its display is gone the system places it.

#### Scenario: Same size and place
- **WHEN** the user resizes and moves the window, quits and relaunches
- **THEN** the window opens with the same size at the same place

#### Scenario: Display removed
- **WHEN** the window was on a display that is no longer connected
- **THEN** it opens fully visible on a connected display

#### Scenario: Maximised or fullscreen
- **WHEN** the window was maximised or fullscreen at quit
- **THEN** it opens maximised or fullscreen

### Requirement: Same macOS desktop
On macOS, when "Reopen on the same desktop" is on (the default), the app SHALL record the desktop (Space) the main window is on: its id, its persistent uuid, the display it belongs to and its position among that display's desktops, plus whether the window is fullscreen and the system boot time. It SHALL record it when the window gains or loses focus, moves, closes, when the app quits, and every few seconds while the app runs, writing only when it changed. At launch the window SHALL be created hidden, given its geometry, moved to the recorded desktop and only then shown, so it never appears elsewhere first. The desktop SHALL be chosen by uuid, otherwise by id when the system has not restarted, otherwise by display and position; when none matches, or the window was fullscreen (restored as fullscreen instead), the window stays on the current desktop. Every call to the private window-server functions SHALL be guarded: when one is missing or returns nothing the app does nothing and never fails. The setting SHALL be shown in Settings › General on macOS only.

#### Scenario: Back on its desktop
- **WHEN** the window was on desktop 3 at quit and the user relaunches from desktop 1
- **THEN** the window appears on desktop 3 without first appearing on desktop 1

#### Scenario: After a restart
- **WHEN** the Mac was restarted and the Space ids changed
- **THEN** the window goes to the desktop with the recorded uuid, or else to the desktop at the recorded position on the recorded display

#### Scenario: Desktop gone
- **WHEN** the recorded desktop and display no longer exist, or the display has fewer desktops
- **THEN** the window opens on the current desktop

#### Scenario: Setting off
- **WHEN** "Reopen on the same desktop" is off
- **THEN** the window opens on the current desktop

#### Scenario: Private functions unavailable
- **WHEN** a macOS update removes or changes the private functions
- **THEN** the app starts normally on the current desktop and reports nothing to the user

### Requirement: Development relaunch keeps the desktop
In development builds on macOS, the restored main window SHALL be shown without activating the application or focusing the window, so that a relaunch by the development tooling leaves the developer on the desktop they are on. Release builds SHALL activate the application and focus the window as before. The development log SHALL say that the window was shown without focus.

#### Scenario: Relaunch after a Rust change
- **WHEN** the developer works on desktop 1, the app's window is on desktop 3, and `tauri dev` relaunches the app
- **THEN** the window reappears on desktop 3 and the screen stays on desktop 1

#### Scenario: Release build
- **WHEN** a release build is launched
- **THEN** the window is shown on its desktop and receives the focus
