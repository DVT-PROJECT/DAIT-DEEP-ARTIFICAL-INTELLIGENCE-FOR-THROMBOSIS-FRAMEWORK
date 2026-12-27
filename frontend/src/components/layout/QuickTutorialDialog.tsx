import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { ShortcutList } from './ShortcutList'
import { tutorialSteps } from './tutorialSteps'

export function QuickTutorialDialog({
  open, step, onClose, onStepChange,
}: {
  open: boolean
  step: number
  onClose: () => void
  onStepChange: (step: number | ((current: number) => number)) => void
}) {
  const advance = () => step === tutorialSteps.length - 1
    ? onClose()
    : onStepChange((current) => current + 1)

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"
      aria-labelledby="dait-tutorial-title" PaperProps={{ sx: {
        color: '#111827', background: '#ffffff', border: '1px solid #d7e1e8',
        '& .MuiDialogTitle-root': { color: '#111827', fontWeight: 800 },
        '& .MuiTypography-root': { color: '#111827' },
        '& .MuiTypography-body2': { color: '#475569' },
      } }}>
      <DialogTitle id="dait-tutorial-title" sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1,
      }}>
        DAIT quick tutorial
        <IconButton aria-label="Close quick tutorial" onClick={onClose} size="small">
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers><TutorialContent step={step} /></DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">Skip guide</Button>
        {step > 0 ? <Button onClick={() => onStepChange((current) => current - 1)}>Back</Button> : null}
        <Button onClick={advance} variant="contained">
          {step === tutorialSteps.length - 1 ? 'Finish' : 'Next'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function TutorialContent({ step }: { step: number }) {
  const current = tutorialSteps[step]
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <Box sx={{
          minWidth: 42, height: 30, px: 0.75, flexShrink: 0, display: 'grid',
          placeItems: 'center', borderRadius: '999px', bgcolor: 'primary.main',
          color: 'primary.contrastText', fontWeight: 900,
        }}>{`${step + 1} / ${tutorialSteps.length}`}</Box>
        <Box>
          <Typography fontWeight={800}>{current.title}</Typography>
          <Typography variant="body2" color="text.secondary">{current.text}</Typography>
        </Box>
      </Stack>
      <Typography variant="caption" color="text.secondary" aria-live="polite">
        Step {step + 1} of {tutorialSteps.length}
      </Typography>
      <ShortcutList />
    </Stack>
  )
}
