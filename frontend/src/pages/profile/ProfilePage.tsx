import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined'
import { Box, Stack, Typography } from '@mui/material'
import type { AuthState } from '../../lib/auth'
import { AppLayout } from '../../components/AppLayout'
import { ProfileNameCard } from './ProfileNameCard'
import { ProfilePasswordCard } from './ProfilePasswordCard'
import { RecoveryKeyCard } from './RecoveryKeyCard'

export function ProfilePage({ auth, onLogout, onNameUpdated }: {
  auth: AuthState; onLogout: () => void; onNameUpdated: (name: string) => void
}) {
  return (
    <AppLayout title="DAIT - Account Profile" userEmail={auth.user.email} onLogout={onLogout}>
      <Box sx={{ maxWidth: 820, mx: 'auto' }}>
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ color: '#111827', px: { xs: 0.5, sm: 1 } }}>
            <AccountCircleOutlinedIcon sx={{ fontSize: 42, color: '#087e8b' }} />
            <Box>
              <Typography variant="h4" fontWeight={900}>Your profile</Typography>
              <Typography color="#111827">Manage your account and recovery options.</Typography>
            </Box>
          </Stack>
          <RecoveryKeyCard />
          <ProfileNameCard fullName={auth.user.full_name} email={auth.user.email} onSaved={onNameUpdated} />
          <ProfilePasswordCard email={auth.user.email} />
        </Stack>
      </Box>
    </AppLayout>
  )
}
