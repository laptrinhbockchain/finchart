# chart-drawings Specification

## Purpose

Provides editable chart annotations stored in market time and price coordinates so they stay attached to the intended data when chart views change.

## Requirements

### Requirement: Serializable drawing anchors
Each drawing MUST have a stable ID, a supported type, time/price anchors, style, visibility, and lock state. Stored anchors MUST use market timestamps and prices rather than screen pixels.

#### Scenario: Serialize a drawing
- **WHEN** a user creates a drawing and serializes its model
- **THEN** its ID, type, anchors, style, visibility, and lock state are represented without chart pixel coordinates

### Requirement: Create and render core line tools
The chart workspace MUST support trend lines, horizontal lines, vertical lines, and rays whose rendered positions follow their stored anchors.

#### Scenario: Place a two-anchor line or ray
- **WHEN** the user selects a trend line or ray and completes its two anchor placements
- **THEN** the chart renders the selected tool through those time/price coordinates

#### Scenario: Place a horizontal or vertical line
- **WHEN** the user selects a horizontal or vertical line and places its anchor
- **THEN** the chart renders the line at that anchor's price or time respectively

#### Scenario: Cancel partial placement
- **WHEN** the user cancels a tool after placing only its first required anchor
- **THEN** no drawing is added and no drawing input handler remains active

#### Scenario: Change the chart view
- **WHEN** the user pans, zooms, resizes, or changes timeframe
- **THEN** each drawing remains aligned to its stored time and price anchors

### Requirement: Select and edit drawings
Users MUST be able to select a drawing, drag its anchors, change its color, lock or unlock it, hide or show it, and delete it.

#### Scenario: Drag an unlocked anchor
- **WHEN** the user drags an anchor of a selected unlocked drawing
- **THEN** the drawing's stored anchor changes to the time and price under the pointer
- **AND** the gesture does not pan the chart

#### Scenario: Attempt to edit a locked drawing
- **WHEN** the user drags an anchor of a locked drawing
- **THEN** the stored anchors remain unchanged

#### Scenario: Hide and delete a drawing
- **WHEN** the user hides or deletes a drawing
- **THEN** the hidden or deleted drawing is not rendered
- **AND** hiding preserves the drawing so it can be shown again

### Requirement: Undo drawing changes
Users MUST be able to undo the latest supported drawing creation, edit, visibility, lock, or deletion operation.

#### Scenario: Undo a drawing edit
- **WHEN** the user changes a drawing and then chooses undo
- **THEN** the prior drawing state is restored

#### Scenario: Undo a drawing creation
- **WHEN** the user creates a drawing and then chooses undo
- **THEN** that drawing is removed
