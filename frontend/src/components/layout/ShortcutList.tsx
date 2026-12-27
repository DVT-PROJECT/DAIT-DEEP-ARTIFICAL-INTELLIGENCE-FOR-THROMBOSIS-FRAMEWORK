import { Box, Stack, Typography } from '@mui/material'

const shortcuts = [
  ['S', 'Scan / last subfolder (picker)'], ['W', 'Parent folder (picker)'],
  ['R', 'Studies'], ['A', 'Analytics'], ['H', 'History'],
  ['X', 'Analyze'], ['Ctrl + A', 'Select all files'], ['F', 'Add selected files'],
  ['Ctrl + L', 'Logout'],
]

export function ShortcutList() {
  return (
    <Box className="keyboard-shortcut-list">
      <Typography variant="subtitle2" fontWeight={800}>Keyboard shortcuts</Typography>
      <Stack spacing={0.75} sx={{ mt: 1 }}>
        {shortcuts.map(([keys, label]) => <ShortcutRow key={keys} keys={keys} label={label} />)}
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        W/S navigate folders in the picker; in the path field, they work while it shows the browsed path. Ctrl+A and F select/add files; click ? to reopen this guide.
      </Typography>
    </Box>
  )
}

function ShortcutRow({ keys, label }: { keys: string; label: string }) {
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography component="kbd" className="shortcut-key">{keys}</Typography>
    </Stack>
  )
}
