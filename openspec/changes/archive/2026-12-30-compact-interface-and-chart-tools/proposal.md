# Proposal

## Why

The workspace still makes long symbol lists and chart controls harder to scan than necessary. Drawing and indicator controls also take space away from chart content or affect the wrong scope, so this change makes common chart interactions clearer and local to the relevant chart.

## What Changes

- Add an icon-first interface guideline to `AGENTS.md`, retaining text where labels or values are needed for clarity.
- Limit the symbol list height and let its contents scroll within the available sidebar space.
- Return to selection mode after completing a drawing. Dragging a drawing edits it, while dragging empty chart space pans.
- Show drawing controls in a floating toolbar near the selected drawing, including applicable style, lock, settings, and delete actions.
- Keep drawing selection, editing, and deletion local to the chart that owns the drawing. Delete works only while that chart receives keyboard input, outside inputs and dialogs.
- Remove the cross-chart drawing sharing control and behavior. Existing shared drawing records are restored into the first chart in the saved workspace because legacy shared records do not identify an owning chart.
- Keep indicator names and basic parameters visible at the left of each indicator pane. Reveal configure and remove actions on hover and scope them to the represented indicator instance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workspace-interface`: Establish icon-first UI guidance and constrain the symbol list to a scrollable height.
- `chart-drawings`: Define post-placement selection, floating controls, chart-local drawings, and focused Delete behavior.
- `chart-indicators`: Define persistent indicator labels and hover-revealed instance actions.

## Impact

Affected areas include the web workspace, symbol picker, chart drawing interaction and rendering, indicator pane controls, UI guidance in `AGENTS.md`, and their unit and browser tests. No API or data model change is intended.
