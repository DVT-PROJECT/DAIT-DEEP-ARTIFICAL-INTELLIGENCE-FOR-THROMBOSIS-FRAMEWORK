import { useState } from 'react'
import LockResetOutlinedIcon from '@mui/icons-material/LockResetOutlined'
import { Avatar, Button, Paper, Stack, Typography } from '@mui/material'
import { cardSx, tealButtonSx } from './styles'
import { PasswordChangeDialog } from './PasswordChangeDialog'

export function ProfilePasswordCard({ email }: { email: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Paper sx={cardSx}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <Avatar sx={{ width: 52, height: 52, bgcolor: 'rgba(8,126,139,0.12)', color: '#087e8b' }}>
            <LockResetOutlinedIcon />
          </Avatar>
          <Stack spacing={0.4} sx={{ flex: 1 }}>
            <Typography variant="h6" fontWeight={800} color="#111827">Password</Typography>
            <Typography color="#111827">Update your account password securely.</Typography>
          </Stack>
          <Button variant="contained" sx={tealButtonSx} onClick={() => setOpen(true)}>
            Change password
          </Button>
        </Stack>
      </Paper>
      {open && <PasswordChangeDialog email={email} open={open} onClose={() => setOpen(false)} />}
    </>
  )
}
