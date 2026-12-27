import { Button, CircularProgress, Slider, Stack, Typography } from '@mui/material'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function VideoControls() {
  const { video: v } = useStudyResultsContext()
  const frames = v.playbackFrames
  const canReuse = v.canPlay && v.fps === v.fpsSetting && v.frames.length === frames.length
    && v.frames.every((frame: number, index: number) => frame === frames[index])
  const play = async () => {
    v.setPlaybackError('')
    if (canReuse) await v.start(frames)
    else await v.generation(frames, v.fpsSetting, true)
  }
  return <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
    <Stack spacing={0.25} sx={{ width: { xs: '100%', sm: 260 }, pt: 0.5 }}>
      <Typography variant="caption" color="text.secondary">Playback speed: {v.fpsSetting} FPS</Typography>
      <Slider aria-label="Video playback frames per second" value={v.fpsSetting} min={1} max={30}
        step={1} disabled={v.busy}
        valueLabelDisplay="auto" onChange={(_, value) => typeof value === 'number' && v.setFpsSetting(value)} />
    </Stack>
    <Button variant="contained" className="study-primary-action" onClick={() => void play()}
      disabled={!v.count || v.busy} startIcon={v.busy ? <CircularProgress size={16} color="inherit" /> : undefined}
      sx={{ minHeight: 56 }}>{v.busy ? 'Preparing…' : 'Play video'}</Button>
  </Stack>
}
