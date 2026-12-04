# Spec Delta

## Purpose

Provides the cross-platform desktop window and navigation frame that hosts every feature of the workshop application.

## ADDED Requirements

### Requirement: Cross-platform desktop application
The application SHALL run as a native desktop application on Windows 10+, macOS 12+ and mainstream Linux distributions (x86_64), from a single codebase.

#### Scenario: Application starts on a supported OS
- **WHEN** a user launches the application on Windows, macOS or Linux
- **THEN** a window titled "Craft" opens showing the application shell

### Requirement: Offline start
The application SHALL start and display its shell without any network connection.

#### Scenario: No network available
- **WHEN** the application is launched on a machine with networking disabled
- **THEN** the shell and all navigation sections are displayed without error

### Requirement: Main navigation
The shell SHALL provide a persistent navigation with the sections Projects, Company profile, AI models and Settings. Selecting a section SHALL show that section in the content area. Sections without features yet SHALL show an explanatory empty state.

#### Scenario: Switching sections
- **WHEN** the user selects "Company profile" in the navigation
- **THEN** the content area shows the Company profile section and the navigation marks it as active

#### Scenario: Default section
- **WHEN** the application starts
- **THEN** the Projects section is active

### Requirement: Engine version visibility
The Settings section SHALL display the version of the calculation engine in use, so that results can be related to an engine version.

#### Scenario: Engine version shown
- **WHEN** the user opens Settings
- **THEN** the engine version string (for example "engine 0.1.0") is displayed
