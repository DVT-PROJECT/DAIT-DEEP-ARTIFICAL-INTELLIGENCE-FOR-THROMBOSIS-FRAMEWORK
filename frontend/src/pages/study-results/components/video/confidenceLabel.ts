import type { ImageRow } from '../../types'

export function confidenceLabel(image: ImageRow) {
  const thrombus = image.label === 'thrombus'
  return {
    className: thrombus ? 'status-badge status-badge-danger' : 'status-badge status-badge-success',
    text: `AI suggests ${thrombus ? 'thrombus' : 'non-thrombus'} • ${((thrombus ? image.score : 1 - image.score) * 100).toFixed(1)}% confidence`,
  }
}
