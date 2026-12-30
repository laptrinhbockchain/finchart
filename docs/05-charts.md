# Charts, synchronization, and drawings

## Time synchronization

Each chart has its own timeframe and independently selects Candlestick, Line, or Area. Line and Area use closing prices. The synchronization manager holds an absolute time range and crosshair timestamp. When chart A changes, chart B maps the time to the candle containing it. Do not copy logical indices between timeframes because their candle counts differ.

Lightweight Charts may constrain the visible range to loaded data. When history is missing, load more or show the current limit. Mark events emitted by the synchronization manager to prevent feedback loops. Outside a trading session, do not assign the crosshair to a nonexistent candle.

## Indicators

Each chart stores its indicators, parameters, colors, visibility, and placement. Start with SMA, EMA, RSI, MACD, Bollinger Bands, ATR, and Volume. The lightweight-charts-indicators adapter manages calculation and rendering. Check warm-up data. Use only the standard indicators initially; review each upstream license before enabling community scripts because their licenses can differ from the package license.

## Drawings

The drawing layer supports trend lines, horizontal and vertical lines, rays, parallel channels, rectangles, ellipses, polylines, arrows, text annotations, Fibonacci retracements and extensions, long and short position ranges, and price and time measurements. Each drawing has a stable ID, market-time and price anchors, color/line style, visibility, and lock state; text annotations also store plain text and Fibonacci tools store their configured ratios. Anchors are stored in chart data coordinates while a Lightweight Charts series primitive projects them to pixels. Polylines finish with Enter and incomplete placements cancel with Escape. Placement, anchor dragging, selection, lock, hide, delete, and undo are supported in memory. Drawings are shared across charts for the same venue, market type, and symbol by default. The workspace can switch to chart-specific collections; switching modes preserves each collection without merging or deleting drawings. Different venues remain isolated even when they use the same pair name. Drawings persist locally in IndexedDB. Named layouts capture independent drawing snapshots on Save. Each chart provides an icon drawing toolbar and a separate indicator picker and settings dialog. See the [workspace guide](12-workspace-ui-and-layout-plan.md).

Fibonacci retracement defaults to ratios 0, 0.236, 0.382, 0.5, 0.618, 0.786, and 1. For anchor prices p0 and p1, a level r is `p0 + (p1 - p0) * r`. Extension uses impulse start p0, impulse end p1, and pullback p2, with level price `p2 + (p1 - p0) * r`; its defaults are 0.618, 1, 1.618, and 2.618. Ratios can be edited per drawing.

Position tools use entry, stop, and target anchors. Long positions require stop below entry and target above entry; short positions require stop above entry and target below entry. They show absolute price risk and reward, each as a percentage of entry, and the reward/risk ratio. They do not calculate order size, fees, or monetary profit/loss. Price measurements show signed delta, absolute price distance, and percentage relative to the first price (omitted when that price is zero). Time measurements show absolute elapsed days, hours, minutes, and seconds, even if anchors are reversed.

Evaluate Pitchfork and Gann in a later expansion.

Support selection, anchor dragging, color editing, locking, hiding, deletion, and undo. Share drawings by instrument by default, with a toggle for chart-specific drawings. Never share between venues that happen to use the same pair name.

## Technical references

- [Lightweight Charts](https://github.com/tradingview/lightweight-charts)
- [Series primitives](https://tradingview.github.io/lightweight-charts/docs/plugins/series-primitives)
- [Time scale](https://tradingview.github.io/lightweight-charts/docs/time-scale)
- [lightweight-charts-indicators](https://github.com/deepentropy/lightweight-charts-indicators)
