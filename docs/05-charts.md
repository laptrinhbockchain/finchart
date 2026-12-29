# Charts, synchronization, and drawings

## Time synchronization

Each chart has a candlestick series and its own timeframe. The synchronization manager holds an absolute time range and crosshair timestamp. When chart A changes, chart B maps the time to the candle containing it. Do not copy logical indices between timeframes because their candle counts differ.

Lightweight Charts may constrain the visible range to loaded data. When history is missing, load more or show the current limit. Mark events emitted by the synchronization manager to prevent feedback loops. Outside a trading session, do not assign the crosshair to a nonexistent candle.

## Indicators

Each chart stores its indicators, parameters, colors, visibility, and placement. Start with SMA, EMA, RSI, MACD, Bollinger Bands, ATR, and Volume. The lightweight-charts-indicators adapter manages calculation and rendering. Check warm-up data. Use only the standard indicators initially; review each upstream license before enabling community scripts because their licenses can differ from the package license.

## Drawings

The drawing layer supports trend lines, horizontal and vertical lines, rays, parallel channels, rectangles, ellipses, polylines, arrows, and text annotations. Each drawing has a stable ID, market-time and price anchors, color/line style, visibility, and lock state; text annotations also store plain text. Anchors are stored in chart data coordinates while a Lightweight Charts series primitive projects them to pixels. Polylines finish with Enter and incomplete placements cancel with Escape. Placement, anchor dragging, selection, lock, hide, delete, and undo are supported in memory per chart; drawings do not persist across reloads.

Later drawing tools include Fibonacci tools, buy and sell ranges, and time or price measurements. Evaluate Pitchfork and Gann in a later expansion.

Support selection, anchor dragging, color editing, locking, hiding, deletion, and undo. Share drawings by instrument by default, with a toggle for chart-specific drawings. Never share between venues that happen to use the same pair name.

## Technical references

- [Lightweight Charts](https://github.com/tradingview/lightweight-charts)
- [Series primitives](https://tradingview.github.io/lightweight-charts/docs/plugins/series-primitives)
- [Time scale](https://tradingview.github.io/lightweight-charts/docs/time-scale)
- [lightweight-charts-indicators](https://github.com/deepentropy/lightweight-charts-indicators)
