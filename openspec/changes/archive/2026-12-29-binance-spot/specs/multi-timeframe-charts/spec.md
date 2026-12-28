# Spec Delta

## ADDED Requirements

### Requirement: Explicit market source selection and status
The workspace MUST let users choose deterministic sample data or a Binance Spot instrument and MUST show the selected source's loading, available, disconnected, or error state.

#### Scenario: Select a Binance Spot instrument
- **WHEN** the user selects Binance Spot and a listed instrument
- **THEN** every chart displays that same Binance instrument while retaining its independent timeframe

#### Scenario: Show a provider error
- **WHEN** Binance history or streaming fails
- **THEN** the workspace displays the Binance source error and does not silently replace it with sample data or another venue

#### Scenario: Return to sample data
- **WHEN** the user explicitly selects deterministic sample data
- **THEN** all charts display the existing sample instrument and the previous Binance subscriptions are released
