## ADDED Requirements

### Requirement: Per-chart indicator picker
Each chart MUST provide an Add Indicator icon that opens a popup to select a supported indicator and its parameters for that chart.

#### Scenario: Add an indicator
- **WHEN** the user opens Add Indicator on chart 2 and confirms a selection
- **THEN** only chart 2 receives the new indicator

### Requirement: Indicator settings popup
The workspace MUST expose a popup for editing the supported parameters and color of an existing indicator.

#### Scenario: Change indicator parameters
- **WHEN** the user edits and applies valid settings for an indicator
- **THEN** the chart recalculates that indicator with the new settings
- **AND** other indicator instances retain their settings

#### Scenario: Enter invalid parameters
- **WHEN** the user enters an invalid period or other unsupported value
- **THEN** the popup identifies the invalid input and does not apply it
