# Spec Delta

## ADDED Requirements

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
