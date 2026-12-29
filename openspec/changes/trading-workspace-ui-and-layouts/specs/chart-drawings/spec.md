## ADDED Requirements

### Requirement: Icon-based drawing controls
The workspace MUST expose drawing tools through a compact icon toolbar with accessible names and tooltips.

#### Scenario: Select a drawing tool
- **WHEN** the user selects a drawing icon
- **THEN** the corresponding tool becomes active for drawing on the target chart
- **AND** the active tool is visually identifiable

#### Scenario: Use a tool with the keyboard
- **WHEN** the user navigates the toolbar using the keyboard
- **THEN** each tool has an accessible name and can be activated without a pointer
