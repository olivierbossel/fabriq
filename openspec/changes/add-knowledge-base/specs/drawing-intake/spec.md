# Spec Delta

## ADDED Requirements

### Requirement: Examples from past jobs
When the setting "Use similar past jobs as examples" is on, the application SHALL add up to two reviewed library jobs with a design to the drawing intake prompt, each as a short description and its design JSON, chosen by vector similarity to the project's name, customer, notes, the file name and the PDF's text when an embedding route is usable, else by word overlap. Without a match, no example SHALL be added. Images of past drawings SHALL NOT be sent. The setting SHALL be off by default.

#### Scenario: Examples in the prompt
- **WHEN** the setting is on and two reviewed jobs match the drawing's project
- **THEN** the system prompt contains both jobs' descriptions and designs under the examples heading, and the answer is validated as before

#### Scenario: Setting off
- **WHEN** the setting is off
- **THEN** the prompt contains no example

#### Scenario: Benchmark with and without
- **WHEN** the benchmark runs with `--examples bench/library`
- **THEN** each drawing's prompt carries the selected examples and the report names them, so a run with and a run without can be compared
