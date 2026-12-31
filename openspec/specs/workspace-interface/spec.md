# workspace-interface Specification

## Purpose

Define a compact chart workspace and separate management view that preserve usable chart space across screen sizes.

## Requirements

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

### Requirement: Separate management view
The workspace MUST provide navigation to a separate management view for source selection and Watchlist management. The management view MUST NOT provide drawing-sharing settings, named preset controls, or backup import/export controls.

#### Scenario: Manage local settings
- **WHEN** the user opens management and returns to the workspace
- **THEN** source selection and Watchlist management remain available
- **AND** the workspace state is retained
- **AND** no drawing-sharing controls are shown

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

### Requirement: Automatically save the current workspace
The application MUST automatically save the latest workspace session locally and restore it after reload. The workspace MUST NOT show named preset controls, a manual Save control, or backup import/export controls.

#### Scenario: Restore the latest workspace after reload
- **WHEN** the user changes chart count, timeframe, price display, indicators, drawings, or visible range and reloads the application
- **THEN** the latest workspace state is restored without a manual Save action

#### Scenario: Keep preset and backup controls out of the interface
- **WHEN** the user views the workspace or Workspace management
- **THEN** no named preset selector, manual Save control, or backup import/export action is available

### Requirement: Fullscreen an individual chart
Each chart MUST provide a control to enter fullscreen for that chart, and the user MUST be able to exit fullscreen with Escape.

#### Scenario: Enter and exit chart fullscreen
- **WHEN** the user activates a chart's fullscreen control
- **THEN** only that chart enters fullscreen
- **AND WHEN** the user presses Escape
- **THEN** the chart returns to the workspace layout

### Requirement: Compact chart display controls
The price-display selector MUST fit the compact chart header and action area without oversized text.

#### Scenario: Use compact display controls
- **WHEN** the user views a chart header
- **THEN** the Candlestick, Line, and Area selector uses compact text sizing

### Requirement: Keep chart attribution in the workspace footer
The workspace MUST hide the default Lightweight Charts attribution logo inside each chart only when a compact footer attribution remains visible. The footer attribution MUST include the Lightweight Charts NOTICE text and a link to TradingView.

#### Scenario: Show compact footer attribution
- **WHEN** the user views the workspace with charts
- **THEN** each chart omits the default attribution logo
- **AND** the footer shows a compact, accessible TradingView attribution icon and link with the required notice
