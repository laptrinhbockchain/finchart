## ADDED Requirements

### Requirement: Select a category in the chart bar
The main chart bar MUST let users select a saved category and an instrument from its ordered members.

#### Scenario: Select a category
- **WHEN** the user selects a category
- **THEN** the symbol selector shows its members with venue identity
- **AND** an empty category shows an empty state

### Requirement: Use the current source without a category
When no category is selected, the symbol selector MUST show instruments from the currently selected source.

#### Scenario: Select a symbol without a category
- **WHEN** the user clears the category selection and selects an available symbol
- **THEN** the workspace uses that symbol from the current source
