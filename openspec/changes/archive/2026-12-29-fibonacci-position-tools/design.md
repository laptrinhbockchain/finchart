# Design

## Context

The chart drawing model uses finite market-time/price anchors and one shared renderer, hit-test, and undo path. This change adds derived financial levels and labels to that model without adding market or account data. See proposal.md for motivation and the chart-drawings delta for user-visible behavior.

## Goals / Non-Goals

**Goals:**
- Keep all tool inputs serializable alongside anchors and drawing style.
- Calculate displayed levels and measurements in pure functions so the results can be unit tested.
- Render all tools in the existing chart primitive and keep the shared edit controls.

**Non-Goals:**
- Estimate trade quantity, fees, account balance, or actual P/L.
- Add alerts, saved presets, automatic level detection, or Pitchfork/Gann tools.

## Decisions

- Use two anchors for retracement and price/time measurements, three for extension and position ranges. Retracement levels default to `[0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]`; extension levels default to `[0.618, 1, 1.618, 2.618]`. Store levels as ratios and allow editing them in the drawing row. Retracement price is `p0 + (p1 - p0) * level`; extension price is `p2 + (p1 - p0) * level`, where p2 is the pullback anchor. These formulas make reversed impulses deterministic.
- Represent long and short positions as separate drawing types with anchors ordered entry, stop, target. A long requires stop below entry and target above entry; a short requires stop above entry and target below entry. Calculate positive risk/reward distances, percentages relative to entry, and reward/risk ratio; do not infer size or fees.
- Represent price measurement with signed `second.price - first.price`, its absolute distance, and percent relative to the first price. If the first price is zero, omit the percentage. Represent time measurement as absolute seconds and format it as days, hours, minutes, and seconds; reversed anchors affect neither sign nor validity.
- Extend primitive rendering with level lines, translucent risk/reward areas, and compact labels. Keep arithmetic separate from rendering and omit any non-finite result rather than drawing invalid geometry.
- Reject non-finite or duplicate Fibonacci levels, zero-risk position ranges, and invalid long/short price ordering at model validation. Do not silently reorder position anchors because that would change the chosen direction.

## Risks / Trade-offs

- [Fibonacci conventions vary between chart products] → Show the exact configured ratio beside each line and use the formulas specified here.
- [A zero first price has no meaningful relative percent] → Display the signed and absolute delta and omit only that percentage.
- [Position regions do not represent account exposure] → Label their outputs as price distance, percentage, and reward/risk; do not claim monetary P/L.

## Migration Plan

Drawings remain in memory and there is no persisted data to migrate. Add calculation helpers, model fields, rendering, controls, and tests. Reverting this change restores the prior drawing tool set and requires no data conversion.
