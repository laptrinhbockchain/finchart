# market-data-service Specification

## Purpose

Defines the local typed boundary through which FinChart discovers instruments, loads historical candles, and receives market updates while preserving provider identity and lifecycle.

## Requirements

### Requirement: Typed market identity and provider capabilities
The service MUST identify each instrument by venue, market type, and native symbol, and MUST expose provider-supported instruments and capabilities using shared typed contracts.

#### Scenario: Distinguish identical symbols on different venues
- **WHEN** two providers expose the same native symbol
- **THEN** each instrument is returned with its own venue and market type

#### Scenario: Look up available instruments
- **WHEN** a client requests instrument lookup
- **THEN** the service returns only instruments registered by providers and their declared capabilities

### Requirement: Validated historical candle requests
The service MUST validate instrument identity, timeframe, and history bounds before calling a provider and MUST return candles in the shared candle format.

#### Scenario: Request valid history
- **WHEN** a client requests history for a registered instrument and supported timeframe
- **THEN** the service returns that provider's candles in ascending timestamp order

#### Scenario: Reject invalid market input
- **WHEN** a client requests an unknown instrument or unsupported timeframe
- **THEN** the service returns a structured 4xx error identifying the invalid input

#### Scenario: Preserve provider failure
- **WHEN** the selected provider rejects or fails a history request
- **THEN** the service returns a structured provider error without switching venues

### Requirement: Shared upstream subscriptions
The service MUST share one upstream stream for subscribers with the same instrument and timeframe and release it after the final subscriber leaves.

#### Scenario: Add two subscribers for one stream
- **WHEN** two clients subscribe to the same instrument and timeframe
- **THEN** both receive updates from one upstream subscription

#### Scenario: Remove the final subscriber
- **WHEN** the last client unsubscribes or disconnects
- **THEN** the service releases the upstream subscription and its resources

#### Scenario: Reject invalid stream input
- **WHEN** a client subscribes to an unknown instrument or unsupported timeframe
- **THEN** the service returns a structured subscription error and creates no upstream subscription

### Requirement: Correlated WebSocket stream protocol
The service MUST accept explicit subscription and unsubscription messages and associate each update or error with the relevant subscription.

#### Scenario: Subscribe and receive an update
- **WHEN** a client sends a valid subscribe message
- **THEN** the service acknowledges it and streams typed candle events for that subscription

#### Scenario: Unsubscribe one of several streams
- **WHEN** a client unsubscribes using a subscription identifier
- **THEN** only that subscription stops receiving events

### Requirement: Cancellation and stale response isolation
The service MUST propagate request cancellation to providers and MUST NOT emit results for canceled or released subscriptions.

#### Scenario: Cancel an in-flight history request
- **WHEN** the client disconnects or cancels before history completes
- **THEN** the provider receives cancellation and the abandoned result is not delivered

#### Scenario: Release a stream before a delayed update
- **WHEN** a subscription is released while provider work is in flight
- **THEN** late events for that subscription are discarded

### Requirement: Structured boundary errors
The service MUST represent validation, not-found, provider, rate-limit, and internal failures with stable error codes and safe messages.

#### Scenario: Return a rate-limited provider result
- **WHEN** a provider reports a rate limit
- **THEN** the service preserves the rate-limit code and retry metadata when available

#### Scenario: Avoid exposing secrets in errors
- **WHEN** a provider error contains credentials or tokens
- **THEN** the client-visible error and service logs do not expose those secrets

### Requirement: Local service security and lifecycle
The service MUST bind to loopback by default, enforce configured browser origins, and clean up provider resources during shutdown.

#### Scenario: Start with local defaults
- **WHEN** the service starts without an explicit host configuration
- **THEN** it listens only on the loopback interface

#### Scenario: Reject an untrusted browser origin
- **WHEN** an HTTP or WebSocket browser request has an origin outside the configured allowlist
- **THEN** the service rejects the request before accessing a provider

#### Scenario: Shut down with active streams
- **WHEN** the service is closed with active subscriptions
- **THEN** it aborts provider work and releases each upstream subscription

### Requirement: Provider orchestration extension points
The service MUST expose provider registration and lifecycle extension points for rate-limit handling, reconnect, and history backfill without silently changing providers.

#### Scenario: Register and select a provider
- **WHEN** a provider is registered for an instrument
- **THEN** requests for that instrument are routed only to that provider

#### Scenario: Surface recovery hooks
- **WHEN** a provider reports a disconnect or rate-limit condition
- **THEN** the service exposes the recovery state or hook to callers without silently switching venues

### Requirement: Deterministic service verification
The service MUST support deterministic unit and integration tests without live provider credentials or network access.

#### Scenario: Exercise history and stream behavior with a test provider
- **WHEN** service tests use a deterministic mock provider
- **THEN** lookup, validation, history, subscription sharing, cancellation, and cleanup can be verified without external services
