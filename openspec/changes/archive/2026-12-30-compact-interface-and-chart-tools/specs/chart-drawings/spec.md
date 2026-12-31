# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Share drawings by market with isolated chart-local mode
**Reason**: Drawing sharing across charts is removed so drawing creation and edits remain scoped to the chart where the user made them.
**Migration**: Existing shared drawing collections are restored into chart-1 and persisted as a chart-local collection. Other charts no longer display that collection.

#### Scenario: Ignore Delete in an input or dialog
- **WHEN** the Delete key is pressed while an input or dialog has focus
- **THEN** the selected drawing remains unchanged
