# chart-drawings Specification

## Purpose

Provides editable chart annotations stored in market time and price coordinates so they stay attached to the intended data when chart views change.

## Requirements

### Requirement: Serializable drawing anchors
Each drawing MUST have a stable ID, a supported type, the anchors and tool parameters required by that type, style, visibility, and lock state. Stored anchors MUST use market timestamps and prices rather than screen pixels.

#### Scenario: Serialize a drawing
- **WHEN** a user creates a drawing and serializes its model
- **THEN** its ID, type, anchors, style, visibility, and lock state are represented without chart pixel coordinates
- **AND** text annotations include their text content
- **AND** Fibonacci drawings include their configured levels

### Requirement: Create and render core line tools
The chart workspace MUST support trend lines, horizontal lines, vertical lines, rays, parallel channels, rectangles, ellipses, polylines, arrows, text annotations, Fibonacci retracements and extensions, long and short position ranges, and price and time measurements whose rendered positions follow their stored anchors.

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

#### Scenario: Place a Fibonacci retracement
- **WHEN** the user places two price anchors and configures retracement levels
- **THEN** the chart renders each level at the configured interpolation between those anchor prices

#### Scenario: Place a Fibonacci extension
- **WHEN** the user places an impulse start, impulse end, and pullback anchor
- **THEN** the chart renders each configured extension from the pullback price using the impulse price distance

#### Scenario: Place a position range
- **WHEN** the user places entry, stop, and target anchors for a long or short position
- **THEN** the chart renders the risk and reward regions and displays their price distances and reward/risk ratio

#### Scenario: Place a price measurement
- **WHEN** the user places two price anchors
- **THEN** the chart displays the signed price difference, absolute distance, and percentage relative to the first price

#### Scenario: Place a time measurement
- **WHEN** the user places two time anchors
- **THEN** the chart displays the absolute elapsed time in readable units regardless of anchor order

#### Scenario: Cancel partial placement
- **WHEN** the user cancels a tool after placing only its first required anchor
- **THEN** no drawing is added and no drawing input handler remains active

#### Scenario: Change the chart view
- **WHEN** the user pans, zooms, resizes, or changes timeframe
- **THEN** each drawing remains aligned to its stored time and price anchors

### Requirement: Select and edit drawings
Users MUST be able to select a drawing, drag its anchors, change its color, lock or unlock it, hide or show it, delete it, and edit tool-specific parameters. Anchor edits MUST preserve tool-specific geometry constraints. Completing a drawing MUST return the chart to selection mode. Drawings MUST be stored and rendered only on the chart where they were created. Selecting a drawing MUST show a floating toolbar near that drawing with the applicable editing actions.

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
- **AND** a floating toolbar for that drawing appears near the drawing

#### Scenario: Pan from empty chart space
- **WHEN** the user drags an empty area of a chart in selection mode
- **THEN** the chart pans
- **AND** no drawing is selected or edited

#### Scenario: Return to selection after placement
- **WHEN** the user completes placement of a drawing
- **THEN** the drawing is added to the chart
- **AND** the chart returns to selection mode

#### Scenario: Keep drawing edits on the owning chart
- **WHEN** the user selects, edits, locks, hides, configures, or deletes a drawing
- **THEN** only that drawing on its owning chart is affected
- **AND** drawings on other charts remain unchanged

#### Scenario: Edit text content
- **WHEN** the user changes the text of an unlocked text annotation
- **THEN** the annotation renders the updated content at its stored anchor

#### Scenario: Edit Fibonacci levels
- **WHEN** the user changes the configured levels of an unlocked Fibonacci drawing
- **THEN** the chart renders the updated levels without changing its anchors

#### Scenario: Hide and delete a drawing
- **WHEN** the user hides or deletes a drawing
- **THEN** the hidden or deleted drawing is not rendered
- **AND** hiding preserves the drawing so it can be shown again

### Requirement: Undo drawing changes
Users MUST be able to undo the latest supported drawing creation, edit, visibility, lock, or deletion operation with Ctrl+Z or Command+Z while the relevant chart is focused and focus is outside an input control. The workspace MUST NOT show a per-chart Undo button.

#### Scenario: Undo a drawing edit
- **WHEN** the user changes a drawing and presses Ctrl+Z or Command+Z while its chart is focused
- **THEN** the prior drawing state is restored

#### Scenario: Undo a drawing creation
- **WHEN** the user creates a drawing and presses Ctrl+Z or Command+Z while its chart is focused
- **THEN** that drawing is removed

