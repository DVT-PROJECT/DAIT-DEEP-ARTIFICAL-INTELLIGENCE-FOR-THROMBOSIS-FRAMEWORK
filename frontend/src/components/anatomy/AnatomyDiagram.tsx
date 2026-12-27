import { AnatomyLabels } from './AnatomyLabels'
import { CompressionIllustration } from './CompressionIllustration'
import { LegPathway } from './LegPathway'
import type { CompressionExample, Segment } from './types'

export function AnatomyDiagram({
  segments, activeSegment, compressionExample,
}: {
  segments: Segment[]
  activeSegment: number
  compressionExample: CompressionExample
}) {
  return (
    <svg className="anatomy-diagram" viewBox="0 0 1000 470" role="img"
      aria-label="Illustrative lower-limb deep-vein pathway showing iliac, common femoral, femoral, popliteal, and calf veins beside the arteries">
      <defs>
        <linearGradient id="anatomy-leg-gradient" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#343a40" />
          <stop offset="1" stopColor="#22262a" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1000" height="470" rx="16" fill="#191c20" />
      <text x="28" y="34" className="anatomy-svg-kicker">LOWER-LIMB DEEP VEIN PATHWAY</text>
      <text x="28" y="55" className="anatomy-svg-caption">Illustrative landmarks · not to scale</text>
      <LegPathway segments={segments} activeSegment={activeSegment} />
      <AnatomyLabels />
      <CompressionIllustration example={compressionExample} />
    </svg>
  )
}
