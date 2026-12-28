import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('FinChart home page', () => {
  it('identifies the product and shows the home page', () => {
    const page = renderToStaticMarkup(<App />)

    expect(page).toContain('FinChart')
    expect(page).toContain('See the bigger picture.')
    expect(page).toContain('Workspace foundation ready')
  })
})
