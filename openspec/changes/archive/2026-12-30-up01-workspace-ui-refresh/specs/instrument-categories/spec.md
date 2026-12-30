# Spec Delta

## MODIFIED Requirements

### Requirement: Manage ordered instrument categories
The application MUST let users create, rename, delete, and reorder user-created instrument groups. In the workspace UI, these groups MUST be called Watchlists to distinguish them from built-in market categories such as Binance Spot and OKX Spot.

#### Scenario: Create and rename a category
- **WHEN** a user creates a Watchlist and changes its name
- **THEN** the Watchlist keeps its identity and displays the new name

#### Scenario: Reorder or delete a category
- **WHEN** a user reorders or deletes a Watchlist
- **THEN** the remaining Watchlists retain their relative order and instrument memberships

#### Scenario: Show an empty category
- **WHEN** a Watchlist has no instruments
- **THEN** it remains available and shows an empty state

### Requirement: Search and open category instruments
The workspace MUST let users search the currently available instrument catalog, add results to a Watchlist, and open a saved instrument using its complete MarketId. The symbol picker MUST provide integrated search, and its options MUST show a Watchlist name for user-saved instruments while omitting that suffix for built-in market symbols.

#### Scenario: Search symbols in the symbol picker
- **WHEN** the user enters a symbol, venue, or market type in the symbol picker search
- **THEN** only matching symbols are shown in the picker
- **AND** an empty result is clearly indicated

#### Scenario: Show Watchlist membership in symbol options
- **WHEN** a symbol is listed from a user-created Watchlist
- **THEN** its option includes the Watchlist name
- **AND** a symbol listed from a built-in market category has no Watchlist suffix

#### Scenario: Search the available catalog
- **WHEN** a user searches the loaded instrument catalog in Watchlist management
- **THEN** matching instruments are shown with venue, market type, and symbol identity

#### Scenario: Open an instrument from a category
- **WHEN** the user selects a saved Watchlist instrument
- **THEN** the workspace selects that instrument on its venue and market type

### Requirement: Persist categories locally
Watchlist names, order, ordered memberships, and MarketIds MUST persist in browser storage across reloads without including credentials or market price history.

#### Scenario: Restore category state
- **WHEN** a user reloads the application after editing Watchlists
- **THEN** Watchlist names, order, memberships, and instrument order are restored

#### Scenario: Keep same pair names distinct
- **WHEN** two venues provide instruments with the same display pair name
- **THEN** their Watchlist memberships remain distinguishable by MarketId

### Requirement: Select a category in the chart bar
The main chart bar MUST let users select a built-in market category or a user-created Watchlist and an instrument from its ordered members.

#### Scenario: Select a category
- **WHEN** the user selects a built-in market category
- **THEN** the symbol picker shows instruments from that source without a Watchlist suffix

#### Scenario: Select a Watchlist
- **WHEN** the user selects a Watchlist
- **THEN** the symbol picker shows its saved members with their Watchlist name
- **AND** an empty Watchlist shows an empty state

#### Scenario: Remember the last selection
- **WHEN** the user selects a category or Watchlist and reloads the application
- **THEN** the last valid selection is restored
- **AND** Binance Spot is selected when no valid selection has been saved

### Requirement: Use the current source without a category
When the user selects a built-in market category, the symbol picker MUST show instruments from that selected source.

#### Scenario: Select a symbol without a category
- **WHEN** the user selects an available symbol from a built-in market category
- **THEN** the workspace uses that symbol from the matching source
