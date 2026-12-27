import { Button, Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import { useDashboardContext } from '../../../DashboardContext'

export function AnalysisRequirementsDialog() {
  const model = useDashboardContext()
  return (
    <Dialog open={model.analyzeRequirements.length > 0}
      onClose={() => model.setAnalyzeRequirements([])} fullWidth maxWidth="sm"
      aria-labelledby="analyze-requirements-title" aria-describedby="analyze-requirements-description">
      <DialogTitle id="analyze-requirements-title">Required before analysis</DialogTitle>
      <DialogContent>
        <Stack id="analyze-requirements-description" spacing={1}>
          {model.analyzeRequirements.map((requirement: string) => (
            <Typography key={requirement}>{requirement}</Typography>
          ))}
          <Stack direction="row" justifyContent="flex-end">
            <Button variant="contained" onClick={() => model.setAnalyzeRequirements([])}>OK</Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  )
}
