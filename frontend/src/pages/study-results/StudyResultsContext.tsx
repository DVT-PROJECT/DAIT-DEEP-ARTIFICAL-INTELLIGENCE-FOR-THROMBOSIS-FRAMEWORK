import { createContext, useContext } from 'react'
import type { useStudyResultsController } from './hooks/useStudyResultsController'

type Controller = ReturnType<typeof useStudyResultsController>
export const StudyResultsContext = createContext<Controller | null>(null)

export function useStudyResultsContext() {
  const context = useContext(StudyResultsContext)
  if (!context) throw new Error('StudyResults components must be rendered inside their provider.')
  return context
}
