import type { ReactNode } from 'react'
import type { StudyResultsProps } from './trainingTypes'
import { StudyResultsContext } from './StudyResultsContext'
import { useStudyResultsController } from './hooks/useStudyResultsController'

export function StudyResultsProvider({ props, children }: { props: StudyResultsProps; children: ReactNode }) {
  const controller = useStudyResultsController(props)
  return <StudyResultsContext.Provider value={controller}>{children}</StudyResultsContext.Provider>
}
