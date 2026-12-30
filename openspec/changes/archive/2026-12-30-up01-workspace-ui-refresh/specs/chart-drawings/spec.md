# Spec Delta

## MODIFIED Requirements

### Requirement: Icon-based drawing controls
The workspace MUST expose one shared vertical drawing toolbar on the left side for all charts instead of repeating the complete toolbar in each chart. The toolbar MUST use icons and group related tools under clear categories, including Trendline, Shapes, Fibonacci, Position, and Measurements. Each tool MUST have an accessible name and tooltip, and the active tool MUST be visually identifiable.

#### Scenario: Select a drawing tool
- **WHEN** the user opens a drawing-tool group and selects a tool
- **THEN** that tool becomes active for drawing on any chart
- **AND** the selected state is visually identifiable

#### Scenario: Use a tool with the keyboard
- **WHEN** the user navigates the shared vertical toolbar using the keyboard
- **THEN** each group and tool can be reached and activated without a pointer


## MODIFIED Requirements

### Requirement: Undo drawing changes
Users MUST be able to undo the latest supported drawing creation, edit, visibility, lock, or deletion operation with Ctrl+Z or Command+Z while the relevant chart is focused. The workspace MUST NOT show a per-chart Undo button.

#### Scenario: Undo a drawing edit
- **WHEN** a user changes a drawing and then chooses undo
- **THEN** the prior drawing state is restored

#### Scenario: Undo a drawing creation
- **WHEN** a user creates a drawing and then chooses undo
- **THEN** that drawing is removed

#### Scenario: Undo from the keyboard
- **WHEN** the focused chart receives Ctrl+Z or Command+Z outside an input control
- **THEN** the latest supported drawing operation on that chart is undone
