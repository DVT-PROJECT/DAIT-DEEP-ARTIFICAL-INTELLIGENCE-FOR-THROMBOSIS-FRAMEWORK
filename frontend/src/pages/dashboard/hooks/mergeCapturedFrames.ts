import type { CapturedScannerFrame } from '../../../lib/scannerCapture'

export function mergeCapturedFrames(
  localFrames: CapturedScannerFrame[],
  sessionFrames: CapturedScannerFrame[],
  completed: Set<string>,
) {
  return [...new Map([...localFrames, ...sessionFrames]
    .filter((frame) => !completed.has(`${frame.path}\u0000${frame.signature}`))
    .map((frame) => [`${frame.path}\u0000${frame.signature}`, frame])).values()]
}
