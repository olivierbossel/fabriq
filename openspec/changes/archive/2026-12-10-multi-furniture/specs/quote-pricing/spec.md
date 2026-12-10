## ADDED Requirements

### Requirement: Price per meuble
The engine's project quote SHALL price every meuble on its own (its own cutting plan) and give one line per meuble (meuble id, name, price, total cost and cost lines) and the project price as the sum of the lines (net, VAT and gross in minor units, each line already rounded to the market's step). A quote stored before meubles SHALL read as one line named after the project. The quote PDF SHALL print one net row per meuble when there are several, then the total.

#### Scenario: Lines add up
- **WHEN** a project of a wardrobe and a chest is quoted
- **THEN** the quote has two lines and its net, VAT and gross are the sums of theirs

#### Scenario: Stored quote
- **WHEN** a quote stored before meubles is shown
- **THEN** it reads as one line with the stored price
