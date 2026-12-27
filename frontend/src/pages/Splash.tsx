import { Box, Button, Stack, Typography } from '@mui/material'
import LoginRoundedIcon from '@mui/icons-material/LoginRounded'
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded'
import { useNavigate } from 'react-router-dom'
import logoUrl from '../assets/dait-logo.png'
import '../styles/Portal.css'

export function Splash() {
  const nav = useNavigate()

  return (
    <Box
      className="portal-page"
      onPointerMove={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect()
        const shiftX = ((event.clientX - bounds.left) / bounds.width - 0.5) * -10
        const shiftY = ((event.clientY - bounds.top) / bounds.height - 0.5) * -10
        event.currentTarget.style.setProperty('--logo-shift-x', `${shiftX}px`)
        event.currentTarget.style.setProperty('--logo-shift-y', `${shiftY}px`)
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty('--logo-shift-x', '0px')
        event.currentTarget.style.setProperty('--logo-shift-y', '0px')
      }}
    >
      <Box component="header" className="portal-header">
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Typography className="portal-wordmark">DAIT</Typography>
          <Box className="portal-header-divider" />
          <Typography className="portal-header-caption">Advancing AI-Powered Detection of Deep Vein Thrombosis</Typography>
        </Stack>
      </Box>

      <Box component="main" className="portal-main">
        <Box className="portal-logo-stage">
          <Box className="portal-logo-frame">
            <Box component="img" src={logoUrl} alt="DAIT vascular diagnostic logo" className="portal-logo" />
          </Box>
        </Box>

        <Box className="portal-content">
        
          <Typography component="h1" className="portal-title">
            Detect <Box component="span">DVT</Box> thrombus<br />in ultrasound
          </Typography>
          <Typography className="portal-description">
           Review ultrasound images,record patient context,and prepare clinical reports with AI-assisted screening
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} className="portal-actions">
            <Button
              variant="contained"
              size="large"
              startIcon={<LoginRoundedIcon />}
              onClick={() => nav('/login')}
              className="portal-login-button"
            >
              Login
            </Button>
            <Button
              variant="outlined"
              size="large"
              startIcon={<PersonAddAlt1RoundedIcon />}
              onClick={() => nav('/signup')}
              className="portal-signup-button"
            >
              Create account
            </Button>
          </Stack>
        </Box>
      </Box>
    </Box>
  )
}