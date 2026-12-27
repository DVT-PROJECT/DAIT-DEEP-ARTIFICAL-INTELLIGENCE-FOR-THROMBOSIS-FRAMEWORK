import AccountCircleRoundedIcon from '@mui/icons-material/AccountCircleRounded'
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded'
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded'
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded'
import { AppBar, Box, IconButton, Tooltip, Toolbar, Typography } from '@mui/material'
import { useLocation, useNavigate } from 'react-router-dom'
import logoUrl from '../../assets/dait-logo.png'

export function WorkspaceHeader({
  title, userEmail, onLogout, onOpenTutorial, onReturnToDashboard,
}: {
  title: string
  userEmail: string
  onLogout?: () => void
  onOpenTutorial: () => void
  onReturnToDashboard?: () => void
}) {
  const navigate = useNavigate()
  const isProfile = useLocation().pathname === '/profile'
  return (
    <AppBar position="fixed" elevation={0} sx={{
      top: window.daitDesktop ? 32 : 0, color: '#111827',
      background: 'rgba(255,255,255,0.92)',
      borderBottom: '1px solid rgba(148, 163, 184, 0.28)', backdropFilter: 'blur(12px)',
    }}>
      <Toolbar sx={{ gap: { xs: 1, sm: 2 }, minHeight: { xs: 58, sm: 64 } }}>
        <Box component="img" src={logoUrl} alt="DAIT" sx={{
          width: { xs: 30, sm: 34 }, height: { xs: 30, sm: 34 }, borderRadius: 1.5,
          bgcolor: 'rgba(255,255,255,0.98)', p: 0.3,
        }} />
        <Typography variant="h6" sx={{
          minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          fontWeight: 900, letterSpacing: 0.2, fontSize: { xs: '0.84rem', sm: '1.25rem' },
        }}>{title}</Typography>
        <Box sx={{ flex: 1 }} />
        {onReturnToDashboard && !isProfile && (
          <Tooltip title="Return to dashboard">
            <IconButton color="inherit" onClick={onReturnToDashboard} aria-label="Return to dashboard">
              <DashboardRoundedIcon />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={isProfile ? 'Return to dashboard' : `Profile · ${userEmail}`}>
          <IconButton color="inherit"
            onClick={() => navigate(isProfile ? '/app' : '/profile')}
            aria-label={isProfile ? 'Return to dashboard' : 'Open profile'}>
            {isProfile ? <DashboardRoundedIcon /> : <AccountCircleRoundedIcon />}
          </IconButton>
        </Tooltip>
        <Tooltip title="Open the quick guide for workspace navigation and scan review">
          <IconButton color="inherit" onClick={onOpenTutorial} aria-label="Open DAIT quick tutorial">
            <HelpOutlineRoundedIcon />
          </IconButton>
        </Tooltip>
        {onLogout ? (
          <IconButton color="inherit" onClick={onLogout} aria-label="Logout"
            title="Logout">
            <LogoutRoundedIcon />
          </IconButton>
        ) : null}
      </Toolbar>
    </AppBar>
  )
}
