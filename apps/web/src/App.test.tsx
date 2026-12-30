import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('FinChart chart workspace', () => {
  it('renders four same-symbol chart panels with independent timeframe controls', () => {
    const page = renderToStaticMarkup(<App />)

    expect(page).toContain('FinChart')
    expect(page).toContain('Workspace navigation')
    expect(page.match(/data-testid="chart-panel"/g)).toHaveLength(4)
    expect(page.match(/class="chart-panel__symbol">BTC\/USDT/g)).toHaveLength(4)
    expect(page).toContain('Chart 1 timeframe')
    expect(page).toContain('Chart 2 timeframe')
    expect(page).toContain('Chart 3 timeframe')
    expect(page).toContain('Chart 4 timeframe')
  })
})
