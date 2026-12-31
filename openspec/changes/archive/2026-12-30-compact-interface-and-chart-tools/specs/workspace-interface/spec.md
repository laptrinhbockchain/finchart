# Spec Delta

## MODIFIED Requirements

### Requirement: Compact chart workspace
The workspace MUST keep built-in market Category selection, symbol selection, and Add chart in the main chart selection bar. The Category and symbol controls MUST remain understandable without separate visible field labels, and symbol search MUST be available from the symbol picker. The symbol list MUST have a constrained height and MUST scroll within its available sidebar area when its contents exceed that height.

#### Scenario: Open the workspace
- **WHEN** the user opens the workspace
- **THEN** the chart selection bar shows the market Category, a symbol picker with search, and Add chart
- **AND** no separate visible Category or Symbol labels take space in the bar

#### Scenario: Browse a long symbol list
- **WHEN** the symbol list contains more entries than fit in its available height
- **THEN** the list area scrolls independently within the sidebar
- **AND** the list does not extend over the chart workspace

### Requirement: Use available screen space
The workspace MUST use the available viewport for charts and keep controls reachable at narrow and wide screen sizes. A user MUST be able to show or hide the right-side Watchlist panel without losing chart access. The interface MUST favor recognizable icons over text labels when the icon communicates the action clearly, while retaining text needed to identify items, explain values, or clarify actions.

#### Scenario: Resize the workspace
- **WHEN** the viewport changes size
- **THEN** charts resize to the available space and controls remain accessible without covering chart content

#### Scenario: Hide or show Watchlists
- **WHEN** the user activates the side-panel icon at the right edge of the workspace
- **THEN** the panel is hidden or shown at the right side of the workspace
- **AND** the chart area uses the available width

#### Scenario: Prefer clear icons in compact controls
- **WHEN** a compact workspace action has a recognizable icon
- **THEN** the action uses the icon without redundant visible text
- **AND** accessible naming remains available to assistive technology

### Requirement: Separate management view
The workspace MUST provide navigation to a separate management view for source selection and Watchlist management. The management view MUST NOT provide drawing-sharing settings, named preset controls, or backup import/export controls.

#### Scenario: Manage local settings
- **WHEN** the user opens management and returns to the workspace
- **THEN** source selection and Watchlist management remain available
- **AND** the workspace state is retained
- **AND** no drawing-sharing controls are shown

## REMOVED Requirements

### Requirement: Provide one shared indicator action pair
**Reason**: Indicator controls are now shown with each indicator instance instead of a shared workspace action pair.
**Migration**: Hover or focus the indicator label to reveal its Settings and Remove actions.
