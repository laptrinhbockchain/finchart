# Spec Delta

## ADDED Requirements

### Requirement: Progressive older SSI daily history
The system MUST retrieve older authorized SSI daily candles in bounded ranges when requested, continuing toward the security's earliest available trading date without limiting history to the initial load window.

#### Scenario: Request an older SSI history page
- **WHEN** an authorized chart requests SSI daily history before its earliest loaded candle
- **THEN** the system returns available candles in the requested range, in ascending order, while preserving the verified adjustment convention

#### Scenario: Extend SSI history across multiple windows
- **WHEN** a user continues navigating toward older SSI history across successive provider pages
- **THEN** the system makes bounded requests, merges each unique trading date once, and retains the accumulated history

#### Scenario: SSI has no older history
- **WHEN** SSI returns no candles before the earliest loaded trading date
- **THEN** the system reports that edge as exhausted and does not repeatedly request the same empty range
