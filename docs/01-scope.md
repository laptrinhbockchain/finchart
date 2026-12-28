# Scope

## Agreed features

- Up to four charts for the same market instrument, each with its own timeframe and indicators.
- Synchronize crosshairs and visible time ranges during panning and zooming. Support minute, hourly, 1D, 3D, 1W, and 1M timeframes.
- Provide multiple drawing tools and allow drawing sharing across charts for the same instrument to be toggled.
- Create multiple categories, each containing multiple symbols or pairs.
- Crypto Spot markets from Binance, OKX, and Bybit. Update Vietnamese equities at the end of the day when the application opens.
- Save, reopen, rename, duplicate, and delete multiple chart configurations.

## Constraints and proposals

The application is for one local user. Vietnamese equities currently support daily and longer timeframes. The user is willing to register for a free equity data API.

The proposed design stores UI data in IndexedDB and runs a local Node.js service for sources that require credentials. No free equity data source is confirmed until account access and usage rights are verified.
