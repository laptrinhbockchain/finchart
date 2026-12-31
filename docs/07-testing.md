# Testing and acceptance criteria

These criteria apply when the application is implemented. Use deterministic fixtures for automated checks and separately verify live providers when access is available. A mocked response does not establish that a live provider works.

## Test layers

| Layer | Proposed tool | Responsibility |
| --- | --- | --- |
| Unit | Vitest | Timeframe mapping, OHLCV aggregation, indicators, drawing state, and storage migrations |
| Integration | Vitest with mocked HTTP and WebSocket | Provider adapters, pagination, retries, subscriptions, and persistence |
| Browser | Playwright | Chart interactions, synchronization, saved configurations, and recovery |
| Live smoke | Provider APIs with authorized access | Actual connectivity, data coverage, and updates |

## Chart synchronization

| ID | Scenario | Expected result |
| --- | --- | --- |
| SYNC-01 | Open the same instrument in 15m, 1h, 4h, and 1D charts. Move the crosshair to a known 15m candle. | Each chart highlights the candle containing the same timestamp. Do not copy logical indices across timeframes. |
| SYNC-02 | Pan and zoom each of the four charts in turn. | The other charts receive the corresponding absolute time range. Updates settle without a feedback loop or repeated rendering after input stops. |
| SYNC-03 | Repeat with 1D, 3D, 1W, and 1M, including a month boundary. | Each chart maps the shared time range to its own candle boundaries. Rounding is limited to available candles. |
| SYNC-04 | Request a range before loaded history or cross a non-trading day. | Load available history or show the current limit. Do not invent candles or place the crosshair on a nonexistent candle. |
| SYNC-05 | Change the instrument while a history request is in flight. | Late responses for the old instrument do not replace the new chart data. Old subscriptions are released. |

## Candle aggregation and market calendars

| ID | Scenario | Expected result |
| --- | --- | --- |
| DATA-01 | Aggregate three fixture candles with OHLCV values (10, 13, 9, 12, 5), (12, 15, 11, 14, 7), and (14, 16, 12, 13, 3). | The resulting candle is (10, 16, 9, 13, 15). |
| DATA-02 | Aggregate daily candles into 3D, 1W, and 1M across a year boundary. | Use the configured fixed 3D anchor, Monday-start weeks, and calendar months. Test UTC crypto and Asia/Ho_Chi_Minh equity dates separately. |
| DATA-03 | Include a Vietnamese market holiday, weekend, and a session with no trade. | Only actual trading candles contribute. Do not fabricate daily candles or count a holiday as a trading session. |
| DATA-04 | Deliver a duplicate, out-of-order candle, and an update to an open candle. | Deduplicate by instrument, timeframe, and open time. Update the open candle without adding a duplicate or changing closed candles incorrectly. |
| DATA-05 | Load an adjusted equity series and a split or dividend event from a fixture. | Apply the source's documented adjustment convention consistently and expose the series convention. Never mix adjusted and unadjusted candles silently. |

## Provider adapters and recovery

| ID | Scenario | Expected result |
| --- | --- | --- |
| API-01 | Run Binance, OKX, and Bybit Spot adapters against provider-specific fixtures. | Normalize symbol, timestamp, OHLCV, volume unit, and closed status into the shared schema. Keep identical pair names on different venues distinct. |
| API-02 | Request more history than one provider page contains. | Fetch pages in order, remove overlap, and return ascending timestamps without gaps introduced by pagination. |
| API-03 | Return 429, 403, invalid credentials, and malformed data. | Respect rate limits and Retry-After when provided, surface access errors, reject invalid data, and never silently switch venues. |
| API-04 | Subscribe two charts to the same stream, disconnect, then reconnect. | Use one upstream subscription per key, backfill the missing interval, and release it after the last subscriber leaves. |
| API-05 | Open the app with stale Vietnamese daily data, then reopen with current data. | Fetch only missing sessions when needed, show the last successful update, and avoid a background job while the app is closed. |

