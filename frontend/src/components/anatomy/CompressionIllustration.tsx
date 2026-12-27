import type { CompressionExample } from './types'

export function CompressionIllustration({ example }: { example: CompressionExample }) {
  const compressible = example === 'compressible'
  return (
    <>
      <line x1="494" y1="70" x2="494" y2="424" className="anatomy-divider" />
      <text x="530" y="100" className="anatomy-svg-kicker">COMPRESSION EXAMPLE</text>
      <text x="530" y="122" className="anatomy-svg-caption">Transverse view · simplified teaching illustration</text>
      <rect x="648" y="151" width="126" height="34" rx="6" className="anatomy-probe" />
      <text x="671" y="173" className="anatomy-probe-label">Ultrasound probe</text>
      <path d="M686 190 L686 218 M735 190 L735 218" className="anatomy-pressure-arrow" />
      <path d="M680 211 L686 220 L692 211 M729 211 L735 220 L741 211" className="anatomy-pressure-arrow" />
      <circle cx="690" cy="292" r="37" className="anatomy-artery-cross-section" />
      <text x="663" y="351" className="anatomy-cross-label">Artery</text>
      {compressible
        ? <ellipse cx="800" cy="292" rx="45" ry="13" className="anatomy-vein-compressed" />
        : <><ellipse cx="800" cy="292" rx="34" ry="30" className="anatomy-vein-open" />
          <ellipse cx="800" cy="292" rx="15" ry="19" className="anatomy-clot-cross-section" /></>}
      <text x="775" y="351" className="anatomy-cross-label">Vein</text>
      <text x="548" y="401" className="anatomy-svg-caption">
        {compressible
          ? 'A normal vein usually flattens with gentle probe pressure.'
          : 'An open vein during compression needs further clinical assessment.'}
      </text>
      <text x="548" y="421" className="anatomy-svg-small">This animation is not a diagnostic test.</text>
    </>
  )
}
