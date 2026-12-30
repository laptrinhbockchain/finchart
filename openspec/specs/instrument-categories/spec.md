# instrument-categories Specification

## Purpose

Lets users maintain ordered local groups of market instruments and open a selected member in the chart workspace.

## Requirements

### Requirement: Manage ordered instrument categories
The application MUST allow users to create, rename, delete, and reorder categories, including categories with no instruments.

#### Scenario: Create and rename a category
- **WHEN** a user creates a category and changes its name
- **THEN** the category keeps its identity and displays the new name

#### Scenario: Reorder or delete a category
- **WHEN** a user reorders or deletes a category
- **THEN** the remaining categories retain their relative order and their instrument memberships

#### Scenario: Show an empty category
- **WHEN** a category has no instruments
- **THEN** the category remains available and shows an empty state

### Requirement: Manage ordered memberships by MarketId
Each category MUST maintain an ordered list of distinct instruments identified by venue, market type, and native symbol. An instrument MAY belong to multiple categories, and changing a membership MUST NOT change another category or delete the instrument identity.

#### Scenario: Add an instrument to multiple categories
- **WHEN** a user adds the same MarketId to two categories
- **THEN** both categories contain that instrument in their own ordered membership list

#### Scenario: Avoid duplicate membership
- **WHEN** a user adds a MarketId already present in a category
- **THEN** the category contains only one membership for that MarketId

#### Scenario: Remove one membership
- **WHEN** a user removes an instrument from one category
- **THEN** that category no longer contains the instrument while other category memberships remain

#### Scenario: Reorder instruments
- **WHEN** a user moves an instrument within a category
- **THEN** the category displays its memberships in the updated order

### Requirement: Search and open category instruments
The workspace MUST let users search the currently available instrument catalog, add a result to a category, and open a category instrument in the chart workspace using its complete MarketId.

#### Scenario: Search the available catalog
- **WHEN** a user enters a symbol or display name in category search
- **THEN** matching instruments from the loaded catalog are shown with venue, market type, and symbol identity

#### Scenario: Open an instrument from a category
- **WHEN** a user selects a category instrument
- **THEN** the workspace selects that instrument on its venue and market type

### Requirement: Persist categories locally
Category names, category order, ordered memberships, and MarketIds MUST persist in browser storage across reloads without including credentials or market price history.

#### Scenario: Restore category state
- **WHEN** a user reloads the application after editing categories
- **THEN** category names, order, memberships, and instrument order are restored
- **AND** the first category in the saved order is selected

#### Scenario: Keep same pair names distinct
- **WHEN** two venues provide instruments with the same display pair name
- **THEN** their category memberships remain distinguishable by MarketId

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