For live smoke tests, record the provider, market, timeframe, date, result, and access limitations. Verify HOSE, HNX, and UPCoM coverage and price adjustment behavior with an authorized SSI or DNSE account. Mark unavailable credentials or blocked endpoints as **blocked**, not passed.

## Indicators

| ID | Scenario | Expected result |
| --- | --- | --- |
| IND-01 | Calculate a 3-period SMA for closes 1, 2, 3, 4, 5. | After the warm-up period, values are 2, 3, 4. Earlier values are unavailable according to the chosen library contract. |
| IND-02 | Add RSI to one chart and EMA to another; change parameters and hide or remove each. | Only the selected chart changes. The other chart retains its settings and no orphan series remain. |
| IND-03 | Update an open candle, then append a closed candle. | Indicators update correctly without duplicate points. Compare outputs to a fixed reference dataset with an explicitly documented numeric tolerance. |
| IND-04 | Load an indicator requiring more history than is available. | Show an insufficient-history state or load more data. Do not display invalid numbers as valid values. |

## Drawings and saved configurations

| ID | Scenario | Expected result |
| --- | --- | --- |
| DRAW-01 | Place a trend line, drag an anchor, zoom, pan, and change timeframe. | The line remains anchored to its stored time and price coordinates. Undo restores the prior anchors. |
| DRAW-02 | Draw on Binance BTC/USDT with sharing enabled, then disable sharing and edit a chart-local drawing. | Shared drawings appear on charts for the same instrument when enabled. Local edits remain isolated when disabled. OKX BTC/USDT never receives Binance drawings. |
| DRAW-03 | Lock, hide, delete, and undo a drawing. | Locked drawings cannot be dragged, hidden drawings are not rendered, and undo restores the last supported action. |
| STORE-01 | Change chart count, timeframes, indicators, drawings, price display, and visible range. Reload after autosave. | The latest workspace session restores without a manual Save action. |
| STORE-02 | Inspect the workspace and Workspace management. | No named preset controls, manual Save control, or backup import/export controls are available. |
| STORE-03 | Create, rename, reorder, and delete categories; place one instrument in two categories. | Membership and order persist after reload. Removing one membership does not delete the instrument or its other memberships. |
| STORE-04 | Migrate an older local storage schema. | Valid local data migrates without loss. |

## End-to-end acceptance

1. Open four charts for one instrument, synchronize time, and add different indicators.
2. Draw and edit a shape, toggle sharing, reload, and verify the latest workspace restores automatically.
3. Change venue and category, then reload and verify the current session restores automatically.
4. Simulate a network interruption and verify visible status, reconnection, and backfill.
5. Check that the interface remains usable with a documented dataset size, indicator count, and drawing count. Record browser, hardware, timings, and any observed bottleneck before setting a performance budget.

## Completion and evidence

- Run the relevant unit and integration tests for each change, plus the build and type checks once scripts exist.
- Run browser tests for affected workflows and record the command, result, and environment.
- Report each acceptance check as **passed**, **failed**, or **blocked** with the reason. Record live checks separately from fixture-based checks.
- Add a regression test for each fixed bug when practical. Keep test fixtures small, deterministic, and authorized for redistribution.

## Acceptance evidence map

