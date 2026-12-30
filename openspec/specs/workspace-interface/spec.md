# workspace-interface Specification

## Purpose

Define a compact chart workspace and separate management view that preserve usable chart space across screen sizes.

## Requirements

### Requirement: Compact chart workspace
The workspace MUST keep built-in market Category selection, symbol selection, and Add chart in the main chart selection bar. The Category and symbol controls MUST remain understandable without separate visible field labels, and symbol search MUST be available from the symbol picker.

#### Scenario: Open the workspace
- **WHEN** the user opens the workspace
- **THEN** the chart selection bar shows the market Category, a symbol picker with search, and Add chart
- **AND** no separate visible Category or Symbol labels take space in the bar

### Requirement: Separate management view
The workspace MUST provide navigation to a separate management view for source selection, Watchlist management, and drawing-sharing settings. The management view MUST NOT provide named preset controls or backup import/export controls.

#### Scenario: Manage local settings
- **WHEN** the user opens management and returns to the workspace
- **THEN** the existing management operations remain available and the workspace state is retained

### Requirement: Use available screen space
The workspace MUST use the available viewport for charts and keep controls reachable at narrow and wide screen sizes. A user MUST be able to show or hide the right-side Watchlist panel without losing chart access.

#### Scenario: Resize the workspace
- **WHEN** the viewport changes size
- **THEN** charts resize to the available space and controls remain accessible without covering chart content

#### Scenario: Hide or show Watchlists
- **WHEN** the user activates the side-panel icon at the right edge of the workspace
- **THEN** the panel is hidden or shown at the right side of the workspace
- **AND** the chart area uses the available width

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

### Requirement: Provide one shared indicator action pair
The workspace MUST show only one accessible Settings and Remove icon pair on the left tool rail for all chart indicators. Both actions MUST be disabled and visually dim when no visible indicator is selected. Clicking a visible indicator pane MUST select that indicator and enable the pair. Settings MUST open the existing configuration flow for the selected instance, and Remove MUST remove only that instance. The separate row of Settings, Hide, and Remove text buttons MUST not be shown.

#### Scenario: Keep actions dim until an indicator is selected
- **WHEN** no visible indicator is selected
- **THEN** the single workspace Settings and Remove icon pair is dim and disabled

#### Scenario: Configure the selected indicator
- **WHEN** the user selects an indicator pane on any chart and activates the shared Settings icon
- **THEN** the existing settings dialog opens for that indicator instance
- **AND** changes affect only that indicator instance

#### Scenario: Remove the selected indicator
- **WHEN** the user selects an indicator pane on any chart and activates the shared Remove icon
- **THEN** only that indicator instance and its rendered output are removed

#### Scenario: Identify indicator actions accessibly
- **WHEN** the user navigates chart actions with assistive technology or keyboard focus
- **THEN** the shared Settings and Remove icons expose accessible names and tooltips

### Requirement: Keep chart attribution in the workspace footer
The workspace MUST hide the default Lightweight Charts attribution logo inside each chart only when a compact footer attribution remains visible. The footer attribution MUST include the Lightweight Charts NOTICE text and a link to TradingView.

#### Scenario: Show compact footer attribution
- **WHEN** the user views the workspace with charts
- **THEN** each chart omits the default attribution logo
- **AND** the footer shows a compact, accessible TradingView attribution icon and link with the required notice
