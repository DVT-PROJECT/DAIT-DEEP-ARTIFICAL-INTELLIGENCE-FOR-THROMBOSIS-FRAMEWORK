import { useState } from 'react'
import { AnatomyDiagram } from './anatomy/AnatomyDiagram'
import { CompressionControls } from './anatomy/CompressionControls'
import type { CompressionExample, Segment } from './anatomy/types'

export function AnatomyViewer({
  segments,
  activeSegment,
}: {
  segments: Segment[]
  activeSegment: number
}) {
  const [compressionExample, setCompressionExample] = useState<CompressionExample>('compressible')
  return (
    <div className="anatomy-viewer">
      <div className="anatomy-diagram-wrap">
        <AnatomyDiagram
          segments={segments}
          activeSegment={activeSegment}
          compressionExample={compressionExample}
        />
      </div>
      <CompressionControls example={compressionExample} onChange={setCompressionExample} />
    </div>
  )
}
