import type { IndicatorResult } from 'oakscriptjs'

export type StandardIndicatorModule = {
  calculate: (bars: unknown[], inputs?: Record<string, unknown>, chart?: unknown) => IndicatorResult
  plotConfig: RenderableIndicator['plotConfig']
  hlineConfig?: RenderableIndicator['hlineConfig']
  fillConfig?: RenderableIndicator['fillConfig']
}

type RenderableIndicator = import('lightweight-charts-indicators/render').RenderableIndicator

export async function loadStandardIndicator(kind: Exclude<import('./indicatorAdapter').IndicatorKind, 'volume'>): Promise<StandardIndicatorModule> {
  switch (kind) {
    case 'sma': return await import('@finchart/indicator-standard/sma-RCK5JQWC.js') as StandardIndicatorModule
    case 'ema': return await import('@finchart/indicator-standard/ema-MTPSREQJ.js') as StandardIndicatorModule
    case 'rsi': return await import('@finchart/indicator-standard/rsi-4UJY26K2.js') as StandardIndicatorModule
    case 'macd': return await import('@finchart/indicator-standard/macd-N4UWE4HU.js') as StandardIndicatorModule
    case 'bb': return await import('@finchart/indicator-standard/bb-3WY7HRRT.js') as StandardIndicatorModule
    case 'atr': return await import('@finchart/indicator-standard/atr-RD5YSKZQ.js') as StandardIndicatorModule
  }
}
