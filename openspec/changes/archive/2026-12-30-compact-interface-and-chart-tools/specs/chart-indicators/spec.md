# Spec Delta

## MODIFIED Requirements

### Requirement: Indicator settings popup
The workspace MUST expose a popup for editing the supported parameters and color of an existing indicator. The popup MUST apply changes only to the configured indicator instance.

#### Scenario: Change indicator parameters
- **WHEN** the user edits and applies valid settings for an indicator
- **THEN** the chart recalculates that indicator with the new settings
- **AND** other indicator instances retain their settings

#### Scenario: Enter invalid parameters
- **WHEN** the user enters an invalid period or other unsupported value
- **THEN** the popup identifies the invalid input and does not apply it

## ADDED Requirements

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
