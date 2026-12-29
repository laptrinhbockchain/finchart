# Spec Delta

## MODIFIED Requirements

### Requirement: Explicit market source selection and status
The workspace MUST let users choose deterministic sample data or a Binance Spot, OKX Spot, or Bybit Spot instrument and MUST show the selected source's loading, available, disconnected, or error state.

#### Scenario: Select a Binance Spot instrument
- **WHEN** the user selects Binance Spot, OKX Spot, or Bybit Spot and a listed instrument
- **THEN** every chart displays that same venue-specific instrument while retaining its independent timeframe

#### Scenario: Show a provider error
- **WHEN** Binance, OKX, or Bybit history or streaming fails
- **THEN** the workspace displays the selected provider's source error and does not silently replace it with sample data or another venue

#### Scenario: Return to sample data
- **WHEN** the user explicitly selects deterministic sample data
- **THEN** all charts display the existing sample instrument and release the previous live provider subscriptions
