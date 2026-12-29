# chart-drawings Specification

## Purpose

Provides editable chart annotations stored in market time and price coordinates so they stay attached to the intended data when chart views change.

## Requirements

### Requirement: Serializable drawing anchors
Each drawing MUST have a stable ID, a supported type, the anchors and text content required by that type, style, visibility, and lock state. Stored anchors MUST use market timestamps and prices rather than screen pixels.

#### Scenario: Serialize a drawing
- **WHEN** a user creates a drawing and serializes its model
- **THEN** its ID, type, anchors, style, visibility, and lock state are represented without chart pixel coordinates
- **AND** text annotations include their text content

### Requirement: Create and render core line tools
The chart workspace MUST support trend lines, horizontal lines, vertical lines, rays, parallel channels, rectangles, ellipses, polylines, arrows, and text annotations whose rendered positions follow their stored anchors.

#### Scenario: Place a two-anchor line or ray
- **WHEN** the user selects a trend line or ray and completes its two anchor placements
- **THEN** the chart renders the selected tool through those time/price coordinates

#### Scenario: Place a rectangle, ellipse, or arrow
- **WHEN** the user selects one of these tools and places its two anchors
- **THEN** the chart renders that drawing through the selected time/price coordinates

#### Scenario: Place a parallel channel
- **WHEN** the user selects a parallel channel and places its baseline endpoints and width anchor
- **THEN** the chart renders two parallel edges using the baseline and offset

#### Scenario: Place a horizontal or vertical line
- **WHEN** the user selects a horizontal or vertical line and places its anchor
- **THEN** the chart renders the line at that anchor's price or time respectively

#### Scenario: Place a text annotation
- **WHEN** the user selects the text tool and places its anchor
- **THEN** the chart renders the entered text at the selected time and price

#### Scenario: Cancel partial placement
- **WHEN** the user cancels a tool after placing only its first required anchor
- **THEN** no drawing is added and no drawing input handler remains active

#### Scenario: Change the chart view
- **WHEN** the user pans, zooms, resizes, or changes timeframe
- **THEN** each drawing remains aligned to its stored time and price anchors

### Requirement: Select and edit drawings
Users MUST be able to select a drawing, drag its anchors, change its color, lock or unlock it, hide or show it, and delete it. Anchor edits MUST preserve tool-specific geometry constraints.

#### Scenario: Drag an unlocked anchor
- **WHEN** the user drags an anchor of a selected unlocked drawing
- **THEN** the drawing's stored anchor changes to the time and price under the pointer
- **AND** the gesture does not pan the chart

#### Scenario: Attempt to edit a locked drawing
- **WHEN** the user drags an anchor of a locked drawing
- **THEN** the stored anchors remain unchanged

#### Scenario: Select a shape body
- **WHEN** the user clicks the visible body or boundary of a drawing
- **THEN** the drawing becomes selected and the chart does not pan

#### Scenario: Edit text content
- **WHEN** the user changes the text of an unlocked text annotation
- **THEN** the annotation renders the updated content at its stored anchor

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

### Requirement: Complete or cancel multi-anchor drawings
The drawing workspace MUST provide an explicit completion gesture for variable-anchor polylines and cancel incomplete drawings without leaving partial objects.

#### Scenario: Finish a polyline
- **WHEN** the user places at least two polyline points and presses Enter
- **THEN** one polyline containing those points is added to the chart

#### Scenario: Cancel a partial polyline
- **WHEN** the user presses Escape while placing a polyline
- **THEN** no polyline is added and the drawing tool returns to selection mode

### Requirement: Preserve parallel channel geometry
A parallel channel MUST retain parallel edges when any baseline or width anchor is edited.

#### Scenario: Edit a channel baseline anchor
- **WHEN** the user drags either baseline anchor
- **THEN** the second edge is recalculated with the same offset vector and remains parallel to the baseline

#### Scenario: Edit a channel width anchor
- **WHEN** the user drags the width anchor
- **THEN** the channel width changes while both edges remain parallel

### Requirement: Validate shape geometry
The drawing workspace MUST reject non-finite anchors and degenerate shapes before adding them to a chart.

#### Scenario: Reject a zero-size shape
- **WHEN** the user attempts to finish a rectangle, ellipse, arrow, or parallel channel whose defining points collapse to zero size
- **THEN** no invalid drawing is added

#### Scenario: Reject invalid polyline points
- **WHEN** a polyline contains fewer than two distinct finite points at completion
- **THEN** no invalid drawing is added
