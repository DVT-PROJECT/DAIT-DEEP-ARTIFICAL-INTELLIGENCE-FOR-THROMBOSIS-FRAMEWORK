import { Stack, TextField, Typography } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'
import { StudyResultButtons } from './StudyResultButtons'
import { TrainingStatus } from './TrainingStatus'
import { countWords } from '../../hooks/useStudyFeedback'

export function ReviewForm() {
  const c = useStudyResultsContext()
  const f = c.feedback
  const hasError = f.words > f.maxWords || (!f.text.trim() && Boolean(f.validationError))
  const helper = f.words > f.maxWords ? `Maximum ${f.maxWords} words.` :
    !f.text.trim() && f.validationError ? 'Prescription is required.' : `${f.words}/${f.maxWords} words`
  return <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
    <TextField label="Prescription (required)" value={f.text} disabled={f.saving} required inputRef={c.prescriptionRef}
      onChange={(event) => {
        f.setText(event.target.value); f.changed()
        if (countWords(event.target.value) > f.maxWords) f.setValidationError(`Prescription must be ${f.maxWords} words or fewer.`)
      }} multiline minRows={3} maxRows={8} inputProps={{ maxLength: 4000 }}
      error={hasError} helperText={helper} fullWidth sx={{ bgcolor: '#ffffff' }} />
    <Typography variant="body2" sx={{ fontWeight: 700 }}>Study result (required)</Typography>
    <StudyResultButtons />
    {!c.complete && <Typography variant="caption" color="text.secondary" role="status">
      Finish analyzing the queued images before saving this study result.
    </Typography>}
    <TrainingStatus />
  </Stack>
}
