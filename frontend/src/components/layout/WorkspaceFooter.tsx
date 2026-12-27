import { Box, Container, Typography } from '@mui/material'

export function WorkspaceFooter() {
  return (
    <Box component="footer" sx={{
      py: 2, borderTop: '1px solid rgba(148, 163, 184, 0.28)',
      bgcolor: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(12px)',
      position: 'relative', zIndex: 1,
    }}>
      <Container sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="body2" sx={{ color: '#52636f', textAlign: 'center' }}>
          Secure clinical workspace
        </Typography>
      </Container>
    </Box>
  )
}
