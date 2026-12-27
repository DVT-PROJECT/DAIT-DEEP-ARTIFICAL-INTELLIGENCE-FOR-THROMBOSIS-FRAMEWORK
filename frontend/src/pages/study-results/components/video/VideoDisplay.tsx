import { Alert, Box, Chip, CircularProgress, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded'
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded'
import { confidenceLabel } from './confidenceLabel'
import { useStudyResultsContext } from '../../StudyResultsContext'

export function VideoDisplay() {
  const c = useStudyResultsContext()
  const { video: v, study, complete } = c
  const active = study?.images[v.playbackFrame - 1]
  if (v.canPlay) return <Box ref={v.containerRef}
    className={`study-video-frame ${active?.label === 'thrombus' ? 'study-video-frame-thrombus' : ''}`}>
    <Box component="video" ref={v.videoRef} className="study-video-player" src={v.url ?? undefined}
      controls loop={false} controlsList="nofullscreen noremoteplayback" muted playsInline preload="auto"
      aria-label="Compressed study video" onLoadedMetadata={v.handleLoaded} onTimeUpdate={v.handleTimeUpdate}
      onPlay={v.handlePlay} onEnded={c.handleVideoEnded}
      onError={() => v.setPlaybackError('This browser could not play the compressed study video.')} />
    <Stack className="study-video-overlay" direction="row" spacing={1} aria-live="polite">
      <Chip label={`Frame #${v.playbackFrame}`} />
      {active && <Chip className={confidenceLabel(active).className} label={confidenceLabel(active).text} />}
    </Stack>
    <Tooltip title={v.fullscreen ? 'Exit fullscreen' : 'View fullscreen'}>
      <IconButton className="study-video-fullscreen-button" aria-label={v.fullscreen ? 'Exit fullscreen video' : 'View video fullscreen'}
        onClick={() => void v.toggleFullscreen()}>
        {v.fullscreen ? <FullscreenExitRoundedIcon /> : <FullscreenRoundedIcon />}
      </IconButton>
    </Tooltip>
    <Tooltip title={c.previousStudyId ? 'Previous study' : 'No previous study'}>
      <IconButton className="study-video-back-button" aria-label="Previous study" disabled={!c.previousStudyId}
        onClick={c.goToPreviousStudy}>
        <ArrowBackRoundedIcon />
      </IconButton>
    </Tooltip>
  </Box>
  const preview = v.previewImage
  const loaded = v.framePreview
  const previewError = v.framePreviewError
  const loading = Boolean(preview && loaded?.imageId !== preview.image_id
    && previewError?.imageId !== preview.image_id)
  return <Box className="study-video-placeholder" role="status" aria-busy={loading || v.busy}>
    {preview && loaded?.imageId === preview.image_id && <Box component="img" src={loaded.url}
      alt={`Analyzed frame ${v.previewFrameNumber}`} sx={{ display: 'block', maxWidth: '100%', maxHeight: '54vh', objectFit: 'contain', borderRadius: 1 }} />}
    {preview && previewError?.imageId === preview.image_id && <Alert severity="error">{previewError.message}</Alert>}
    {loading && <CircularProgress size={24} />}
    <Typography variant="body2">{v.busy ? 'Preparing the compressed video from available frames…' :
      !complete ? `Showing ${v.count} analyzed frame${v.count === 1 ? '' : 's'}. The video updates automatically as analysis continues.` :
        'Select frame tags, optionally set playback speed, then choose Play video.'}</Typography>
  </Box>
}
