# Spec Delta

## ADDED Requirements

### Requirement: SSI daily OHLC requests use date-time boundaries
The system MUST format SSI daily OHLC `from` and `to` query values as `YYYY/MM/DD HH:mm:ss`. The `from` value MUST use the beginning of its Vietnam-calendar date and the `to` value MUST use the end of its Vietnam-calendar date.

#### Scenario: Request daily history from SSI
- **WHEN** the system requests a range of daily OHLC candles from SSI
- **THEN** `from` uses `YYYY/MM/DD 00:00:00` and `to` uses `YYYY/MM/DD 23:59:59` for the corresponding Vietnam-calendar dates
