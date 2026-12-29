# Proposal

## Why

The integrated FinChart workspace now has charts, providers, indicators, drawings, categories, presets, and backups, but its supported checks and runtime limits need one reproducible release record. This change establishes a repeatable verification command and documents evidence and access limits without changing application behavior.

## What Changes

- Add a root verification command for unit, type, build, and browser checks.
- Document fresh local setup, provider environment variables, acceptance evidence, live-provider results, performance measurements, and unresolved limitations.
- Add focused browser smoke coverage for keyboard use, responsive layout, invalid backup errors, chart cleanup, and fixture startup.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This change adds verification and documentation only; it does not change product behavior.

## Impact

Affected areas are root npm scripts, README setup instructions, testing evidence, browser smoke tests, and release-quality documentation. No runtime provider configuration or application data model changes are intended.
