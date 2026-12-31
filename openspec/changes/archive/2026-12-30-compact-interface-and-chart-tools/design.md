# Design

## Context

The workspace already has a left drawing rail, per-chart drawing state and indicator rendering, plus a symbol picker in the sidebar. Existing specs define drawing editing and a single shared indicator action pair. This change moves indicator actions into each indicator label on hover and makes the visible drawing interactions local to their owning chart.

## Goals / Non-Goals

**Goals:**
- Keep the chart workspace compact while preserving understandable accessible controls.
- Constrain symbol-list growth to the sidebar.
- Make drawing placement, selection, editing, and deletion predictable within one chart.
- Keep indicator identity visible and reveal its actions only when needed.

**Non-Goals:**
- Changing drawing data formats, indicator calculations, or market data behavior.
- Adding new drawing types or indicator types.

## Decisions

- **Use a responsive symbol-list limit.** The list height follows available sidebar space and scrolls internally, avoiding a fixed pixel size that could consume too much space on short viewports.
- **Return to selection after each completed drawing.** Selection mode edits a drawing when the pointer starts on that drawing. A drag that starts in empty chart space pans the chart.
- **Keep drawing controls near the selected drawing.** Render a floating toolbar in the owning chart and anchor its placement to the selected drawing bounds, clamping it inside the chart when needed. Show only actions applicable to the drawing type and state.
- **Scope drawing events to the owning chart.** Route selection, keyboard handling, toolbar actions, and updates through that chart's drawing state. Delete is ignored while an input or dialog owns focus.
- **Remove drawing sharing.** New drawings always use chart-local collections. Restore legacy shared records into `chart-1` and save them thereafter as local records, so old drawings remain available without propagating across charts.
- **Place indicator actions in the label hover area.** Keep name and configured parameters visible. Show configure and remove icons on hover and keyboard focus, with accessible names, and use the hovered label's indicator instance as the action target.
- **Apply icon-first guidance without removing useful text.** Add the rule to the project `AGENTS.md`. Retain text when it identifies an item, gives a value, or is needed to understand an action. Tooltips and accessible names remain available for icon controls.

## Risks / Trade-offs

- [A floating toolbar may overlap chart data] → Position it near the selected drawing, clamp it within the owning chart, and test at narrow chart sizes.
- [Hover-only actions may be inaccessible to keyboard and touch users] → Reveal actions on keyboard focus as well as hover and retain accessible labels.
- [Selection and pan gestures may conflict] → Hit-test the drawing at pointer-down and test both drawing drags and empty-space pans.

## Migration Plan

No persisted data migration is required. Existing drawings and indicator instances keep their current stored formats.
