import { AnalysisRequirementsDialog } from './AnalysisRequirementsDialog'
import { NetworkProblemDialog } from './NetworkProblemDialog'
import { PatientActionDialog } from './PatientActionDialog'
import { PatientDeletionDialog } from './PatientDeletionDialog'
import { PatientValidationDialog } from './PatientValidationDialog'
import { StudyDeletionDialog } from './StudyDeletionDialog'

export function DashboardDialogs() {
  return (
    <>
      <NetworkProblemDialog />
      <PatientActionDialog />
      <PatientDeletionDialog />
      <StudyDeletionDialog />
      <PatientValidationDialog />
      <AnalysisRequirementsDialog />
    </>
  )
}
