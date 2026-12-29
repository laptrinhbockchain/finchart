# Spec Delta

## ADDED Requirements

### Requirement: Share drawings by market with isolated chart-local mode
The workspace MUST show one shared drawing collection across charts with the same venue, market type, and symbol by default. When sharing is disabled for a market, each chart MUST show and edit only its own local collection. Changing sharing mode MUST preserve both collections without copying, merging, or deleting drawings, and charts for different MarketIds MUST remain isolated.

#### Scenario: Share drawings for the same market
- **WHEN** a user creates or edits a drawing while sharing is enabled
- **THEN** every chart for the same venue, market type, and symbol shows the change

#### Scenario: Isolate identical symbols across venues
- **WHEN** Binance BTC/USDT has a shared drawing and the user opens OKX BTC/USDT
- **THEN** the OKX charts do not show the Binance drawing

#### Scenario: Keep local collections isolated
- **WHEN** sharing is disabled and a user edits a drawing on one chart
- **THEN** other charts do not show or receive that local change
- **AND** the shared collection remains unchanged

#### Scenario: Toggle sharing without duplicating drawings
- **WHEN** the user switches sharing off and on repeatedly
- **THEN** the workspace alternates between the existing local and shared collections
- **AND** neither collection is merged, copied, or deleted

#### Scenario: Preserve drawings through timeframe changes
- **WHEN** a chart changes timeframe while displaying shared or local drawings
- **THEN** its drawings remain anchored to their stored market timestamps and prices
