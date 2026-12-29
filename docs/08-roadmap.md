# Implementation roadmap

## 1. Verification

Check both library versions, rendering, licenses, and data APIs. Test REST, WebSocket, and a free equity source. Complete this stage with a capability matrix and explicit unresolved items.

## 2. Application shell and synchronization

Build the workspace, UI, and charts using sample data. Complete when four charts synchronize crosshairs, zoom, and panning, including a 1D, 3D, 1W, and 1M layout.

## 3. Crypto

Connect Binance, OKX, and Bybit Spot in sequence. Complete when history and live candles work or source access errors are clearly shown. Test recovery after network loss.

## 4. Vietnamese equities

Integrate the verified free source. Fetch missing daily data when the app opens and aggregate longer timeframes. Complete when HOSE, HNX, and UPCoM symbols have been checked within source coverage.

## 5. Indicators

Integrate the indicator adapter and initial indicators. Complete when each chart can add, edit, hide, and remove indicators, with results checked against fixed data.

## 6. Drawing tools

Build shared anchor and interaction logic, then add tools individually. Complete when drawings stay in place after zooming, changing timeframes, and toggling sharing.

## 7. Categories and saved configurations

Add category management and named configurations. Complete when two different configurations can be saved, reopened, duplicated, and deleted, including after a page reload.

## 8. Completion

Run unit, integration, and UI tests. Check four charts with long histories, network loss, and instrument changes. Document setup, credential configuration, and remaining limitations.

Stages 3–6 can proceed once the data and chart contracts from Stage 2 are stable. Storage requires the configuration and drawing models to be defined.

## 9. Workspace interface and complete layouts

Follow the [workspace plan](12-workspace-ui-and-layout-plan.md) and the [OpenSpec tasks](../openspec/changes/trading-workspace-ui-and-layouts/tasks.md). The interface, price display selection, indicator popups and complete layout snapshots remain pending. The Binance cache and empty-chart guard were delivered in e199b43.
