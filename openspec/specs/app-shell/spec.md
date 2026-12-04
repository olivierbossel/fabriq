# app-shell Specification

## Purpose
Provides the cross-platform desktop window and navigation frame that hosts every feature of the workshop application.

## Requirements

### Requirement: Cross-platform desktop application
The application SHALL run as a native desktop application on Windows 10+, macOS 12+ and mainstream Linux distributions (x86_64), from a single codebase.

#### Scenario: Application starts on a supported OS
- **WHEN** a user launches the application on Windows, macOS or Linux
- **THEN** a window titled "timbr" opens showing the application shell

### Requirement: Offline start
The application SHALL start and display its shell without any network connection.

#### Scenario: No network available
- **WHEN** the application is launched on a machine with networking disabled
- **THEN** the shell and all navigation sections are displayed without error

### Requirement: Main navigation
The shell SHALL provide a persistent navigation with the sections Projects, Company profile, AI models and Settings. Selecting a section SHALL show that section in the content area. Sections without features yet SHALL show an explanatory empty state. The AI models section SHALL show the provider configuration, model checks and task routing.

#### Scenario: Switching sections
- **WHEN** the user selects "Company profile" in the navigation
- **THEN** the content area shows the Company profile section and the navigation marks it as active

#### Scenario: Default section
- **WHEN** the application starts
- **THEN** the Projects section is active

#### Scenario: AI models section
- **WHEN** the user opens AI models with no provider configured
- **THEN** the section explains what models are used for and offers to add a cloud or local provider

### Requirement: Engine version visibility
The Settings section SHALL display the version of the calculation engine in use, so that results can be related to an engine version.

#### Scenario: Engine version shown
- **WHEN** the user opens Settings
- **THEN** the engine version string (for example "engine 0.1.0") is displayed

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL show the engine's live result for its design:
- a drawing sheet with a 2D | 3D switch: in 2D, a front elevation drawn from the resolved design, one cabinet at a time, with a choice of cabinet when the design has several; in 3D, every cabinet of the design from the engine's part layout;
- the boards in use and the parts list, with checks flagged on the affected parts;
- production cost, net price, VAT and total for a selectable market and sales channel.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation or the 3D view. A design the engine rejects SHALL NOT break the screen.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time
- **THEN** the Projects section lists the sample project, and opening it shows its parts list and a price computed by the engine

#### Scenario: Part highlighted in the drawing
- **WHEN** the user points at or focuses the drawer-front line
- **THEN** the drawer fronts are highlighted in the elevation

#### Scenario: Several cabinets
- **WHEN** a design has two cabinets and the user chooses the second in the drawing sheet
- **THEN** the elevation draws the second cabinet, and the parts list still lists the parts of both

#### Scenario: Switching to 3D
- **WHEN** the user chooses 3D on the drawing sheet
- **THEN** the sheet shows the 3D view of every cabinet, and choosing 2D brings back the elevation

### Requirement: Interface language
The interface SHALL be available in English, French, German and Italian. Settings SHALL offer a language picker that applies the choice immediately and keeps it across restarts. When no choice was saved, the first supported system language SHALL be used, otherwise English. Every piece of interface text, including engine messages, part roles and check flags, SHALL come from the chosen language's dictionary; data (project, customer, profile and decor names, market and channel codes) SHALL be shown as stored.

#### Scenario: Switching to French
- **WHEN** the user selects "Français" in Settings
- **THEN** the navigation reads "Projets", "Profil de l’entreprise", "Modèles d’IA", "Réglages" without restarting

#### Scenario: Choice kept
- **WHEN** the user selected German and restarts the application
- **THEN** the interface starts in German

#### Scenario: System language on first start
- **WHEN** no language was saved and the system languages are "it-CH", "en"
- **THEN** the interface starts in Italian

#### Scenario: Engine messages translated
- **WHEN** the interface is in French and a shelf span exceeds the maximum
- **THEN** the part shows the flag "fléchit" and the message starts with "Portée de"

### Requirement: Localised numbers
Lengths, areas, percentages and times SHALL use the number style of the interface language. Prices and costs SHALL keep the number style of their market and cost currency, whatever the interface language.

#### Scenario: Length in French
- **WHEN** the interface is in French and a part is 1812.5 mm long
- **THEN** the parts list shows "1812,5"

#### Scenario: Price unchanged by language
- **WHEN** the interface is in French and the market is CH
- **THEN** prices are shown in Swiss style, for example "CHF 1’812.30"
