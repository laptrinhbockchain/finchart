import type { DrawingType } from './drawingModel'

type Tool = 'select' | DrawingType

const paths: Record<Tool, string> = {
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

export function DrawingToolbar({ chartIndex, tool, labels, onSelect }: {
  chartIndex: number
  tool: Tool
  labels: Record<Tool, string>
  onSelect: (tool: Tool) => void
}) {
  return <div className="drawing-toolbar" role="toolbar" aria-label={`Chart ${chartIndex} drawing tools`}>
    {(Object.keys(paths) as Tool[]).map((item) => <button key={item} type="button"
      title={labels[item]} aria-label={`Chart ${chartIndex} drawing tool: ${labels[item]}`}
      aria-pressed={tool === item} onClick={() => onSelect(item)}>
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[item]} />
      </svg>
    </button>)}
  </div>
}
