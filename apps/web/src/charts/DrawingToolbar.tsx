import type { DrawingType } from './drawingModel'

export type DrawingTool = 'select' | DrawingType

export const DRAWING_TOOL_LABELS: Record<DrawingTool, string> = {
  select: 'Select',
  'trend-line': 'Trend line',
  'horizontal-line': 'Horizontal line',
  'vertical-line': 'Vertical line',
  ray: 'Ray',
  'parallel-channel': 'Parallel channel',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  polyline: 'Polyline',
  arrow: 'Arrow',
  text: 'Text',
  'fib-retracement': 'Fibonacci retracement',
  'fib-extension': 'Fibonacci extension',
  'long-position': 'Long position',
  'short-position': 'Short position',
  'price-measure': 'Price measurement',
  'time-measure': 'Time measurement',
}

const paths: Record<DrawingTool, string> = {
  select: 'M5 3l13 10-7 1-3 7z',
  'trend-line': 'M4 20L20 4M3 19h2v2H3zM19 3h2v2h-2z',
  'horizontal-line': 'M3 12h18',
  'vertical-line': 'M12 3v18',
  ray: 'M4 20L20 4M4 18h2v2H4z',
  'parallel-channel': 'M3 15L15 3M9 21L21 9',
  rectangle: 'M4 5h16v14H4z',
  ellipse: 'M21 12a9 7 0 1 1-18 0 9 7 0 1 1 18 0',
  polyline: 'M3 18l6-10 6 6 6-10',
  arrow: 'M4 20L20 4M12 4h8v8',
  text: 'M4 6h16M12 6v14M9 20h6',
  'fib-retracement': 'M3 5h18M3 9h12M3 14h15M3 19h18',
  'fib-extension': 'M3 19l7-9 5 4 6-11M14 3h7v7',
  'long-position': 'M4 16h16M12 15V4m-5 5 5-5 5 5',
  'short-position': 'M4 8h16M12 9v11m-5-5 5 5 5-5',
  'price-measure': 'M5 4v16m-2-2 2 2 2-2M3 6l2-2 2 2M11 6h9M11 18h9',
  'time-measure': 'M4 12h16m-3-3 3 3-3 3M7 9l-3 3 3 3M4 5v3m16-3v3',
}

const groups: { name: string; icon: DrawingTool; tools: DrawingTool[] }[] = [
  { name: 'Selection', icon: 'select', tools: ['select'] },
  { name: 'Trendline', icon: 'trend-line', tools: ['trend-line', 'horizontal-line', 'vertical-line', 'ray', 'parallel-channel'] },
  { name: 'Shapes', icon: 'rectangle', tools: ['rectangle', 'ellipse', 'polyline', 'arrow', 'text'] },
  { name: 'Fibonacci', icon: 'fib-retracement', tools: ['fib-retracement', 'fib-extension'] },
  { name: 'Position', icon: 'long-position', tools: ['long-position', 'short-position'] },
  { name: 'Measurements', icon: 'time-measure', tools: ['price-measure', 'time-measure'] },
]

export function DrawingToolbar({ tool, onSelect }: {
  tool: DrawingTool
  onSelect: (tool: DrawingTool) => void
}) {
  return <nav className="workspace-drawing-toolbar" aria-label="Drawing tools">
    {groups.map((group) => <details className="drawing-tool-group" key={group.name} data-drawing-group={group.name}>
      <summary aria-label={`${group.name} drawing tools`} title={group.name}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[group.icon]} /></svg>
        {group.tools.includes(tool) && <span className="drawing-tool-group__active" aria-hidden="true" />}
      </summary>
      <div className="drawing-tool-group__items" role="toolbar" aria-label={`${group.name} drawing tools`}>
        {group.tools.map((item) => <button key={item} type="button" title={DRAWING_TOOL_LABELS[item]}
          aria-label={`Drawing tool: ${DRAWING_TOOL_LABELS[item]}`} aria-pressed={tool === item} onClick={(event) => {
            onSelect(item)
            const group = event.currentTarget.closest('details')
            if (group) group.open = false
          }}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={paths[item]} />
          </svg>
        </button>)}
      </div>
    </details>)}
  </nav>
}
