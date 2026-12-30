# instrument-categories Specification

## Purpose

Lets users maintain ordered local groups of market instruments and open a selected member in the chart workspace.

## Requirements

### Requirement: Manage ordered instrument categories
The application MUST let users create, rename, delete, and reorder user-created instrument groups. In the workspace UI, these groups MUST be called Watchlists to distinguish them from built-in market categories such as Binance Spot and OKX Spot.

#### Scenario: Create and rename a Watchlist
- **WHEN** a user creates a Watchlist and changes its name
- **THEN** the Watchlist keeps its identity and displays the new name

#### Scenario: Reorder or delete a Watchlist
- **WHEN** a user reorders or deletes a Watchlist
- **THEN** the remaining Watchlists retain their relative order and instrument memberships

#### Scenario: Show an empty Watchlist
- **WHEN** a Watchlist has no instruments
- **THEN** it remains available and shows an empty state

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

#### Scenario: Add a catalog instrument to a Watchlist
- **WHEN** a user adds a matching catalog instrument from Watchlist management
- **THEN** that instrument is added to the selected Watchlist using its complete MarketId

#### Scenario: Open an instrument from a Watchlist
- **WHEN** a user selects a saved Watchlist instrument
- **THEN** the workspace selects that instrument on its venue and market type

### Requirement: Persist categories locally
Watchlist names, order, ordered memberships, and MarketIds MUST persist in browser storage across reloads without including credentials or market price history. The last valid built-in Category or Watchlist selection MUST be restored; Binance Spot MUST be the fallback when no valid selection exists.

#### Scenario: Restore Watchlist state
- **WHEN** a user reloads the application after editing categories
- **THEN** Watchlist names, order, memberships, and instrument order are restored
- **AND** the last valid Category or Watchlist selection is restored, or Binance Spot is selected when none has been saved

#### Scenario: Keep same pair names distinct
- **WHEN** two venues provide instruments with the same display pair name
- **THEN** their category memberships remain distinguishable by MarketId

### Requirement: Select a category in the chart bar
The main chart bar MUST let users select a built-in market Category or a user-created Watchlist and an instrument from its ordered members.

#### Scenario: Select a built-in Category
- **WHEN** the user selects a built-in market Category
- **THEN** the symbol picker shows instruments from that source without a Watchlist suffix

#### Scenario: Select a Watchlist
- **WHEN** the user selects a Watchlist
- **THEN** the symbol picker shows its saved members with the Watchlist name
- **AND** an empty Watchlist shows an empty state

#### Scenario: Remember the last selection
- **WHEN** the user selects a Category or Watchlist and reloads the application
- **THEN** the last valid selection is restored
- **AND** Binance Spot is selected when no valid selection has been saved

### Requirement: Use the current source without a category
When a built-in market Category is selected, the symbol picker MUST show instruments from that selected source.

#### Scenario: Select a symbol from the current source
- **WHEN** the user selects an available symbol from a built-in market Category
- **THEN** the workspace uses that symbol from the current source
