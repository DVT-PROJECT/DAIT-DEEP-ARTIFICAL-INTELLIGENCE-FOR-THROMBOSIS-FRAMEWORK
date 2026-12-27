import '../styles/StudyResults.css'
import { StudyResultsContent } from './study-results/components/StudyResultsContent'
import { StudyResultsProvider } from './study-results/StudyResultsProvider'
import type { StudyResultsProps } from './study-results/trainingTypes'

export function StudyResults(props: StudyResultsProps) {
  return <StudyResultsProvider props={props}><StudyResultsContent /></StudyResultsProvider>
}