| IDs | Evidence | Result and limit |
| --- | --- | --- |
| SYNC-01 | `apps/web/e2e/workspace.spec.ts` crosshair mapping; `apps/web/src/charts/candleMapping.test.ts` | Passed with deterministic candles and timestamp mapping. |
| SYNC-02 | `apps/web/e2e/workspace.spec.ts` pan/zoom from each chart; `apps/web/src/charts/syncCoordinator.test.ts` | Passed; loop suppression has a unit test. |
| SYNC-03 | `apps/web/src/charts/fixtures.test.ts` and `apps/api/src/providers/*Spot.test.ts` 3D anchor tests | Passed for calendar boundaries and supported mappings; no live all-timeframe sweep was run. |
| SYNC-04 | `rangeMapping.test.ts`, `candleMapping.test.ts`, and browser history-limit/gap tests | Passed; gaps are not fabricated and shorter history is reported. |
| SYNC-05 | `apps/api/src/server.test.ts` abort/late-event tests and browser stale-history failure tests | Passed against controlled requests; provider latency was not induced live. |
| DATA-01 | `apps/web/src/charts/candleAggregation.test.ts` DATA-01 case | Passed with expected OHLCV result. |
| DATA-02 | `fixtures.test.ts`, `timeframes.test.ts`, aggregation calendar cases, and provider 3D cases | Passed for UTC and Vietnamese calendar fixtures across boundaries. |
| DATA-03 | `candleAggregation.test.ts` empty-bucket and Vietnam session cases | Passed; no holiday candle is synthesized. |
| DATA-04 | `candleAggregation.test.ts` duplicate/open update cases and provider stream tests | Passed against deterministic fixtures. |
| DATA-05 | `apps/api/src/providers/ssiEquity.test.ts` adjusted-basis and convention cases | Passed as fixture tests. The configured SSI account was confirmed to return adjusted prices; the smoke check does not independently audit corporate-action calculations. |
| API-01 | Binance, OKX, and Bybit provider normalization tests under `apps/api/src/providers/` | Passed against provider-specific fixtures. Live REST smoke also returned two ordered BTC daily candles per public Spot venue on 2026-12-29. |
| API-02 | Provider pagination tests, `apps/web/src/storage/historyPagination.test.ts`, and `apps/web/e2e/history-pagination.spec.ts` | Passed with fixtures. Chrome E2E exercised bounded older and newer requests with non-empty pages for Binance, OKX, Bybit, and SSI. Live read-only smoke on 2026-12-31 returned 10 daily candles for each source; this does not establish complete provider history coverage. |
| API-03 | Provider 403/429, Retry-After, malformed-response tests and `server.test.ts` sanitization | Passed. No invalid SSI credentials were submitted. Configured SSI read-only Market Data requests succeeded, and provider qualification remains enforced by the local API. |
| API-04 | Reconnect/backfill/buffer tests in all three Spot provider test files; `server.test.ts` shared subscription tests | Passed against local WebSocket fixtures; no live stream interruption was performed. |
| API-05 | `ssiEquity.test.ts` stale cache, older-range extension, and next-day missing-session cases | Passed against fixtures. Live read-only SSI EOD history smoke succeeded; no live WebSocket or full-market coverage sweep was run. |
| IND-01–04 | `apps/web/src/charts/indicatorAdapter.test.ts` and indicator browser tests | Passed for SMA reference, changed open candle, missing data, insufficient warm-up, and chart isolation. |
| DRAW-01–03 | `drawingModel.test.ts`, `drawingWorkspace.test.ts`, and drawing browser workflows | Passed for anchors, edits, sharing, lock/hide/delete/undo, measurements, and venue isolation. |
| STORE-01–03 | `presetRepository.test.ts`, category repository/browser tests, workspace session browser flow | Passed for automatic session restore and category persistence. |
| STORE-04 | Dexie v1-to-v2 migration test | Passed; existing category records remain available after migration. |

Live checks and fixture checks are separate evidence. The dated public REST smoke does not establish long-term provider availability or prove live WebSocket recovery.

## Planned workspace acceptance checks

The [workspace guide](12-workspace-ui-and-layout-plan.md) describes the delivered UI and layout workflow. Browser coverage in workspace.spec.ts exercises per-chart indicator dialogs, validation, price displays, drawing icons, independent layouts, category selection and viewport resizing. binance-switch.spec.ts covers source switching and the IndexedDB cache with fixture responses. Layout validation and legacy compatibility are covered by the storage tests.
