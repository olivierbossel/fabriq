# app-updates Specification

## Purpose
Keeps installed copies of the desktop app up to date: a new release is announced, and installed only when the user asks, without losing work.

## Requirements

### Requirement: Check for a new version
The installed desktop app SHALL check the public releases repository once, shortly after launch, for a version newer than its own. This check SHALL be silent when there is no update or when it fails. Settings › About SHALL offer Check for updates, also in the command palette, which SHALL say whether Fabriq is up to date, which version is available, or why the check failed. The browser preview and development builds SHALL not check and SHALL show nothing about updates.

#### Scenario: New version at launch
- **WHEN** the app starts and a newer version is published
- **THEN** a notice says which version is available, with Install and restart and Later, and nothing is downloaded

#### Scenario: Offline at launch
- **WHEN** the app starts without a connection
- **THEN** nothing about updates is shown

#### Scenario: Check asked for
- **WHEN** the user chooses Check for updates and the installed version is the latest
- **THEN** Settings › About says so

### Requirement: Install on request
The app SHALL download and install an update only when the user chooses Install and restart, showing the progress, then SHALL restart on the new version. Later SHALL put the notice away until the next launch; Settings › About and the command palette SHALL still offer the update. A failed download or install SHALL leave the installed version in use, say why, and link to the download page.

#### Scenario: Install
- **WHEN** the user chooses Install and restart
- **THEN** the download progress is shown, the app installs the update and restarts on it

#### Scenario: Failed download
- **WHEN** the download fails
- **THEN** the app keeps running on its version, says why, and offers the download page

### Requirement: No work is lost
Before installing, the app SHALL write every change not yet saved, including a value still being typed. When a change cannot be saved, the design has a problem, a drawing conversion is open or a render is running, the app SHALL not install, SHALL say which, and SHALL let the user try again without downloading again.

#### Scenario: Value being typed
- **WHEN** the user types a height and chooses Install and restart from the command palette at once
- **THEN** the height is saved before the app restarts

#### Scenario: Conversion open
- **WHEN** a drawing conversion is open when the download ends
- **THEN** the app does not restart and asks to validate or discard the conversion first

### Requirement: Only genuine releases
The app SHALL install an update only when its file carries a signature made with Fabriq's key for the announced version.

#### Scenario: Changed file
- **WHEN** the downloaded file does not match its signature, or its signature names another version
- **THEN** nothing is installed and the app says so

### Requirement: One draft per release
A version tag SHALL build and sign every installer only after the end-to-end tests pass, and SHALL put them with the update file in one draft of the public releases repository. Installed copies SHALL be offered the version only once the draft is published. A tag that differs from the app's version SHALL stop the release.

#### Scenario: Draft not published
- **WHEN** the release workflow has finished and the draft is not published
- **THEN** installed copies find no update
