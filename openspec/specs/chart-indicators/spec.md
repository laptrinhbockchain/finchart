# chart-indicators Specification

## Purpose

Provides independent technical indicator views for each chart in the FinChart workspace, including configuration, visibility, and updates as candle data changes.

## Requirements

### Requirement: Per-chart indicator instances
Each chart MUST maintain its own collection of indicator instances and settings. Users MUST be able to add multiple instances of SMA, EMA, RSI, MACD, Bollinger Bands, ATR, and Volume, edit supported parameters and colors, toggle visibility, and remove an instance.

#### Scenario: Configure indicators on separate charts
- **WHEN** a user adds RSI to one chart and EMA to another, then edits or hides either instance
- **THEN** only the selected chart's indicator configuration and rendering change

#### Scenario: Remove an indicator instance
- **WHEN** a user removes an indicator from a chart
- **THEN** its rendered output is removed and the chart retains all other indicator instances

### Requirement: Indicator calculation and warm-up behavior
Indicator output MUST follow the selected indicator's calculation contract and MUST not present unavailable warm-up values as valid numbers.

#### Scenario: Calculate a three-period SMA
- **WHEN** a three-period SMA is calculated for closes 1, 2, 3, 4, and 5
- **THEN** its available values are 2, 3, and 4, while earlier warm-up values remain unavailable

#### Scenario: Insufficient history
- **WHEN** the chart has fewer candles than an indicator requires for warm-up
- **THEN** the indicator shows an insufficient-history or unavailable state and does not display invalid values as valid output

### Requirement: Indicator data updates
Visible indicator output MUST reflect the chart's current candle data, including updates to the open candle, appended closed candles, and timeframe changes, without duplicate output points.

#### Scenario: Update an open candle and append a closed candle
- **WHEN** an open candle changes and a later closed candle is appended
- **THEN** indicator output reflects the updated data once per candle time and matches its fixed reference within the documented numeric tolerance

#### Scenario: Change chart timeframe
- **WHEN** a chart changes timeframe
- **THEN** its indicator output is recalculated from that chart's new timeframe candles and settings on other charts remain unchanged

### Requirement: Indicator resources follow chart lifecycle
Indicator rendering resources MUST be removed when an instance is removed or its chart is unmounted, and hidden indicators MUST not remain visibly rendered.

#### Scenario: Hide and show an indicator
- **WHEN** a user hides an indicator and later shows it
- **THEN** its output is absent while hidden and restored from the current chart data when shown

#### Scenario: Unmount a chart
- **WHEN** a chart with indicators is removed from the workspace
- **THEN** its indicator series, panes, and subscriptions are cleaned up and no longer affect remaining charts

### Requirement: Per-chart indicator picker
Each chart MUST provide an Add Indicator icon that opens a popup to select a supported indicator and its parameters for that chart.

#### Scenario: Add an indicator
- **WHEN** the user opens Add Indicator on chart 2 and confirms a selection
- **THEN** only chart 2 receives the new indicator

### Requirement: Indicator settings popup
The workspace MUST expose a popup for editing the supported parameters and color of an existing indicator. The popup MUST apply changes only to the configured indicator instance.

#### Scenario: Change indicator parameters
- **WHEN** the user edits and applies valid settings for an indicator
- **THEN** the chart recalculates that indicator with the new settings
- **AND** other indicator instances retain their settings

#### Scenario: Enter invalid parameters
- **WHEN** the user enters an invalid period or other unsupported value
- **THEN** the popup identifies the invalid input and does not apply it

### Requirement: Identify indicators and reveal instance actions
Each visible indicator pane MUST show the indicator name and basic configured parameters at its left edge. Configure and remove actions MUST appear on hover or keyboard focus and MUST target only the represented indicator instance on its chart.

#### Scenario: Identify an indicator without hovering
- **WHEN** an indicator pane is visible and the pointer is elsewhere
- **THEN** its name and basic configured parameters remain visible at the left edge of the pane
- **AND** configure and remove actions are not shown as a persistent button row

#### Scenario: Reveal indicator actions on hover or focus
- **WHEN** the user hovers over or moves keyboard focus to an indicator label
- **THEN** configure and remove actions appear with accessible names
- **AND** moving the pointer and focus away hides those actions

#### Scenario: Configure the represented indicator
- **WHEN** the user activates configure from an indicator label
- **THEN** the existing configuration flow opens for that indicator instance
- **AND** changes affect only that instance

#### Scenario: Remove the represented indicator
- **WHEN** the user activates remove from an indicator label
- **THEN** only that indicator instance and its rendered output are removed
