# Spec Delta

## MODIFIED Requirements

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
