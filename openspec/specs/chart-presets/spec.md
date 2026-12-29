# chart-presets Specification

## Purpose

Chart presets let users keep named workspace configurations and restore the latest working session across reloads. Saved configurations remain independent from the session currently being edited.

## Requirements

### Requirement: Manage named chart presets
The system SHALL allow users to save, open, rename, duplicate, delete, and explicitly overwrite named chart presets.

#### Scenario: Open and edit a preset
- **WHEN** a user opens a named preset and changes the workspace
- **THEN** the named preset remains unchanged until the user explicitly overwrites it

#### Scenario: Duplicate and delete a preset
- **WHEN** a user duplicates or deletes a named preset
- **THEN** only the selected preset record is created or removed and unrelated presets and drawings remain available

### Requirement: Preserve workspace configuration
The system SHALL persist chart count and order, instrument, each chart's timeframe and indicators, drawing collection references, and drawing sharing state in a versioned configuration.

#### Scenario: Restore a named configuration
- **WHEN** a valid preset is opened
- **THEN** the workspace restores its chart configuration and reloads current market data for the saved instruments

### Requirement: Autosave the latest workspace session
The system SHALL autosave the current workspace separately from named presets and restore the latest valid session on reload.

#### Scenario: Reload the latest session
- **WHEN** the application starts with a valid saved session
- **THEN** it restores that session without modifying any named preset

### Requirement: Handle unsupported or invalid saved configurations
The system SHALL reject unsupported or malformed saved configurations without replacing the current valid workspace.

#### Scenario: Invalid record is encountered
- **WHEN** an invalid or unsupported preset or session is read
- **THEN** the current workspace remains usable and the invalid record is not applied
