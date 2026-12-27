import { FullScreenLoader } from '../../../components/FullScreenLoader'
import { useStudyResultsContext } from '../StudyResultsContext'

export function StudyResultsLoader() {
  const c = useStudyResultsContext()
  const preparing = c.training.job?.status === 'queued' || c.training.job?.status === 'running'
  return <FullScreenLoader
    open={c.busy || preparing || (Number.isFinite(c.studyId) && !!c.studyId && !c.study && !c.error)}
    label={c.scanBusy || c.continueScanBusy ? 'Analyzing study…' : preparing ? 'Preparing model update…' : 'Loading study…'}
    progress={c.scanBusy ? c.scanProgress : undefined}
    detail={c.scanBusy ? c.scanDetail : c.continueScanBusy ? 'Analysis continues in the background.' :
      preparing ? `${c.training.job?.detail ?? 'Your saved review is being processed in the background.'} This will prepare a candidate only; the active model will not change automatically.` : undefined}
  />
}
