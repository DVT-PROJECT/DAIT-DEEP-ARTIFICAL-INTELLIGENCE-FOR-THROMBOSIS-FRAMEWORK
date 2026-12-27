import { Button, Stack } from '@mui/material'
import ThumbDownAltRoundedIcon from '@mui/icons-material/ThumbDownAltRounded'
import ThumbUpAltRoundedIcon from '@mui/icons-material/ThumbUpAltRounded'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function StudyResultButtons() {
  const c = useStudyResultsContext()
  const f = c.feedback
  const update = (label: 0 | 1) => { f.setLabel(label); f.changed() }
  return <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end" aria-label="Your study result">
    <Button id="feedback-thrombus" type="button" className="feedback-thrombus" aria-pressed={f.label === 1}
      disabled={f.saving} onClick={() => update(1)} startIcon={<ThumbUpAltRoundedIcon />}
      variant={f.label === 1 ? 'contained' : 'outlined'}
      sx={{ color: f.label === 1 ? '#ffffff' : '#c62828', bgcolor: f.label === 1 ? '#c62828' : '#ffebee',
        borderColor: '#c62828', '&:hover': { color: '#ffffff', bgcolor: '#b71c1c' } }}>
      Thrombus
    </Button>
    <Button type="button" className="feedback-nonthrombus" aria-pressed={f.label === 0}
      disabled={f.saving} onClick={() => update(0)} startIcon={<ThumbDownAltRoundedIcon />}
      variant={f.label === 0 ? 'contained' : 'outlined'}
      sx={{ color: f.label === 0 ? '#ffffff' : '#1672b8', bgcolor: f.label === 0 ? '#1672b8' : '#e8f2fb',
        borderColor: '#1672b8', '&:hover': { color: '#ffffff', bgcolor: '#125e96' } }}>
      Non-thrombus
    </Button>
  </Stack>
}
