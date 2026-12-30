## ADDED Requirements

### Requirement: Explicit complete layout snapshots
Named layouts MUST store the shared instrument, chart order and count, each chart's timeframe, price display and indicators, drawing state and visible time range.

#### Scenario: Save a layout
- **WHEN** the user presses Save on a named layout
- **THEN** the saved snapshot captures the current chart state and drawings

#### Scenario: Edit without saving
- **WHEN** the user changes charts or drawings without pressing Save
- **THEN** the named layout remains at its last explicitly saved state

### Requirement: Restore independent layouts
Opening a named layout MUST restore its saved chart settings, drawings and visible time range without modifying other named layouts.

#### Scenario: Switch between layouts
- **WHEN** two layouts have different drawings and time ranges and the user opens each
- **THEN** each restores its own saved state
- **AND** editing one does not alter the other saved layout

### Requirement: Read existing configurations
The system MUST continue to load existing valid presets and backups that lack the new layout fields.

#### Scenario: Open a legacy preset
- **WHEN** a valid older preset is opened
- **THEN** the workspace uses compatible defaults for missing fields and preserves the original preset until explicitly saved
