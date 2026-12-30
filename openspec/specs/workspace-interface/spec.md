# workspace-interface Specification

## Purpose

Define a compact chart workspace and separate management view that preserve usable chart space across screen sizes.

## Requirements

### Requirement: Compact chart workspace
The workspace MUST keep category selection, symbol selection and Add chart in the main chart selection bar.

#### Scenario: Open the workspace
- **WHEN** the user opens the workspace
- **THEN** the chart selection bar shows category, symbol and Add chart

### Requirement: Separate management view
The workspace MUST provide navigation to a separate management view for source selection, category management, presets, backups and drawing-sharing settings.

#### Scenario: Manage local settings
- **WHEN** the user opens management and returns to the workspace
- **THEN** the existing management operations remain available and the workspace state is retained

### Requirement: Use available screen space
The workspace MUST use the available viewport for charts and keep controls reachable at narrow and wide screen sizes.

#### Scenario: Resize the workspace
- **WHEN** the viewport changes size
- **THEN** charts resize to the available space and controls remain accessible without covering chart content
