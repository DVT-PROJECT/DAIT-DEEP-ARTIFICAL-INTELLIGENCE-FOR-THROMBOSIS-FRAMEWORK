import type { CompressionExample } from './types'

export function CompressionControls({
  example, onChange,
}: {
  example: CompressionExample
  onChange: (example: CompressionExample) => void
}) {
  return (
    <div className="anatomy-compression-controls" role="group" aria-label="Select an educational compression example">
      <span>Show example:</span>
      <button type="button" className={example === 'compressible' ? 'is-selected' : ''}
        aria-pressed={example === 'compressible'} onClick={() => onChange('compressible')}>
        Normal vein compression
      </button>
      <button type="button" className={example === 'incomplete' ? 'is-selected' : ''}
        aria-pressed={example === 'incomplete'} onClick={() => onChange('incomplete')}>
        Incomplete compression
      </button>
      <span className="anatomy-motion-note">Animated flow and clot marker are illustrative only.</span>
    </div>
  )
}
