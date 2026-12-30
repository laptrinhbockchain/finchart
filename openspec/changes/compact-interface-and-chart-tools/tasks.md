# Tasks

## 1. Compact symbol and interface controls

- [x] 1.1 Add the icon-first interface guidance to `AGENTS.md`, including when visible text must remain, and verify the rule is present and unambiguous.
- [x] 1.2 Constrain the symbol list to responsive sidebar height with internal scrolling, then add or update browser coverage for long lists and verify the list does not cover chart content.

## 2. Drawing interaction and toolbar

- [x] 2.1 Return each chart to selection mode after a drawing is completed, and add interaction tests confirming a completed drawing is selectable immediately.
- [x] 2.2 Ensure selection-mode drags edit a hit drawing and empty-space drags pan, then verify both behaviors in drawing interaction tests.
- [x] 2.3 Add a floating toolbar near the selected drawing with applicable settings and actions, and verify it stays within the owning chart at narrow and wide sizes.
- [x] 2.4 Scope drawing selection, editing, toolbar actions, and deletion to the owning chart, and test that another chart's drawings remain unchanged.
- [x] 2.5 Add Delete handling for a selected drawing only while its chart is focused, and test that inputs and dialogs do not trigger deletion.

## 3. Indicator labels and actions

- [x] 3.1 Keep indicator names and configured parameters visible at the left edge of each pane, and verify rendered labels for indicators with different parameter sets.
- [x] 3.2 Reveal configure and remove actions on hover and keyboard focus, preserve accessible names, and test that each action targets only the represented indicator instance.

## 4. Integration verification

- [x] 4.1 Run relevant unit and browser tests, TypeScript typecheck, and build; record passed, failed, and blocked checks and confirm OpenSpec strict validation passes.

## Workflow follow-up

- Archive the change after verification and synchronize its delta specs using the OpenSpec archive workflow.