#### Scenario: Undo from the keyboard
- **WHEN** the focused chart receives Ctrl+Z or Command+Z outside an input control
- **THEN** the latest supported drawing operation on that chart is undone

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
The drawing workspace MUST reject non-finite anchors, invalid tool parameters, and degenerate drawings before adding them to a chart.

#### Scenario: Reject a zero-size shape
- **WHEN** the user attempts to finish a rectangle, ellipse, arrow, or parallel channel whose defining points collapse to zero size
- **THEN** no invalid drawing is added

#### Scenario: Reject invalid polyline points
- **WHEN** a polyline contains fewer than two distinct finite points at completion
- **THEN** no invalid drawing is added

#### Scenario: Reject invalid Fibonacci or position parameters
- **WHEN** configured levels are non-finite, a position has zero risk, or long/short anchors contradict their direction
- **THEN** no invalid drawing or non-finite calculation is rendered

### Requirement: Calculate Fibonacci levels
Fibonacci retracement and extension tools MUST render finite prices from their anchors and configured numeric levels.

#### Scenario: Calculate retracement prices
- **WHEN** anchors have prices 100 and 200 with levels 0, 0.5, and 1
- **THEN** the rendered level prices are 100, 150, and 200

#### Scenario: Calculate extension prices
- **WHEN** impulse prices are 100 and 200, the pullback price is 150, and levels are 0.5 and 1.5
- **THEN** the rendered extension prices are 200 and 300

### Requirement: Calculate long and short position ranges
Position tools MUST validate entry, stop, and target ordering and report risk, reward, percentages, and reward/risk ratio in price units.

#### Scenario: Calculate a long position
- **WHEN** entry is 100, stop is 90, and target is 120
- **THEN** risk is 10, reward is 20, risk is 10 percent, reward is 20 percent, and reward/risk is 2

#### Scenario: Calculate a short position
- **WHEN** entry is 100, stop is 110, and target is 80
- **THEN** risk is 10, reward is 20, risk is 10 percent, reward is 20 percent, and reward/risk is 2

### Requirement: Measure price and elapsed time
Measurement tools MUST report finite price and elapsed-time differences with units and handle anchors placed in either order.

#### Scenario: Measure reversed anchors
- **WHEN** the first anchor is later in time and lower in price than the second anchor
- **THEN** the price difference retains its sign and percentage basis while elapsed time is displayed as a non-negative duration

### Requirement: Icon-based drawing controls
The workspace MUST expose one shared vertical drawing toolbar on the left side for all charts instead of repeating the complete toolbar in each chart. The toolbar MUST use icons and group related tools under clear categories, including Selection, Trendline, Shapes, Fibonacci, Position, and Measurements. Each tool MUST have an accessible name and tooltip, and the active tool MUST be visually identifiable.

#### Scenario: Select a drawing tool
- **WHEN** the user opens a drawing-tool group and selects a tool
- **THEN** that tool becomes active for drawing on any chart
- **AND** the active tool is visually identifiable

#### Scenario: Use a tool with the keyboard
- **WHEN** the user navigates the shared vertical toolbar using the keyboard
- **THEN** each group and tool can be reached and activated without a pointer

### Requirement: Keep drawings local to one chart
The workspace MUST NOT share drawings across charts. Drawing creation, selection, editing, and deletion MUST affect only the chart where the drawing was created.

#### Scenario: Create a drawing on one chart
- **WHEN** the user creates a drawing on a chart
- **THEN** the drawing appears only on that chart
- **AND** the same market on other charts has no copy of the drawing

#### Scenario: Restore a legacy shared drawing collection
- **WHEN** the workspace loads a saved shared drawing collection from an earlier version
- **THEN** the collection is restored to the first chart in the saved workspace
- **AND** the drawing is saved as chart-local data thereafter

### Requirement: Delete a selected drawing from the keyboard
The user MUST be able to delete the selected drawing with Delete while its owning chart receives keyboard interaction. Delete MUST NOT remove a drawing while focus is in an input or dialog.

#### Scenario: Delete from the focused chart
- **WHEN** a drawing is selected and its chart receives the Delete key outside an input or dialog
- **THEN** the selected drawing is removed from that chart

#### Scenario: Ignore Delete in an input or dialog
- **WHEN** the Delete key is pressed while an input or dialog has focus
- **THEN** the selected drawing remains unchanged
