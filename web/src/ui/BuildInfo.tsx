import type { CSSProperties } from 'react'

const style: CSSProperties = {
  position: 'fixed',
  right: 4,
  bottom: 4,
  fontSize: 11,
  color: '#888',
  fontFamily: 'monospace',
  pointerEvents: 'none',
  userSelect: 'none',
}

export function BuildInfo() {
  return (
    <div style={style}>
      {__COMMIT_SHA__} · {__BUILD_DATE__}
    </div>
  )
}
