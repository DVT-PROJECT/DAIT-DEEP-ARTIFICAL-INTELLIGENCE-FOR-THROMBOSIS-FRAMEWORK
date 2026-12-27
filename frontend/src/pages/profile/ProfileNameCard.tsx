import { useState } from 'react'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded'
import { Avatar, Button, Paper, Stack, Typography } from '@mui/material'
import { cardSx, tealButtonSx } from './styles'
import { ProfileEditDialog } from './ProfileEditDialog'

export function ProfileNameCard({ fullName, email, onSaved }: {
  fullName: string; email: string; onSaved: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Paper sx={cardSx}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ flex: 1 }}>
            <Avatar sx={{ width: 56, height: 56, bgcolor: 'rgba(8,126,139,0.12)', color: '#087e8b' }}>
              <PersonOutlineRoundedIcon fontSize="large" />
            </Avatar>
            <Stack spacing={0.4}>
              <Typography variant="h6" fontWeight={800} color="#111827">{fullName}</Typography>
              <Typography color="#111827">{email}</Typography>
            </Stack>
          </Stack>
          <Button variant="contained" startIcon={<EditOutlinedIcon />} sx={tealButtonSx}
            onClick={() => setOpen(true)}>Edit profile</Button>
        </Stack>
      </Paper>
      {open && <ProfileEditDialog open={open} fullName={fullName}
        onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  )
}
