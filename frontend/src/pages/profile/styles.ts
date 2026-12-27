export const cardSx = {
  display: 'flex', flexDirection: 'column', gap: 2.5, p: { xs: 2.5, sm: 3.5 },
  color: '#111827', border: '1px solid rgba(15, 23, 42, 0.12)', borderRadius: 2.5,
  bgcolor: '#fff', boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
}

export const tealButtonSx = {
  color: '#fff',
  bgcolor: '#087e8b',
  '&:hover': { bgcolor: '#066a75' },
  '&&.Mui-disabled': {
    bgcolor: '#e2e8f0', color: '#111827', opacity: 1, WebkitTextFillColor: '#111827',
  },
}

export const profileFieldSx = {
  '& .MuiInputBase-root': { bgcolor: '#fff', color: '#111827' },
  '& .MuiInputBase-input': {
    userSelect: 'text',
    WebkitUserSelect: 'text',
    WebkitTextFillColor: '#111827',
    '&::selection': { backgroundColor: 'rgba(8, 126, 139, 0.2)', color: '#111827' },
  },
  '& .MuiInputBase-input:-webkit-autofill, & .MuiInputBase-input:-webkit-autofill:hover, & .MuiInputBase-input:-webkit-autofill:focus': {
    WebkitTextFillColor: '#111827',
    WebkitBoxShadow: '0 0 0 1000px #fff inset',
    caretColor: '#111827',
    transition: 'background-color 9999s ease-out',
  },
  '& .MuiInputLabel-root': { color: '#111827' },
  '& .MuiFormHelperText-root': { color: '#334155' },
  '& .MuiFormHelperText-root.Mui-error': { color: '#b91c1c' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#64748b' },
}
