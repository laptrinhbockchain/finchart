# local-backups Specification

## Purpose

Local backups let users move and recover FinChart settings stored in the browser. Backup files contain only supported local configuration records and never provider credentials or restricted market data.

## Requirements

### Requirement: Export supported local settings
The system SHALL export categories, named presets, the latest session, and drawing collections in a versioned JSON backup envelope.

#### Scenario: Export current local data
- **WHEN** a user exports a backup
- **THEN** the file contains the supported local settings and excludes credentials, caches, browser profiles, and source-restricted market data

### Requirement: Preview and explicitly choose import behavior
The system SHALL validate and preview a backup before import and SHALL require an explicit merge or replace mode.

#### Scenario: Cancel a staged import
- **WHEN** a user cancels after previewing a valid backup
- **THEN** no stored data changes

### Requirement: Import backup atomically
The system SHALL validate all records before applying an import and SHALL apply accepted records in one atomic operation.

#### Scenario: Reject invalid or unsupported backup
- **WHEN** a backup is malformed or has an unsupported schema version
- **THEN** the import is rejected and all existing stored data remains unchanged

#### Scenario: Merge records with ID collisions
- **WHEN** a user imports in merge mode and an incoming record has an existing ID
- **THEN** the incoming record replaces the matching category, preset, or drawing record, and a provided latest session replaces the current latest session

#### Scenario: Replace local data
- **WHEN** a user imports in replace mode
- **THEN** categories, presets, session, and drawings are replaced by the validated backup contents
