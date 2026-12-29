## MODIFIED Requirements

### Requirement: Same-symbol multi-chart workspace
The workspace MUST render one to four charts at the same time, and every chart MUST display the workspace's single symbol.

#### Scenario: Open the four-chart workspace
- **WHEN** the user opens the chart workspace
- **THEN** four charts for the same displayed symbol render simultaneously

#### Scenario: Keep the workspace within its chart limit
- **WHEN** the workspace adds or removes charts
- **THEN** it displays between one and four charts

## ADDED Requirements

### Requirement: Independent price display types
Each chart MUST offer Candlestick, Line and Area price displays independently of other charts.

#### Scenario: Change one price display
- **WHEN** a user changes a chart from Candlestick to Line or Area
- **THEN** it plots closing prices for that chart and retains its timeframe, indicators, drawings and synchronized time range
- **AND** other charts retain their display types
