import { Backdrop, Box, CircularProgress, LinearProgress, Typography } from '@mui/material'

export function FullScreenLoader({
  open,
  label,
  progress,
  detail,
}: {
  open: boolean
  label?: string
  progress?: number
  detail?: string
}) {
  return (
    <Backdrop
      open={open}
      sx={{
        color: '#111827',
        zIndex: (t) => t.zIndex.modal + 1,
        backdropFilter: 'blur(5px)',
        backgroundColor: 'rgba(248,250,252,0.78)',
      }}
    >
      <Box
        sx={{
          width: 'min(420px, calc(100vw - 40px))',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: 1.5,
          p: 3,
          border: '1px solid #d7e1e8',
          borderRadius: 3,
          background: '#ffffff',
          color: '#111827',
          boxShadow: '0 20px 60px rgba(15,23,42,0.2)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <CircularProgress sx={{ color: '#1672b8' }} size={24} thickness={4} aria-label={label ?? 'Processing'} />
          <Typography sx={{ color: '#111827', fontWeight: 800 }}>
            {label ?? 'Processing…'}
          </Typography>
          {typeof progress === 'number' && (
            <Typography sx={{ ml: 'auto', color: '#1672b8', fontWeight: 800 }}>
              {Math.round(progress)}%
            </Typography>
          )}
        </Box>
        <LinearProgress
          variant={typeof progress === 'number' ? 'determinate' : 'indeterminate'}
          value={typeof progress === 'number' ? Math.max(0, Math.min(progress, 100)) : undefined}
          sx={{
            height: 7,
            borderRadius: 99,
            backgroundColor: '#e2e8f0',
            '& .MuiLinearProgress-bar': {
              borderRadius: 99,
              background: 'linear-gradient(90deg, #12598f, #1672b8)',
            },
          }}
        />
        {detail && (
          <Typography sx={{ color: '#475569', fontSize: '0.82rem' }}>
            {detail}
          </Typography>
        )}
      </Box>
    </Backdrop>
  )
}
